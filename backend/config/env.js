import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_ROOT = path.resolve(BACKEND_ROOT, '..');

// Load backend/.env first, then workspace root .env if present (without overriding existing runtime secrets)
const backendEnvPath = path.join(BACKEND_ROOT, '.env');
const rootEnvPath = path.join(WORKSPACE_ROOT, '.env');

if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
}
if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

export const IS_UNIFIED_MODE = process.env.AI_STUDIO_UNIFIED === 'true';
export const PORT = Number(process.env.PORT || (IS_UNIFIED_MODE ? 3000 : 5000));
export const IS_PRODUCTION = process.env.NODE_ENV === 'production';
export const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
export const FRONTEND_DIR = path.resolve(WORKSPACE_ROOT, 'frontend');
export const DIST_DIR = path.resolve(WORKSPACE_ROOT, 'dist');
export const UPLOADS_DIR = path.resolve(WORKSPACE_ROOT, 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export function resolveFirebaseConfigPath() {
  const candidates = [
    process.env.FIREBASE_CONFIG_PATH
      ? path.resolve(BACKEND_ROOT, process.env.FIREBASE_CONFIG_PATH)
      : null,
    path.resolve(BACKEND_ROOT, 'firebase-applet-config.json'),
    path.resolve(WORKSPACE_ROOT, 'firebase-applet-config.json'),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('firebase-applet-config.json not found');
}
