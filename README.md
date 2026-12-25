# CropScan

Crop leaf disease detection with a phone camera. Final year B.E. project, Department of CSE, Ghousia College of Engineering.

| Part | Built with | Runs on |
| --- | --- | --- |
| `frontend/` | React, TypeScript, Tailwind CSS, Recharts, MediaDevices camera API, ONNX Runtime Web | Vercel |
| `backend/` | Flask, OpenCV, ONNX Runtime, SQLAlchemy, JWT, ReportLab | Render |
| `frontend/android`, `frontend/ios` | Capacitor | Android and iPhone |
| `ml/` | TensorFlow, Keras (MobileNetV2 fine-tuned on PlantVillage and PlantDoc) | Your computer |

## Run it in IntelliJ IDEA

You need [Python 3.12 or newer](https://www.python.org/downloads/) and [Node.js 22 or newer](https://nodejs.org/).

1. **File > Open**, choose this folder, then **Trust Project**.
2. In the run menu at the top right, run **1 Install everything** once.
3. Run **2 Backend**, then **3 Website**.
4. Open http://localhost:5173

If the run menu does not list them, open **View > Tool Windows > Terminal** and type `sh start.sh`. It installs what is missing and starts both.

On Windows, run `python -m venv venv`, `venv\Scripts\pip install -r requirements.txt` and `venv\Scripts\python run.py` in `backend`, and `npm install` and `npm run dev` in `frontend`.

The phone camera needs `https`, so test the camera on the computer first, and on the phone after deployment.

## Phone apps

The run menu also has **4 Android app** (needs Android Studio) and **5 iPhone app (Mac)** (needs Xcode). See [docs/MOBILE_APP.md](docs/MOBILE_APP.md).

## Put it online

See [docs/DEPLOY.md](docs/DEPLOY.md). Short version: push to GitHub, create a Render Blueprint, import `frontend` into Vercel, then connect the two addresses.

## Tests

```
cd backend && venv/bin/python -m pytest
cd frontend && npm test
```

## Documents

- [docs/DEPLOY.md](docs/DEPLOY.md): Render and Vercel, step by step
- [docs/MOBILE_APP.md](docs/MOBILE_APP.md): Android and iPhone apps
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): design, API and database
- [docs/MODEL.md](docs/MODEL.md): training, accuracy and limits
- [docs/REPORT_CHANGES.md](docs/REPORT_CHANGES.md): what to update in the project report

## Data credits

PlantVillage (Hughes and Salathé, 2015). PlantDoc (Singh et al., 2020), CC BY 4.0, used for training and testing only. Weather by Open-Meteo.
