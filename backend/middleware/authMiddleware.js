import { verifyFirebaseIdToken } from '../config/firebase.js';

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const user = await verifyFirebaseIdToken(token);
    req.user = user;
    next();
  } catch (err) {
    if (err?.statusCode === 401) {
      console.warn('Firebase ID token rejected:', err.message);
      res.status(401).json({ error: 'Invalid or expired authentication token. Please sign in again.' });
      return;
    }

    console.error('Firebase ID token verification service failed:', err);
    res.status(503).json({ error: 'Authentication service is temporarily unavailable. Please try again.' });
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    if (token) {
      req.user = await verifyFirebaseIdToken(token);
    }
  } catch {
    // Ignore optional auth failures
  }
  next();
}
