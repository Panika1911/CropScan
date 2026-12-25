"""Step 3. Copy the trained model and the advice data into the website.
Run this after training or after editing advice.py or soil_by_region.py.
usage: python publish.py
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend/app"))
from data.advice import ADVICE  # noqa: E402
from data.soil_by_region import SOIL_BY_REGION, soil_for  # noqa: E402

weights, public = ROOT / "backend/weights", ROOT / "frontend/public"
names = (weights / "class_names.txt").read_text().strip().split("\n")
(public / "data").mkdir(parents=True, exist_ok=True)
(public / "model").mkdir(parents=True, exist_ok=True)
json.dump([{"class": n, **ADVICE[n]} for n in names], open(public / "data/diseases.json", "w"))
json.dump([soil_for(r) for r in SOIL_BY_REGION], open(public / "data/soil.json", "w"))
shutil.copy(weights / "evaluation.json", public / "data/evaluation.json")
shutil.copy(weights / "leaf_model.onnx", public / "model/leaf_model.onnx")
print("Published", len(names), "classes")
