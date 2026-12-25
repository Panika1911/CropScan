# Deploy: Render for the backend, Vercel for the website

You need free accounts on GitHub, Render and Vercel.

## 1. Push to GitHub

In IntelliJ: **Git > GitHub > Share Project on GitHub**. Or in the terminal, from the project folder:

```
git init -b main
git add .
git commit -m "CropScan"
git remote add origin https://github.com/YOUR-NAME/cropscan.git
git push -u origin main
```

## 2. Backend on Render

1. Open https://dashboard.render.com, choose **New > Blueprint** and pick the repository. Render reads `render.yaml`.
2. Fill in the three values it asks for:
   - `FRONTEND_ORIGIN`: type `*` for now
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: your admin login, at least 8 characters
3. Choose **Apply** and wait for **Live**.
4. Open `https://YOUR-API.onrender.com/api/health`. It should say `"status":"ok"`.

`SECRET_KEY` and `DATABASE_URL` are created for you.

## 3. Website on Vercel

1. Open https://vercel.com/new and import the same repository.
2. Set **Root Directory** to `frontend`. Vercel detects Vite.
3. Under **Environment Variables** add `VITE_API_URL` = `https://YOUR-API.onrender.com`
4. Choose **Deploy**.

## 4. Connect them

In Render, open the service, go to **Environment**, change `FRONTEND_ORIGIN` from `*` to your Vercel address (for example `https://cropscan.vercel.app`, no slash at the end) and save.

Open the Vercel address on your phone and allow the camera.

## Free plan limits

- The free server sleeps after 15 quiet minutes and takes about a minute to wake. **Open the site a few minutes before your demo.** Live scan keeps working while it sleeps, because it runs on the phone.
- Render's free Postgres database expires after 30 days. For longer use, create a free database at another provider such as Neon and paste its connection string into `DATABASE_URL`.

## If something fails

| What you see | Fix |
| --- | --- |
| "The server could not be reached" | Check `VITE_API_URL` in Vercel, then redeploy. Vercel reads it only while building. |
| Works in Postman but not on the site | `FRONTEND_ORIGIN` must match the Vercel address exactly. |
| The camera does not open | Use the `https` address and allow the camera in the browser settings. |
| Render build fails | Check that the Blueprint used `render.yaml` and the root folder is `backend`. |
