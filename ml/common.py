"""Shared helpers: class list, dataset split and image loading."""
import json
import os
import random
from pathlib import Path

import cv2
import numpy as np

SIZE = 224
SEED = 7

# PlantDoc (real field photos) folder -> PlantVillage class
PLANTDOC_MAP = {
    "Apple Scab Leaf": "Apple___Apple_scab",
    "Apple leaf": "Apple___healthy",
    "Apple rust leaf": "Apple___Cedar_apple_rust",
    "Bell_pepper leaf spot": "Pepper,_bell___Bacterial_spot",
    "Bell_pepper leaf": "Pepper,_bell___healthy",
    "Blueberry leaf": "Blueberry___healthy",
    "Cherry leaf": "Cherry_(including_sour)___healthy",
    "Corn Gray leaf spot": "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot",
    "Corn leaf blight": "Corn_(maize)___Northern_Leaf_Blight",
    "Corn rust leaf": "Corn_(maize)___Common_rust_",
    "Peach leaf": "Peach___healthy",
    "Potato leaf early blight": "Potato___Early_blight",
    "Potato leaf late blight": "Potato___Late_blight",
    "Raspberry leaf": "Raspberry___healthy",
    "Soyabean leaf": "Soybean___healthy",
    "Squash Powdery mildew leaf": "Squash___Powdery_mildew",
    "Strawberry leaf": "Strawberry___healthy",
    "Tomato Early blight leaf": "Tomato___Early_blight",
    "Tomato Septoria leaf spot": "Tomato___Septoria_leaf_spot",
    "Tomato leaf bacterial spot": "Tomato___Bacterial_spot",
    "Tomato leaf late blight": "Tomato___Late_blight",
    "Tomato leaf mosaic virus": "Tomato___Tomato_mosaic_virus",
    "Tomato leaf yellow virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato leaf": "Tomato___healthy",
    "Tomato mold leaf": "Tomato___Leaf_Mold",
    "Tomato two spotted spider mites leaf": "Tomato___Spider_mites Two-spotted_spider_mite",
    "grape leaf black rot": "Grape___Black_rot",
    "grape leaf": "Grape___healthy",
}


def class_names(pv_root):
    return sorted(p.name for p in (Path(pv_root) / "raw/color").iterdir() if p.is_dir())


def split_plantvillage(pv_root):
    """80/10/10 split that keeps every photo of one physical leaf in one split.

    PlantVillage contains several shots of the same leaf. A plain random split
    leaks those into the test set and inflates accuracy, so we split by leaf.
    """
    root = Path(pv_root)
    leaf_map = json.load(open(root / "leaf-map.json"))
    names = class_names(root)
    rng = random.Random(SEED)
    out = {"train": [], "val": [], "test": []}
    for label, name in enumerate(names):
        groups = {}
        for f in sorted((root / "raw/color" / name).iterdir()):
            key = f.stem.split("___", 1)[-1].lower().strip()
            leaf = next((v for v in leaf_map.get(key, []) if v.startswith(name + ":::")), f.stem)
            groups.setdefault(leaf, []).append(str(f))
        keys = sorted(groups)
        rng.shuffle(keys)
        total = sum(len(v) for v in groups.values())
        n = 0
        for k in keys:
            part = "test" if n < total * 0.1 else "val" if n < total * 0.2 else "train"
            out[part] += [(p, label) for p in groups[k]]
            n += len(groups[k])
    for part in out.values():
        rng.shuffle(part)
    return names, out


def list_plantdoc(pd_root, part, names):
    items = []
    for folder, cls in PLANTDOC_MAP.items():
        d = Path(pd_root) / part / folder
        if d.is_dir():
            items += [(str(f), names.index(cls)) for f in sorted(d.iterdir())]
    return items


def read_rgb(path, size=SIZE):
    data = np.fromfile(path, np.uint8)
    img = cv2.imdecode(data, cv2.IMREAD_COLOR)
    if img is None:
        return None
    if size:
        img = cv2.resize(img, (size, size), interpolation=cv2.INTER_AREA)
    return cv2.cvtColor(img, cv2.COLOR_BGR2RGB)


def leaf_mask(color_path):
    """Leaf mask from PlantVillage's own segmented copy of the same photo."""
    p = Path(color_path)
    seg = Path(str(p.parent).replace("raw/color", "raw/segmented")) / f"{p.stem}_final_masked.jpg"
    if not seg.exists():
        return None
    img = read_rgb(str(seg))
    if img is None:
        return None
    m = (img.max(axis=2) > 24).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    frac = (m > 0).mean()
    return m if 0.1 < frac < 0.98 else None
