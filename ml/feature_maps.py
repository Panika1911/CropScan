"""Pictures of what the trained network responds to at four depths, for the home page.
usage: python feature_maps.py
"""
import os
from pathlib import Path

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
import cv2
import keras
import numpy as np

from common import read_rgb

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "frontend/public/samples"
STAGES = ["Conv1_relu", "block_3_expand_relu", "block_6_expand_relu", "block_13_expand_relu"]
model = keras.models.load_model(ROOT / "backend/weights/leaf_model.keras")
base = next(l for l in model.layers if isinstance(l, keras.Model))
probe = keras.Model(base.input, [base.get_layer(s).output for s in STAGES])
img = read_rgb(str(OUT / "tomato.jpg"))
outs = probe.predict(img[None].astype(np.float32) / 127.5 - 1, verbose=0)
ramp = np.array([[11, 59, 46], [47, 125, 79], [242, 182, 50], [255, 246, 214]], np.float32)
lut = np.stack([np.interp(np.arange(256), [0, 90, 190, 255], ramp[:, c]) for c in range(3)], 1).astype(np.uint8)
for i, f in enumerate(outs):
    f = f[0]
    # Nine channels that vary most across the leaf, so the pictures are informative.
    top = np.argsort(-f.std(axis=(0, 1)))[:9]
    tiles = []
    for c in top:
        a = f[..., c]
        a = (255 * np.clip(a / (np.percentile(a, 99.5) + 1e-6), 0, 1)).astype(np.uint8)
        tiles.append(lut[cv2.resize(a, (224, 224), interpolation=cv2.INTER_NEAREST)])
    sheet = np.vstack([np.hstack(tiles[k:k + 3]) for k in (0, 3, 6)])
    cv2.imwrite(str(OUT / f"layer-{i + 1}.jpg"), cv2.cvtColor(sheet, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 82])
    print(STAGES[i], f.shape)

# Point cloud source for the 3D leaf: colour | heat | leaf mask, side by side.
import sys  # noqa: E402

sys.path.insert(0, str(ROOT / "backend"))
from app.model import LeafModel  # noqa: E402

N = 230
net = LeafModel()
probs, cams = net.infer(img)
heat = np.maximum(cams[..., int(probs.argmax())], 0)
heat = cv2.resize((255 * heat / heat.max()).astype(np.uint8), (N, N), interpolation=cv2.INTER_CUBIC)
big = cv2.resize(img, (N, N), interpolation=cv2.INTER_LANCZOS4)
# Outline of this leaf, made from PlantVillage's own segmented copy of the photo.
mask = cv2.resize(cv2.imread(str(Path(__file__).with_name("hero_mask.png")), 0), (N, N), interpolation=cv2.INTER_LINEAR)
mask = cv2.erode((mask > 127).astype(np.uint8) * 255, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
mask[:3], mask[-3:], mask[:, :3], mask[:, -3:] = 0, 0, 0, 0
hsv = cv2.cvtColor(big, cv2.COLOR_RGB2HSV)  # drop pale table pixels along the edge
rim = np.ones((N, N), bool)
rim[14:-14, 14:-14] = False
pale = cv2.dilate(((hsv[..., 1] < 45) & (hsv[..., 2] > 165) & rim).astype(np.uint8), np.ones((3, 3), np.uint8))
mask[pale > 0] = 0
mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
sheet = np.hstack([big, np.dstack([heat] * 3), np.dstack([mask] * 3)])
cv2.imwrite(str(OUT / "leaf-cloud.png"), cv2.cvtColor(sheet, cv2.COLOR_RGB2BGR))
print("points", int((mask > 0).sum()))
