"""Run locally:  python run.py      On Render:  gunicorn wsgi:app"""
from wsgi import app

if __name__ == "__main__":
    # Port 5000 is taken by AirPlay on macOS.
    app.run(host="0.0.0.0", port=5001, debug=False, threaded=True)
