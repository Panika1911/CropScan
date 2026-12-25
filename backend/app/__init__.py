"""CropScan API (Flask)."""
import csv
import io
import json
import os
import re
import secrets
import statistics
import time
from collections import Counter, defaultdict, deque
from datetime import timedelta
from functools import wraps
from pathlib import Path

import base64

import cv2
import jwt
import numpy as np
from flask import Flask, Response, g, jsonify, request
from flask_cors import CORS
from sqlalchemy import func, select, text
from werkzeug.exceptions import HTTPException
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.security import check_password_hash, generate_password_hash

from . import report
from .data.advice import ADVICE, CROPS
from .data.soil_by_region import SOIL_BY_REGION, soil_for
from .db import Scan, User, connect, now
from .model import WEIGHTS, BadImage, LeafModel

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
LANGS = ("en", "hi", "kn")
STARTED = time.time()


class ApiError(Exception):
    def __init__(self, message, status=400, code="error"):
        super().__init__(message)
        self.status, self.code = status, code


def create_app(database_url=None, model=None):
    app = Flask(__name__)
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1)
    app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024
    app.config["MAX_FORM_MEMORY_SIZE"] = 2 * 1024 * 1024
    production = bool(os.getenv("RENDER"))
    secret = os.getenv("SECRET_KEY")
    if not secret:
        if production:
            raise RuntimeError("Set SECRET_KEY in the Render environment.")
        secret = "local-development-only-secret-key-change-me"
    origins = [o.strip().rstrip("/") for o in os.getenv("FRONTEND_ORIGIN", "*").split(",") if o.strip()]
    if "*" not in origins:
        origins += ["https://localhost", "capacitor://localhost"]  # the Android and iPhone app
    CORS(app, origins=origins, expose_headers=["Content-Disposition"])

    engine, session = connect(database_url)
    model = model or LeafModel()
    evaluation = json.loads((WEIGHTS / "evaluation.json").read_text())
    hits = defaultdict(deque)
    dummy_hash = generate_password_hash(secrets.token_hex(8))

    # ---------- helpers ----------
    def limit(name, count, seconds):
        q, t = hits[(name, request.remote_addr)], time.time()
        while q and q[0] < t - seconds:
            q.popleft()
        if len(q) >= count:
            raise ApiError("Too many tries. Wait a little and try again.", 429, "rate_limited")
        q.append(t)
        if len(hits) > 5000:
            hits.clear()

    def body():
        d = request.get_json(silent=True)
        if not isinstance(d, dict):
            raise ApiError("Send the details as JSON.")
        return d

    def field(d, key, label, lo=1, hi=160):
        v = d.get(key)
        v = v.strip() if isinstance(v, str) else ""
        if not lo <= len(v) <= hi:
            raise ApiError(f"{label} must be {lo} to {hi} characters." if lo > 1 else f"Enter your {label.lower()}.")
        return v

    def password(d, key="password"):
        v = d.get(key)
        if not isinstance(v, str) or not 8 <= len(v) <= 128:
            raise ApiError("Use a password of 8 to 128 characters.")
        return v

    def token(u):
        return jwt.encode({"sub": str(u.id), "v": u.token_version, "exp": int(time.time()) + 7 * 86400}, secret, "HS256")

    def current():
        head = request.headers.get("Authorization", "")
        if not head.startswith("Bearer "):
            return None
        try:
            p = jwt.decode(head[7:], secret, ["HS256"])
            u = session.get(User, int(p["sub"]))
        except (jwt.PyJWTError, KeyError, ValueError):
            u = None
        if not u or u.token_version != p.get("v"):
            raise ApiError("Your session has ended. Log in again.", 401, "session_ended")
        return u

    def login_needed(fn):
        @wraps(fn)
        def inner(*a, **k):
            g.user = current()
            if not g.user:
                raise ApiError("Log in first.", 401, "login_needed")
            return fn(*a, **k)
        return inner

    def admin_needed(fn):
        @wraps(fn)
        @login_needed
        def inner(*a, **k):
            if not g.user.is_admin:
                raise ApiError("Only an admin can do this.", 403, "admin_only")
            return fn(*a, **k)
        return inner

    def make_recovery():
        raw = secrets.token_hex(8).upper()
        return "-".join(raw[i:i + 4] for i in range(0, 16, 4))

    def pdf(data):
        try:
            blob = report.build(data)
        except (TypeError, ValueError, AttributeError):
            raise ApiError("The report details are not valid.")
        return Response(blob, mimetype="application/pdf",
                        headers={"Content-Disposition": "attachment; filename=cropscan-report.pdf"})

    # First admin account comes from the environment, never from sign-up.
    a_mail, a_pass = (os.getenv("ADMIN_EMAIL") or "").strip().lower(), os.getenv("ADMIN_PASSWORD") or ""
    if a_mail and len(a_pass) >= 8:
        if not session.scalar(select(User).where(User.email == a_mail)):
            session.add(User(name="Admin", email=a_mail, password=generate_password_hash(a_pass),
                             recovery=generate_password_hash(secrets.token_hex(16)), is_admin=True))
            session.commit()
    session.remove()

    @app.teardown_appcontext
    def done(_):
        session.remove()

    @app.errorhandler(ApiError)
    def api_error(e):
        return jsonify(error=str(e), code=e.code), e.status

    @app.errorhandler(BadImage)
    def image_error(e):
        return jsonify(error=str(e), code=e.code), 422

    @app.errorhandler(HTTPException)
    def http_error(e):
        msg = "The photo is larger than 8 MB." if e.code == 413 else e.description
        return jsonify(error=msg, code=e.name.lower().replace(" ", "_")), e.code

    @app.errorhandler(Exception)
    def crash(e):
        app.logger.exception(e)
        return jsonify(error="Something went wrong on the server. Try again.", code="server_error"), 500

    # ---------- public ----------
    @app.get("/")
    def root():
        return jsonify(name="CropScan API", health="/api/health")

    @app.get("/api/health")
    def health():
        session.execute(text("SELECT 1"))
        return jsonify(status="ok", model="loaded", classes=len(model.names), database=engine.dialect.name,
                       uptime_s=round(time.time() - STARTED))

    @app.get("/api/meta")
    def meta():
        return jsonify(crops=CROPS, regions=list(SOIL_BY_REGION), languages=LANGS, evaluation=evaluation)

    @app.get("/api/diseases")
    def diseases():
        return jsonify([{"class": k, **v} for k, v in ADVICE.items()])

    @app.get("/api/soil")
    def soil():
        return jsonify([soil_for(r) for r in SOIL_BY_REGION])

    @app.get("/api/outbreaks")
    def outbreaks():
        """Anonymous counts by region. Small counts are hidden so no single farm stands out."""
        region = request.args.get("region", "")
        if region not in SOIL_BY_REGION:
            raise ApiError("Choose a region from the list.")
        n = func.count(Scan.id)
        cond = [Scan.region == region, Scan.healthy.is_(False), Scan.confidence >= 0.7, Scan.source != "sample",
                Scan.created >= now() - timedelta(days=30)]
        rows = session.execute(select(Scan.crop, Scan.disease, n).where(*cond).group_by(Scan.crop, Scan.disease)
                               .having(n >= 3).order_by(n.desc()).limit(8)).all()
        return jsonify(region=region, total=sum(r[2] for r in rows), diseases=[{"name": f"{c}: {d}", "count": k} for c, d, k in rows])

    @app.post("/api/predict")
    @app.post("/predict")
    def predict():
        limit("predict", 40, 60)
        user = current()
        f = request.files.get("image")
        if not f:
            raise ApiError("Choose a leaf photo first.")
        crop = (request.form.get("crop") or "").strip()
        if crop and crop not in CROPS:
            raise ApiError("Choose a crop from the list.")
        res = model.predict(f.read(), crop or None, request.form.get("force") == "1")
        region = request.form.get("region") or (user.region if user else "Other")
        res["soil"] = soil_for(region)
        res["soil_suggestion"] = f'{res["soil"]["soil"]}. {res["soil"]["advice"]}'
        source = request.form.get("source") if request.form.get("source") in ("camera", "upload", "live", "sample") else "upload"
        when = now()
        res.update(created=when.strftime("%Y-%m-%d %H:%M UTC"), source=source, saved=False, id=None)
        # Guests: only anonymous numbers are kept, never the photo.
        s = Scan(user_id=user.id if user else None, created=when, source=source, crop=res["crop"], disease=res["disease"],
                 healthy=res["healthy"], severity=res["severity"], confidence=res["confidence"],
                 latency_ms=res["metrics"]["latency_ms"], memory_mb=res["metrics"]["memory_mb"], region=res["soil"]["region"])
        if user:
            res["saved"] = True
            keep = {k: v for k, v in res.items() if user.save_photos or k not in ("image", "heatmap")}
            s.result = keep
            if user.save_photos:
                s.thumb = thumb(res["image"])
        session.add(s); session.commit()
        if user:
            res["id"] = s.id
        return jsonify(res)

    def thumb(url):

        img = cv2.imdecode(np.frombuffer(base64.b64decode(url.split(",", 1)[1]), np.uint8), 1)
        k = 160 / max(img.shape[:2])
        ok, buf = cv2.imencode(".jpg", cv2.resize(img, None, fx=k, fy=k, interpolation=cv2.INTER_AREA), [1, 78])
        return "data:image/jpeg;base64," + base64.b64encode(buf).decode()

    @app.post("/api/report")
    @app.post("/report")
    def make_report():
        limit("report", 20, 60)
        d = body()
        if not d.get("disease_name"):
            raise ApiError("Scan a leaf before making a report.")
        return pdf(d)

    # ---------- accounts ----------
    @app.post("/api/auth/register")
    def register():
        limit("register", 10, 600)
        d = body()
        name, email = field(d, "name", "Name", hi=80), field(d, "email", "Email").lower()
        if not EMAIL.match(email):
            raise ApiError("Enter a valid email address.")
        pw = password(d)
        if session.scalar(select(User).where(User.email == email)):
            raise ApiError("An account with this email already exists. Log in instead.", 409, "email_taken")
        code = make_recovery()
        u = User(name=name, email=email, password=generate_password_hash(pw), recovery=generate_password_hash(code), token_version=0)
        session.add(u); session.commit()
        return jsonify(token=token(u), user=u.public(), recovery_code=code), 201

    @app.post("/api/auth/login")
    def login():
        limit("login", 10, 300)
        d = body()
        u = session.scalar(select(User).where(User.email == str(d.get("email", "")).strip().lower()))
        ok = check_password_hash(u.password if u else dummy_hash, str(d.get("password", "")))
        if not (u and ok):
            raise ApiError("The email or password is wrong.", 401, "bad_login")
        return jsonify(token=token(u), user=u.public())

    @app.post("/api/auth/recover")
    def recover():
        limit("recover", 5, 600)
        d = body()
        pw = password(d)
        u = session.scalar(select(User).where(User.email == str(d.get("email", "")).strip().lower()))
        ok = check_password_hash(u.recovery if u else dummy_hash, str(d.get("recovery_code", "")).strip().upper())
        if not (u and ok):
            raise ApiError("The email or recovery code is wrong.", 401, "bad_recovery")
        code = make_recovery()
        u.password, u.recovery, u.token_version = generate_password_hash(pw), generate_password_hash(code), u.token_version + 1
        session.commit()
        return jsonify(token=token(u), user=u.public(), recovery_code=code)

    @app.get("/api/me")
    @login_needed
    def me():
        return jsonify(g.user.public())

    @app.patch("/api/me")
    @login_needed
    def edit_me():
        d, u = body(), g.user
        if "name" in d:
            u.name = field(d, "name", "Name", hi=80)
        if "region" in d:
            if d["region"] not in SOIL_BY_REGION:
                raise ApiError("Choose a region from the list.")
            u.region = d["region"]
        if "language" in d:
            if d["language"] not in LANGS:
                raise ApiError("Choose a language from the list.")
            u.language = d["language"]
        if "save_photos" in d:
            u.save_photos = bool(d["save_photos"])
        session.commit()
        return jsonify(u.public())

    @app.post("/api/me/password")
    @login_needed
    def change_password():
        limit("password", 10, 600)
        d, u = body(), g.user
        if not check_password_hash(u.password, str(d.get("current", ""))):
            raise ApiError("The current password is wrong.")
        u.password, u.token_version = generate_password_hash(password(d)), u.token_version + 1
        session.commit()
        return jsonify(token=token(u), user=u.public())

    @app.delete("/api/me")
    @login_needed
    def delete_me():
        if not check_password_hash(g.user.password, str(body().get("password", ""))):
            raise ApiError("The password is wrong.")
        session.delete(g.user); session.commit()
        return "", 204

    # ---------- scan history ----------
    def own(scan_id):
        s = session.get(Scan, scan_id)
        if not s or s.user_id != g.user.id:
            raise ApiError("This scan was not found.", 404, "not_found")
        return s

    @app.get("/api/scans")
    @login_needed
    def scans():
        q = select(Scan).where(Scan.user_id == g.user.id)
        if request.args.get("crop"):
            q = q.where(Scan.crop == request.args["crop"])
        if request.args.get("status") in ("healthy", "diseased"):
            q = q.where(Scan.healthy == (request.args["status"] == "healthy"))
        total = session.scalar(select(func.count()).select_from(q.subquery()))
        page = max(1, request.args.get("page", 1, int))
        rows = session.scalars(q.order_by(Scan.id.desc()).limit(20).offset((page - 1) * 20))
        return jsonify(items=[s.row() for s in rows], total=total, page=page, pages=max(1, -(-total // 20)))

    @app.get("/api/scans/<int:scan_id>")
    @login_needed
    def scan(scan_id):
        s = own(scan_id)
        return jsonify({**s.result, "id": s.id, "saved": True})

    @app.delete("/api/scans/<int:scan_id>")
    @login_needed
    def remove_scan(scan_id):
        session.delete(own(scan_id)); session.commit()
        return "", 204

    @app.get("/api/scans/export.csv")
    @login_needed
    def export():
        out = io.StringIO(); w = csv.writer(out)
        w.writerow(["date_utc", "crop", "disease", "severity", "confidence", "region", "source", "latency_ms", "memory_mb"])
        for s in session.scalars(select(Scan).where(Scan.user_id == g.user.id).order_by(Scan.id)):
            w.writerow([s.created.strftime("%Y-%m-%d %H:%M"), s.crop, s.disease, s.severity, s.confidence, s.region, s.source, s.latency_ms, s.memory_mb])
        return Response(out.getvalue(), mimetype="text/csv", headers={"Content-Disposition": "attachment; filename=cropscan-history.csv"})

    # ---------- analytics ----------
    def summary(cond):
        rows = session.execute(select(Scan.created, Scan.crop, Scan.disease, Scan.healthy, Scan.severity, Scan.confidence,
                                      Scan.latency_ms, Scan.memory_mb, Scan.region).where(*cond).order_by(Scan.id.desc()).limit(2000)).all()[::-1]
        lat = sorted(r.latency_ms for r in rows)

        def pct(p):
            return round(float(np.percentile(lat, p)), 1) if lat else 0
        today = now().date()
        days = {today - timedelta(d): [0, 0] for d in range(13, -1, -1)}
        for r in rows:
            if r.created.date() in days:
                days[r.created.date()][0 if r.healthy else 1] += 1
        rec = rows[-60:]
        return {
            "total": session.scalar(select(func.count()).select_from(Scan).where(*cond)),
            "healthy": sum(r.healthy for r in rows), "diseased": sum(not r.healthy for r in rows),
            "avg_confidence": round(statistics.fmean([r.confidence for r in rows]), 4) if rows else 0,
            "diseases": [{"name": n, "count": c} for n, c in Counter(f"{r.crop}: {r.disease}" for r in rows if not r.healthy).most_common(8)],
            "crops": [{"name": n, "count": c} for n, c in Counter(r.crop for r in rows).most_common(14)],
            "regions": [{"name": n, "count": c} for n, c in Counter(r.region for r in rows if not r.healthy).most_common(8)],
            "severity": [{"name": n, "count": sum(r.severity == n for r in rows)} for n in ("None", "Mild", "Moderate", "Severe")],
            "daily": [{"day": d.isoformat(), "healthy": v[0], "diseased": v[1]} for d, v in days.items()],
            "performance": {"avg": round(statistics.fmean(lat), 1) if lat else 0, "p50": pct(50), "p95": pct(95), "p99": pct(99),
                            "max": lat[-1] if lat else 0, "throughput": round(1000 / statistics.fmean(lat), 2) if lat else 0,
                            "peak_memory": max((r.memory_mb for r in rows), default=0),
                            "series": [{"n": i + 1, "latency": r.latency_ms, "confidence": round(r.confidence * 100, 1), "memory": r.memory_mb} for i, r in enumerate(rec)]},
        }

    @app.get("/api/analytics")
    @login_needed
    def analytics():
        return jsonify(summary([Scan.user_id == g.user.id]))

    # ---------- admin ----------
    @app.get("/api/admin/overview")
    @admin_needed
    def overview():
        s = summary([Scan.id > 0])
        s.update(users=session.scalar(select(func.count(User.id))),
                 guest_scans=session.scalar(select(func.count(Scan.id)).where(Scan.user_id.is_(None))),
                 uptime_s=round(time.time() - STARTED), database=engine.dialect.name,
                 model={"name": "MobileNetV2 (fine-tuned)", "classes": len(model.names),
                        "size_mb": round((WEIGHTS / "leaf_model.onnx").stat().st_size / 1e6, 1),
                        "test": evaluation["test"], "doctest": evaluation["doctest"]})
        return jsonify(s)

    @app.get("/api/admin/users")
    @admin_needed
    def users():
        q = select(User, func.count(Scan.id)).outerjoin(Scan).group_by(User.id).order_by(User.id.desc()).limit(200)
        return jsonify([{**u.public(), "scans": n} for u, n in session.execute(q)])

    @app.patch("/api/admin/users/<int:uid>")
    @admin_needed
    def edit_user(uid):
        u = session.get(User, uid)
        if not u:
            raise ApiError("This user was not found.", 404, "not_found")
        if u.id == g.user.id:
            raise ApiError("You cannot change your own admin role.")
        u.is_admin = bool(body().get("is_admin")); session.commit()
        return jsonify(u.public())

    @app.delete("/api/admin/users/<int:uid>")
    @admin_needed
    def remove_user(uid):
        u = session.get(User, uid)
        if not u:
            raise ApiError("This user was not found.", 404, "not_found")
        if u.id == g.user.id:
            raise ApiError("Delete your own account from Settings.")
        session.delete(u); session.commit()
        return "", 204

    return app
