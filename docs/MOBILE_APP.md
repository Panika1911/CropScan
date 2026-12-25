# The mobile apps

The website, the Android app and the iPhone app share one code base. A change in `frontend/src` reaches all three.

## Quickest: install from the website (Android and iPhone)

Open your Vercel address on the phone.
- Android, Chrome: tap **Install app** on the home page.
- iPhone, Safari: tap **Share**, then **Add to Home Screen**.

It opens full screen with its own icon. After the first live scan, live scanning works without internet.

## Before building the apps

Tell the app where your backend is. In the `frontend` folder create a file named `.env.production.local` with:

```
VITE_API_URL=https://YOUR-API.onrender.com
```

## Android app

**On GitHub, nothing to install:** add `VITE_API_URL` under **Settings > Secrets and variables > Actions > Variables**, then open **Actions > Android app > Run workflow**. Download **cropscan-apk**, unzip it and open it on the phone. Android asks you to allow installs from this source, which is normal for a test app.

**On your computer:** install [Android Studio](https://developer.android.com/studio) with Android SDK 36 and use Java 21. Then run:

```
cd frontend
npm run android
```

Connect the phone with USB debugging on and press **Run**.

## iPhone app

You need a Mac with Xcode 26 or newer. A free Apple ID is enough to test on your own iPhone.

```
cd frontend
npm run ios
```

1. In Xcode choose **App** in the left panel, then **Signing & Capabilities**.
2. Tick **Automatically manage signing** and choose your Apple ID as the team. If the name is taken, change `in.cropscan.app` to something of your own.
3. Connect the iPhone, select it at the top and press **Run**.
4. On the iPhone, trust the developer under **Settings > General > VPN & Device Management**.

With a free Apple ID the app stops after 7 days. Press **Run** again to renew it. The App Store needs a paid Apple developer account, and Google Play needs a paid Google developer account.

## What the apps do beyond the website

Reminders arrive as phone notifications, PDFs open the share sheet (WhatsApp, Files, Drive), the phone vibrates when a result is ready, and the camera, model and advice are built in, so scans work with no signal.
