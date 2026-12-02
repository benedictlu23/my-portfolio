# Benedict A. Lu — Engineering Portfolio

Production-ready, Git-deployable engineering portfolio for **Benedict Asehan Lu**, built with React, TypeScript, Tailwind CSS, Firebase (Firestore, Auth, Storage), and a server-side Gemini portfolio Q&A endpoint.

## Architecture

- `src/data/seedPortfolioData.ts` — Verified baseline `SEED_PORTFOLIO_DATA` used automatically when Firestore is empty or Firebase env keys are not yet configured.
- `src/firebase/config.ts` — Reads `VITE_FIREBASE_*` environment variables (with graceful fallback to `firebase-applet-config.json` in Google AI Studio).
- `src/firebase/portfolioService.ts` — Real-time Firestore listeners, CRUD helpers, payload sanitization, and Firebase Storage image uploads (`uploadPortfolioImage`).
- `src/components/AiPortfolioAssistant.tsx` & `server.ts` — Grounded Q&A assistant backed by `POST /api/assistant` using `@google/genai`, strictly constrained to the active portfolio state.
- `src/components/AdminPortal.tsx` — Hidden CMS for managing Profile, Projects, Experience, Education & Certifications, Skills, and supplemental AI Knowledge notes, plus JSON seed export/import.

## Hidden Admin Access

No public Login or Admin button is rendered on the site. Open the Admin Console using either:

1. URL hash or query parameter: `#admin-vault`, `#/vault-benedict`, or `?admin=true`
2. Keyboard shortcut: `Ctrl + Shift + A` (`Cmd + Shift + A` on macOS)

## Local Development

```bash
npm install --legacy-peer-deps
cp .env.example .env
npm run dev
```

Set `GEMINI_API_KEY` in `.env` (or in AI Studio **Settings > Secrets**) to enable the server-side `/api/assistant` endpoint.

## Firebase Setup for Independent Git Deployment

1. Create a Firebase project and enable **Firestore Database**, **Firebase Storage**, and **Authentication** (Google and/or Email/Password).
2. Add your web app credentials to `.env`:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_DATABASE_ID` (leave empty for `(default)` database)
3. Deploy the included `firestore.rules` and `storage.rules` via Firebase CLI:

```bash
firebase deploy --only firestore:rules,storage
```

4. If deploying Storage image uploads from custom domains, configure Storage CORS with `gsutil cors set cors.json gs://<your-bucket>`.

## Production Build & Deployment

### GitHub Pages (Recommended for Git Repo)

GitHub Pages' *"Deploy from a branch"* option serves raw files without compiling Vite/TypeScript, which causes `/src/main.tsx` to fail and show a blank page. This repository includes `.github/workflows/deploy-pages.yml` to build `dist/` automatically:

1. Push your repository to `main`.
2. Open **GitHub Repository → Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions** (instead of *Deploy from a branch*).
4. If using Firebase Auth on your `*.github.io` URL, add your GitHub Pages domain under **Firebase Console → Authentication → Settings → Authorized domains**.

Note: GitHub Pages hosts static files only, so the server-side `/api/assistant` Gemini endpoint requires a Node/full-stack host (such as Cloud Run, Render, or Railway).

### Full-Stack Node Server

```bash
npm run build
NODE_ENV=production npm start
```
