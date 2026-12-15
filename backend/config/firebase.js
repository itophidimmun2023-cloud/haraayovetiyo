import fs from 'fs';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { resolveFirebaseConfigPath } from './env.js';

let cachedConfig = null;

export function getFirebaseConfig() {
  if (cachedConfig) return cachedConfig;
  const configPath = resolveFirebaseConfigPath();
  const raw = fs.readFileSync(configPath, 'utf-8');
  const parsed = JSON.parse(raw);
  cachedConfig = {
    ...parsed,
    projectId:
      parsed.projectId ||
      parsed.project_id ||
      process.env.GOOGLE_CLOUD_PROJECT ||
      process.env.GCLOUD_PROJECT,
  };
  return cachedConfig;
}

export function getFirebaseProjectId() {
  const projectId = getFirebaseConfig().projectId;
  if (!projectId) {
    throw new Error('Firebase project ID is missing from the configured Firebase or service-account JSON.');
  }
  return projectId;
}

function getAdminAuth() {
  if (getApps().length === 0) {
    initializeApp({ projectId: getFirebaseProjectId() });
  }
  return getAuth();
}

const INVALID_TOKEN_CODES = new Set([
  'auth/argument-error',
  'auth/id-token-expired',
  'auth/invalid-id-token',
]);

function createInvalidTokenError() {
  const error = new Error('Invalid or expired Firebase ID token');
  error.statusCode = 401;
  return error;
}

export async function verifyFirebaseIdToken(idToken) {
  if (!idToken || typeof idToken !== 'string') {
    throw createInvalidTokenError();
  }
  try {
    const payload = await getAdminAuth().verifyIdToken(idToken);
    return {
      uid: payload.uid,
      email: payload.email || '',
      emailVerified: Boolean(payload.email_verified),
      name: payload.name,
    };
  } catch (error) {
    if (INVALID_TOKEN_CODES.has(error?.code)) {
      throw createInvalidTokenError();
    }
    throw error;
  }
}
