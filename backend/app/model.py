"""Leaf CNN: loading, validation, preprocessing, prediction and heat maps."""
import base64
import io
import os
import threading
import time
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
import psutil
from PIL import Image, ImageCms, ImageOps, UnidentifiedImageError

from .data.advice import ADVICE, classes_for_crop

WEIGHTS = Path(__file__).resolve().parent.parent / "weights"
SIZE = 224
MIN_LEAF = 0.08
UNSURE = 0.50
Image.MAX_IMAGE_PIXELS = 60_000_000


class BadImage(ValueError):
    def __init__(self, message, code="bad_image"):
        super().__init__(message)
        self.code = code


def load_image(data):
    """bytes -> upright sRGB uint8 array, at most 1280 px on the long side."""
    try:
        img = Image.open(io.BytesIO(data))
        if img.format not in ("JPEG", "PNG", "MPO"):
            raise BadImage("Use a JPG or PNG photo.")
        icc = img.info.get("icc_profile")
        img.draft("RGB", (1280, 1280))
        img = ImageOps.exif_transpose(img)
        if img.mode in ("RGBA", "LA", "P"):
            img = img.convert("RGBA")
            flat = Image.new("RGBA", img.size, "white")
            img = Image.alpha_composite(flat, img)
        img.thumbnail((1280, 1280))
        img = img.convert("RGB")
        if icc:
            try:
                img = ImageCms.profileToProfile(img, ImageCms.ImageCmsProfile(io.BytesIO(icc)),
                                                ImageCms.createProfile("sRGB"), outputMode="RGB")
            except (ImageCms.PyCMSError, OSError):
                pass
    except BadImage:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise BadImage("This file could not be read as a photo.")
    if min(img.size) < 64:
        raise BadImage("The photo is too small. Use one at least 64 pixels wide.")
    return np.asarray(img)


def leaf_mask(rgb):
    """Plant tissue: green, yellow and brown, coloured enough not to be grey background."""
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    m = cv2.inRange(hsv, (8, 38, 30), (95, 255, 255))
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    return cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_OPEN, k), cv2.MORPH_CLOSE, k)


def quality(rgb):
    small = cv2.resize(rgb, (320, max(1, round(320 * rgb.shape[0] / rgb.shape[1]))), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(small, cv2.COLOR_RGB2HSV)
    gray = cv2.cvtColor(small, cv2.COLOR_RGB2GRAY)
    mask = leaf_mask(small)
    leaf = float((mask > 0).mean())
    # The largest plant region is treated as the leaf; yellow and brown pixels in it count as damage.
    damage = 0.0
    if leaf > 0.02:
        n, lab, st, _ = cv2.connectedComponentsWithStats(mask)
        big = 1 + int(st[1:, cv2.CC_STAT_AREA].argmax())
        region = (lab == big).astype(np.uint8) * 255
        cnt, _ = cv2.findContours(region, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        cv2.drawContours(region, cnt, -1, 255, -1)
        inside = region > 0
        green = cv2.inRange(hsv, (30, 30, 25), (95, 255, 255)) > 0
        damage = float((inside & ~green).sum() / max(1, inside.sum()))
    sharp = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    light = float(gray.mean())
    tips = []
    if sharp < 40:
        tips.append("The photo looks blurred. Hold the phone steady and tap to focus.")
    if light < 50:
        tips.append("The photo is dark. Move to daylight.")
    elif light > 225:
        tips.append("The photo is too bright. Avoid direct glare.")
    if leaf < 0.2:
        tips.append("The leaf is small in the frame. Move closer.")
    return {"leaf_fraction": round(leaf, 3), "damage_fraction": round(damage, 3),
            "sharpness": round(sharp, 1), "brightness": round(light, 1), "tips": tips}


def severity(confidence, healthy):
    """Rule from section 6.9 of the project report."""
    if healthy:
        return "None"
    return "Severe" if confidence >= 0.85 else "Moderate" if confidence >= 0.70 else "Mild"


def data_url(rgb, q=84):
    ok, buf = cv2.imencode(".jpg", cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, q])
    return "data:image/jpeg;base64," + base64.b64encode(buf).decode()


def shrink(rgb, side):
    h, w = rgb.shape[:2]
    s = min(1.0, side / max(h, w))
    return cv2.resize(rgb, (max(1, round(w * s)), max(1, round(h * s))), interpolation=cv2.INTER_AREA) if s < 1 else rgb


def overlay(rgb, cam):
    cam = np.maximum(cam, 0)
    cam = (255 * cam / (cam.max() + 1e-9)).astype(np.uint8)
    heat = cv2.resize(cam, rgb.shape[1::-1], interpolation=cv2.INTER_CUBIC)
    color = cv2.cvtColor(cv2.applyColorMap(heat, cv2.COLORMAP_INFERNO), cv2.COLOR_BGR2RGB)
    return cv2.addWeighted(rgb, 0.5, color, 0.6, 0)


class LeafModel:
    def __init__(self, path=WEIGHTS / "leaf_model.onnx"):
        self.names = (WEIGHTS / "class_names.txt").read_text().split("\n")[:38]
        assert set(self.names) == set(ADVICE), "advice.py and class_names.txt disagree"
        opt = ort.SessionOptions()
        opt.intra_op_num_threads = int(os.getenv("MODEL_THREADS", "1"))
        opt.enable_cpu_mem_arena = False
        self.session = ort.InferenceSession(str(path), opt, providers=["CPUExecutionProvider"])
        self.input = self.session.get_inputs()[0].name
        self.lock = threading.Lock()

    def infer(self, rgb):
        x = cv2.resize(rgb, (SIZE, SIZE), interpolation=cv2.INTER_AREA).astype(np.float32)[None] / 255.0
        with self.lock:
            probs, cams = self.session.run(["probs", "cams"], {self.input: x})
        return probs[0], cams[0]

    def predict(self, data, crop=None, force=False):
        t0 = time.perf_counter()
        rgb = load_image(data)
        q = quality(rgb)
        if q["leaf_fraction"] < MIN_LEAF and not force:
            raise BadImage("No leaf found in this photo. Fill the frame with one leaf and try again.", "no_leaf")
        t1 = time.perf_counter()
        probs, cams = self.infer(rgb)
        t2 = time.perf_counter()

        warnings = []
        chosen = classes_for_crop(crop) if crop else []
        if chosen:
            keep = np.array([n in chosen for n in self.names])
            mass = float(probs[keep].sum())
            if mass < 0.30:
                warnings.append(f"This does not look much like {crop}. Check the crop you selected.")
                probs = np.where(keep, probs, 0)
            else:
                probs = np.where(keep, probs, 0) / mass
        order = np.argsort(-probs)[:5]
        top = [{"class": self.names[i], "crop": ADVICE[self.names[i]]["crop"],
                "disease": ADVICE[self.names[i]]["disease"], "confidence": round(float(probs[i]), 4)}
               for i in order if probs[i] > 0]
        best = int(order[0]); name = self.names[best]; conf = float(probs[best])
        adv = ADVICE[name]; healthy = adv["disease"] == "Healthy"
        unsure = conf < UNSURE
        if unsure:
            warnings.append("The model is not sure. Take a closer photo of one leaf in daylight, or ask an expert.")
        view = shrink(rgb, 640)
        rss = psutil.Process().memory_info().rss / 1e6
        return {
            "class": name, "crop": adv["crop"], "disease": adv["disease"],
            "disease_name": f'{adv["crop"]}: {adv["disease"]}', "healthy": healthy,
            "confidence": round(conf, 4), "uncertain": unsure, "severity": severity(conf, healthy),
            "top5": top, "type": adv["type"], "cause": adv["cause"], "symptoms": adv["symptoms"],
            "recommendation": adv["recommendation"], "chemical_treatment": adv["chemical"],
            "organic_treatment": adv["organic"], "prevention": adv["prevention"],
            "quality": q, "warnings": warnings,
            "image": data_url(view), "heatmap": data_url(overlay(view, cams[..., best])),
            "resolution": f"{rgb.shape[1]} x {rgb.shape[0]}",
            "metrics": {"preprocess_ms": round((t1 - t0) * 1000, 1), "inference_ms": round((t2 - t1) * 1000, 1),
                        "latency_ms": round((t2 - t0) * 1000, 1), "throughput": round(1 / (t2 - t0), 2),
                        "memory_mb": round(rss, 1)},
        }
