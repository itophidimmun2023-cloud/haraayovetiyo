import crypto from 'crypto';
import fs from 'fs';
import { resolveFirebaseConfigPath } from './env.js';

let cachedConfig = null;
let cachedCerts = {};
let certsExpiry = 0;

export function getFirebaseConfig() {
  if (cachedConfig) return cachedConfig;
  const configPath = resolveFirebaseConfigPath();
  const raw = fs.readFileSync(configPath, 'utf-8');
  cachedConfig = JSON.parse(raw);
  return cachedConfig;
}

async function fetchGoogleCerts() {
  const now = Date.now();
  if (now < certsExpiry && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase public certificates');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = await resp.json();
  certsExpiry = now + maxAgeSec * 1000;
  return cachedCerts;
}

function base64UrlDecode(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
  return Buffer.from(base64, 'base64');
}

export async function verifyFirebaseIdToken(idToken) {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Missing ID token');
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed JWT');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf-8'));
  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf-8'));

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported JWT algorithm');
  }

  const certs = await fetchGoogleCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Invalid token key ID');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  const signature = base64UrlDecode(signatureB64);
  const isValid = verifier.verify(cert, signature);
  if (!isValid) {
    throw new Error('Invalid token signature');
  }

  const { projectId } = getFirebaseConfig();
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) {
    throw new Error('Token audience mismatch');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Token issuer mismatch');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Token missing subject');
  }
  if (!payload.exp || payload.exp < nowSec) {
    throw new Error('Token expired');
  }

  return {
    uid: payload.sub,
    email: payload.email || '',
    emailVerified: Boolean(payload.email_verified),
    name: payload.name,
  };
}
