# Haraayo Vetiyo (हरायो भेटियो)

**Find What Is Lost. Return What Is Found.** / **हराएको खोजौं, भेटिएको फर्काऔं।**

Haraayo Vetiyo is a bilingual (English / नेपाली), privacy-first, AI-powered Lost & Found and Missing Person community platform purpose-built for Nepal's **7 Provinces, 77 Districts, and 753 Local Levels**.

---

## Project Structure (Pure JavaScript `.js` / `.jsx`)

- **`/backend`**: Modular Express + Socket.IO + Gemini AI API server (`config/`, `models/`, `controllers/`, `routes/`, `middleware/`, `services/`, `data/`, `utils/`, `server.js`, `.env`)
- **`/frontend`**: React 19 + Vite 8 + Tailwind CSS v4 + Leaflet + PWA client (`src/`, `public/`, `vite.config.js`, `.env`)

---

## Running Backend & Frontend Separately

### 1. Backend (`/backend`, port `5000`)

```bash
cd backend
# Configure backend/.env (already initialized with safe defaults; add GEMINI_API_KEY if running locally outside AI Studio)
nodemon server.js
# or
npm start
```

> Note: Run `nodemon server.js` or `npm start` (configured to execute `nodemon server.js` via `backend/package.json`).

### 2. Frontend (`/frontend`, port `3000`)

```bash
cd frontend
npm run dev
```

Vite runs on port `3000` and automatically proxies `/api`, `/uploads`, and `/socket.io` requests to `VITE_BACKEND_URL` (defaults to `http://localhost:5000`) during development. Production browser requests use `VITE_API_BASE_URL`, falling back to `VITE_BACKEND_URL`, so set one of these to the backend origin when building the frontend. The Firebase client config file at `frontend/firebase-applet-config.json` is local-only and must be provided separately.

---

## Unified Workspace Mode (Root)

```bash
# Run Express + Socket.IO + Vite together on port 3000
npm run dev

# Build production bundle
npm run build

# Syntax & Firestore rules check
npm run lint
```

---

## Deploy Backend to Render

The root `render.yaml` defines a Node web service rooted at `backend/`. Connect this repository to Render and deploy the Blueprint; Render supplies the listening `PORT` automatically.

Set these values in the Render service dashboard (do not commit credentials):

- `FRONTEND_URL`: deployed frontend origin, used for CORS and Socket.IO.
- `GEMINI_API_KEY`: enables Gemini AI features.
- `FIREBASE_CONFIG_PATH`: path to a Render secret file containing the Firebase app config or service-account JSON (supports `projectId` and `project_id`), for example `/etc/secrets/firebase-applet-config.json`. The JSON object itself is also accepted as the value.
- `GOOGLE_APPLICATION_CREDENTIALS`: path to a Render secret file containing the Firebase service-account JSON, for example `/etc/secrets/firebase-admin.json`.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`: recommended for durable image uploads; Render's local filesystem is not persistent.

## Core Capabilities

- **Bilingual Experience (English / नेपाली)**: Instant language switch persisted across all pages, forms, notifications, and AI explanations.
- **Official Nepal Location Intelligence**: Full cascading selector & autocomplete across all 7 Provinces, 77 Districts, 753 Municipalities/Gaupalikas, Wards, Travel Routes (Bus/Microbus/Flight), and free OpenStreetMap/CartoDB Leaflet pin selection.
- **Dedicated Forms**: Separate tailored steps for Lost/Found items vs. Missing/Found persons (age, gender, height, clothing, minor safeguards, and Nepal Police reference).
- **Multimodal AI Matching (`@google/genai`)**: Combines visual + semantic embeddings, structured attributes, Haversine geographic distance, date proximity, and travel metadata with bilingual explanations.
- **Real-Time Socket.IO Messaging & Ownership Claims**: Authenticated in-app chat without exposing phone numbers, online presence, editable/deletable messages, removable photo/voice attachments up to 5 MB, proof-of-ownership verification claims, and QR Code tags for Found items.
- **Super Admin Portal (`/admin`)**: Recharts analytics, moderation queues, user role controls, category create/edit/delete, AI matching weights, CMS FAQs, and audit logs.
