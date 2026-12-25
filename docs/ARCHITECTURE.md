# Architecture

```mermaid
flowchart LR
  U[Farmer's phone] --> W[Website on Vercel, Android app, iPhone app]
  W -->|photo, crop, region| A[Flask API on Render]
  W -->|live frames stay on the phone| L[CNN in the browser]
  A --> V[OpenCV checks] --> M[CNN, ONNX Runtime] --> G[Heat map and severity]
  G --> D[Treatment and soil data] --> A
  A --> P[(Postgres)]
  A --> R[PDF report]
  W --> O[Open-Meteo forecast]
```

The phone camera replaces external IoT hardware. No ESP32 or sensor is used or claimed.

## Why ONNX on the server

The model is trained with TensorFlow and saved as `leaf_model.keras`. The same weights are exported to `leaf_model.onnx`, because TensorFlow does not fit well in the 512 MB of a free Render server. The browser uses the same file.

## API

| Method and path | Login | Purpose |
| --- | --- | --- |
| `GET /api/health` | No | Server, model and database status |
| `GET /api/meta`, `/api/diseases`, `/api/soil` | No | Lists, advice, accuracy |
| `GET /api/outbreaks?region=` | No | Anonymous disease counts for a region |
| `POST /api/predict` (also `/predict`) | Optional | `image`, `crop`, `region`, `source` as form data |
| `POST /api/report` (also `/report`) | No | Result JSON in, PDF out |
| `POST /api/auth/register`, `/login`, `/recover` | No | Accounts |
| `GET, PATCH, DELETE /api/me`, `POST /api/me/password` | Yes | Profile |
| `GET /api/scans`, `/api/scans/<id>`, `/api/scans/export.csv`, `DELETE /api/scans/<id>` | Yes | History |
| `GET /api/analytics` | Yes | Dashboard numbers |
| `GET /api/admin/overview`, `/api/admin/users`, `PATCH, DELETE /api/admin/users/<id>` | Admin | Administration |

## Database

- `users`: name, email, password hash, recovery code hash, role, region, language, photo setting
- `scans`: owner (empty for guests), time, crop, disease, severity, confidence, speed, memory, region, thumbnail, full result

Guest scans store numbers only, never the photo.

## Security

Hashed passwords, 7-day signed tokens that end when the password changes, rate limits, 8 MB upload limit, file type checked from its content, uploads never written to disk, and an admin account that can only be created from server settings.
