import io
import os

import cv2
import numpy as np
import pytest
from PIL import Image

from app import create_app
from app.db import Base, connect
from app.data.advice import ADVICE
from app.model import LeafModel, severity


@pytest.fixture(scope="session")
def model():
    return LeafModel()


@pytest.fixture
def client(tmp_path, model, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", "boss@example.com")
    monkeypatch.setenv("ADMIN_PASSWORD", "admin-pass-1")
    url = os.getenv("TEST_DATABASE_URL")
    if url:  # start each test with an empty database
        engine, _ = connect(url)
        Base.metadata.drop_all(engine)
    return create_app(url or f"sqlite:///{tmp_path}/t.db", model).test_client()


def leaf(fmt="JPEG", size=(400, 300), bg=(150, 150, 150)):
    a = np.full((size[1], size[0], 3), bg, np.uint8)
    cv2.ellipse(a, (size[0] // 2, size[1] // 2), (size[0] // 3, size[1] // 3), 20, 0, 360, (60, 130, 50), -1)
    b = io.BytesIO(); Image.fromarray(a).save(b, fmt)
    return b.getvalue()


def scan(c, data=None, headers=None, **form):
    return c.post("/api/predict", data={"image": (io.BytesIO(data or leaf()), "leaf.jpg"), **form}, headers=headers or {})


def signup(c, email="a@example.com"):
    r = c.post("/api/auth/register", json={"name": "Asha", "email": email, "password": "password-1"})
    assert r.status_code == 201
    return {"Authorization": f"Bearer {r.json['token']}"}, r.json


def test_38_classes(model):
    assert len(model.names) == 38 and set(model.names) == set(ADVICE)


def test_health(client):
    assert client.get("/api/health").json["classes"] == 38


def test_guest_scan_has_every_report_field(client):
    r = scan(client, region="Karnataka")
    assert r.status_code == 200
    for k in ("disease_name", "confidence", "severity", "recommendation", "prevention", "chemical_treatment", "organic_treatment", "soil_suggestion", "heatmap"):
        assert k in r.json
    assert r.json["soil"]["region"] == "Karnataka" and not r.json["saved"] and len(r.json["top5"]) == 5


def test_crop_filter(client):
    r = scan(client, crop="Potato").json
    assert r["crop"] == "Potato" and all(t["crop"] == "Potato" for t in r["top5"])
    assert scan(client, crop="Mango").status_code == 400


def test_png_and_rejections(client):
    assert scan(client, leaf("PNG")).status_code == 200
    assert scan(client, b"not a photo").status_code == 422
    assert scan(client, leaf("BMP")).status_code == 422
    grey = io.BytesIO(); Image.new("RGB", (300, 300), (120, 120, 120)).save(grey, "JPEG")
    assert scan(client, grey.getvalue()).json["code"] == "no_leaf"
    assert scan(client, grey.getvalue(), force="1").status_code == 200
    assert scan(client, b"x" * (9 * 1024 * 1024)).status_code == 413
    assert client.post("/api/predict").status_code == 400


def test_severity_rule():
    assert [severity(c, False) for c in (0.85, 0.84, 0.70, 0.69)] == ["Severe", "Moderate", "Moderate", "Mild"]
    assert severity(0.99, True) == "None"


def test_pdf(client):
    r = client.post("/api/report", json=scan(client).json)
    assert r.mimetype == "application/pdf" and r.data[:4] == b"%PDF"
    assert client.post("/api/report", json={"disease_name": "<b>x", "top5": [{"confidence": "bad"}]}).status_code == 400
    assert client.post("/api/report", json={}).status_code == 400


def test_history_belongs_to_its_owner(client):
    a, _ = signup(client); b, _ = signup(client, "b@example.com")
    sid = scan(client, headers=a).json["id"]
    assert client.get("/api/scans", headers=a).json["total"] == 1
    assert client.get(f"/api/scans/{sid}", headers=a).json["id"] == sid
    assert client.get(f"/api/scans/{sid}", headers=b).status_code == 404
    assert client.delete(f"/api/scans/{sid}", headers=b).status_code == 404
    assert client.get("/api/scans").status_code == 401
    assert client.get("/api/analytics", headers=a).json["total"] == 1
    assert client.get("/api/scans/export.csv", headers=a).data.count(b"\n") == 2
    assert client.delete(f"/api/scans/{sid}", headers=a).status_code == 204


def test_photo_privacy(client):
    h, _ = signup(client)
    client.patch("/api/me", json={"save_photos": False}, headers=h)
    sid = scan(client, headers=h).json["id"]
    assert "image" not in client.get(f"/api/scans/{sid}", headers=h).json


def test_accounts(client):
    h, d = signup(client)
    assert client.post("/api/auth/register", json={"name": "x", "email": "A@example.com", "password": "password-1"}).status_code == 409
    assert client.post("/api/auth/login", json={"email": "a@example.com", "password": "nope"}).status_code == 401
    assert client.post("/api/auth/recover", json={"email": "a@example.com", "recovery_code": "wrong", "password": "password-2"}).status_code == 401
    r = client.post("/api/auth/recover", json={"email": "a@example.com", "recovery_code": d["recovery_code"], "password": "password-2"})
    assert r.status_code == 200
    assert client.get("/api/me", headers=h).status_code == 401  # old sessions end
    h = {"Authorization": f"Bearer {r.json['token']}"}
    r = client.post("/api/me/password", json={"current": "password-2", "password": "password-3"}, headers=h)
    h = {"Authorization": f"Bearer {r.json['token']}"}
    assert client.delete("/api/me", json={"password": "bad"}, headers=h).status_code == 400
    assert client.delete("/api/me", json={"password": "password-3"}, headers=h).status_code == 204


def test_admin(client):
    h, d = signup(client)
    assert not d["user"]["is_admin"] and client.get("/api/admin/overview", headers=h).status_code == 403
    r = client.post("/api/auth/login", json={"email": "boss@example.com", "password": "admin-pass-1"})
    a = {"Authorization": f"Bearer {r.json['token']}"}
    scan(client); scan(client, headers=h)
    o = client.get("/api/admin/overview", headers=a).json
    assert (o["users"], o["total"], o["guest_scans"]) == (2, 2, 1)
    uid = d["user"]["id"]
    assert client.patch(f"/api/admin/users/{uid}", json={"is_admin": True}, headers=a).json["is_admin"]
    assert client.delete(f"/api/admin/users/{uid}", headers=a).status_code == 204
    assert client.delete(f"/api/admin/users/{r.json['user']['id']}", headers=a).status_code == 400


def test_login_is_rate_limited(client):
    codes = [client.post("/api/auth/login", json={"email": "q@example.com", "password": "x"}).status_code for _ in range(12)]
    assert codes[-1] == 429


def test_outbreaks_hide_small_counts(client, model, monkeypatch):
    real = model.predict

    def fake(*a, **k):
        return {**real(*a, **k), "crop": "Tomato", "disease": "Late blight", "healthy": False, "confidence": 0.9}
    monkeypatch.setattr(model, "predict", fake)
    url = "/api/outbreaks?region=Karnataka"
    scan(client, region="Karnataka"); scan(client, region="Karnataka")
    assert client.get(url).json["diseases"] == []
    scan(client, region="Karnataka")
    assert client.get(url).json["diseases"] == [{"name": "Tomato: Late blight", "count": 3}]
    assert client.get("/api/outbreaks?region=Nowhere").status_code == 400
