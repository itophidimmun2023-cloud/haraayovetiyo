import fs from 'fs';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { resolveFirebaseConfigPath } from './env.js';

let cachedConfig = null;

export function getFirebaseConfig() {
  if (cachedConfig) return cachedConfig;
  const configPath = resolveFirebaseConfigPath();
  const raw = fs.readFileSync(configPath, 'utf-8');
  cachedConfig = JSON.parse(raw);
  return cachedConfig;
}

function getAdminAuth() {
  if (getApps().length === 0) {
    initializeApp({ projectId: getFirebaseConfig().projectId });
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
