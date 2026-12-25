# TARA OS v1.0 — Quick Setup Guide (No Copy-Paste Hassle)

## Step 1: GitHub Repo (`Jack7010/TARA-OS`)
1. Go to GitHub and create/open repository **`Jack7010/TARA-OS`** (set branch to `main`).
2. Extract this ZIP and upload all files (including `.github/workflows/build-apk.yml`) to the repo root.
3. Wait ~2 minutes under the **Actions** tab → download **`TARA-OS-Debug-APK`**.

## Step 2: Cloudflare Worker ($0 Free AI Proxy)
1. Go to Cloudflare Dashboard → **Workers & Pages** → Create Worker → paste `worker.js` → Deploy.
2. Under **Settings → Variables & Secrets**, add:
   - `GEMINI_API_KEY` (Secret — from Google AI Studio)
   - `GROQ_API_KEY` (Secret — optional speed backup from Groq)
3. Copy your deployed `https://<name>.workers.dev` URL.

## Step 3: Cloudflare Pages (Auto-Updating PWA)
1. Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
2. Select **`Jack7010/TARA-OS`** → Build command: *(empty)* → Output directory: `.` → Deploy.
3. Open your live `.pages.dev` URL on phone → tap **Worker URL** button → paste your Worker URL → **Add to Home Screen**!
