# NEXORA AI Software Builder

Full-stack AI software builder powered by React, TypeScript, Vite, Tailwind CSS, and an Express server proxy with multi-provider AI routing (`gemini-3.8-flash` default + OpenRouter/OpenAI/Local fallback), role-based access control (RBAC) with daily/session usage limits, Cloud Firestore & Supabase backend injection, GitHub Actions CI/CD (Android APK & Windows EXE), and live web deployment.

---

## Prerequisites

- **Node.js 20+** and **npm**
- **Git** and **VS Code**
- *(Optional)* **Java 17 (Temurin)** & **Android SDK** only if compiling Capacitor `.apk` builds locally instead of via GitHub Actions
- *(Optional)* **GitHub Personal Access Token** (`repo` + `workflow` scopes), **Netlify** or **Vercel** token, and **Firebase** / **Supabase** project credentials

---

## 1. Run NEXORA Locally in VS Code

1. **Open the workspace in VS Code**
   ```bash
   git clone <your-repo-url>
   cd <your-repo-folder>
   code .
   ```

2. **Create your `.env` file from `.env.example`**
   - macOS / Linux / Git Bash:
     ```bash
     cp .env.example .env
     ```
   - Windows PowerShell:
     ```powershell
     Copy-Item .env.example .env
     ```

3. **Configure environment variables in `.env`** (never commit `.env` to Git):
   - Set `GEMINI_API_KEY` to your Google Gemini API key.
   - Set `NEXORA_ADMIN_EMAILS` to a comma-separated list of admin emails (required for Super Admin access, API key management, and Admin Panel).
   - Optionally set `NEXORA_SHARED_FALLBACK_KEY`, `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, quota limits (`NEXORA_DAILY_FREE_QUOTA`, `NEXORA_DAILY_PRO_QUOTA`, `NEXORA_GUEST_SESSION_QUOTA`), Firebase, Supabase, GitHub, and Netlify/Vercel variables.

4. **Install dependencies**
   ```bash
   npm install
   ```

5. **Start the full-stack development server (Express API proxy + Vite SPA)**
   ```bash
   npm run dev
   ```
   NEXORA runs at **`http://localhost:3000`**.

6. **Verify TypeScript & production build (optional)**
   ```bash
   npm run lint
   npm run build
   ```

---

## 2. Push to GitHub

You can push either from inside NEXORA or directly from VS Code:

### Option A: Push Directly from NEXORA
1. Sign in as an Admin (email listed in `NEXORA_ADMIN_EMAILS`) and open **Settings / API Keys** (or **GitHub**).
2. Enter a GitHub Personal Access Token with **`repo`** and **`workflow`** scopes (the `workflow` scope is required for GitHub to accept `.github/workflows/build.yml`).
3. Select or create your repository (`owner/repo`) and target branch (`main`).
4. In **Readiness Center** or **GitHub**, click **Push Package to GitHub** (commits `index.html`, `style.css`, `script.js`, `manifest.json`, `README.md`, `.env.example`, `.github/workflows/build.yml`, and build configs in one atomic commit).

### Option B: Push from VS Code / Terminal
```bash
git init
git add .
git commit -m "feat: initialize NEXORA project and CI workflow"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## 3. Trigger Android APK & Windows EXE Builds (GitHub Actions)

`.github/workflows/build.yml` runs **parallel matrix builds** with npm, Gradle, and Electron binary caching:

- **Android (Capacitor APK)** on `ubuntu-latest` (Node 20 + Java 17 Temurin → `npx cap add/sync android` → `./gradlew assembleDebug --no-daemon`)
- **Windows (Electron EXE)** on `windows-latest` (Node 20 + Electron / `electron-builder` → portable Windows `x64` `.exe`)

### Triggering Builds
- **Automatic**: Every `git push` to `main` or `master` runs both Android APK and Windows EXE builds in parallel.
- **Manual on GitHub**: Open **Actions → NEXORA Multi-Platform Build (Android APK & Windows EXE) → Run workflow** and select `all`, `apk`, or `exe`.
- **From NEXORA UI**: Open the **GitHub** sidebar view and click **Build Android APK** or **Build Windows EXE** — NEXORA pushes your latest files and polls workflow status automatically.

### Downloading Build Artifacts
1. Wait for the parallel matrix jobs to finish.
2. Download **`nexora-android-apk`** (`.apk`) and **`nexora-windows-exe`** (`.exe`) from the GitHub Actions run **Artifacts** section (retained for 30 days) or directly inside NEXORA's **GitHub** build tracker.

---

## 4. Deploy the Web App Live

### Option A: 1-Click Live Deploy Inside NEXORA (Netlify / Vercel)
1. Configure your `Netlify Personal Access Token` or `Vercel Token` in **Settings** (Admin only).
2. Open **Deploy Live** or **Readiness Center**.
3. Click **Deploy Live** to publish your generated web app and receive a live HTTPS URL and QR code.

### Option B: Self-Host Full-Stack NEXORA (Cloud Run / Render / Railway / Fly.io / VPS)
Build the frontend bundle and serve both the static app (`dist/`) and the secure Express `/api/*` backend:
```bash
npm install
npm run build
npm start
```
Set your environment variables (`GEMINI_API_KEY`, `NEXORA_ADMIN_EMAILS`, `NEXORA_SHARED_FALLBACK_KEY`, `APP_URL`, `PORT`, etc.) in your hosting dashboard.

### Option C: Deploy Static Generated App via Netlify CLI
```bash
npm run build
npx netlify-cli deploy --prod --dir=dist
```

---

## Key Environment Variables Summary

| Variable | Required | Scope | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes (or fallback) | Server | Primary Google Gemini API key (`gemini-3.8-flash` default) |
| `NEXORA_ADMIN_EMAILS` | Recommended | Server | Comma-separated admin email allowlist for RBAC & Admin Panel |
| `NEXORA_SHARED_FALLBACK_KEY` | Optional | Server | Shared backup AI key managed by Admin for regular users |
| `NEXORA_SHARED_FALLBACK_PROVIDER` | Optional | Server | `gemini`, `openrouter`, or `openai` |
| `OPENROUTER_API_KEY` / `OPENAI_API_KEY` | Optional | Server | Backup AI providers for Auto-Fallback |
| `NEXORA_DAILY_FREE_QUOTA` / `PRO` / `GUEST` | Optional | Server | Daily/session generation credit limits (`15` / `200` / `10` defaults) |
| `FIREBASE_WEB_API_KEY` / `FIREBASE_PROJECT_ID` / `FIRESTORE_DATABASE_ID` | Optional | Server | Firebase ID token verification & Firestore project metadata |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Optional | Project | Supabase client auth & CRUD template configuration |
| `GITHUB_TOKEN` / `NETLIFY_AUTH_TOKEN` | Optional | CI / Deploy | GitHub Actions push & Netlify live hosting templates |
| `APP_URL` / `CORS_ORIGINS` / `PORT` | Optional | Server | Hosted app origin, CORS allowlist, and HTTP listen port (`3000`) |

---

## Verification & Quality Checks

Run the following commands before committing or deploying NEXORA:

1. **TypeScript type-check (`tsc --noEmit`)**:
   ```bash
   npm run lint
   ```
2. **ESLint security & code quality check**:
   ```bash
   npx eslint .
   ```
3. **Production Vite bundle build**:
   ```bash
   npm run build
   ```
4. **Full-stack server smoke check**:
   Start the app with `npm run dev` (or `npm start` after `npm run build`) and verify `/api/ai/status` responds cleanly:
   ```bash
   curl -s http://localhost:3000/api/ai/status
   ```
5. **Offline & AI Reliability Checklist**:
   - **ZIP / Local Drive Export**: Works offline via bundled `jszip` + zero-dependency PKZIP fallback (`src/zipArchive.ts`).
   - **AI Generation**: Validates non-empty, non-truncated HTML/JSON outputs before applying to workspace; streams live progress with inactivity timeouts (`45s` idle / `150s` ceiling) and skips `localhost:11434` retries on remote hosts unless Local AI is explicitly enabled.

