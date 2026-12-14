import { Router } from 'express';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseConfig } from '../config/firebase.js';

const router = Router();

function getAdminServices() {
  if (getApps().length === 0) {
    const { projectId } = getFirebaseConfig();
    initializeApp({ projectId });
  }
  return {
    adminAuth: getAuth(),
    adminDb: getFirestore(),
  };
}

router.post('/users', async (req, res, next) => {
  try {
    const { email, password, displayName, role } = req.body || {};
    if (!email || !password || !displayName) {
      res.status(400).json({ error: 'Email, password, and display name are required' });
      return;
    }
    const { adminAuth, adminDb } = getAdminServices();
    const userRecord = await adminAuth.createUser({
      email,
      password,
      displayName,
      emailVerified: true,
    });

    const uid = userRecord.uid;
    const assignedRole = ['USER', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN'].includes(role) ? role : 'USER';

    await adminDb.doc(`userProfiles/${uid}`).set({
      uid,
      displayName,
      photoURL: '',
      role: assignedRole,
      verified: true,
      trustScore: 40,
      isSuspended: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await adminDb.doc(`userPrivate/${uid}`).set({
      uid,
      email,
      hidePhonePublicly: true,
      emailNotifications: true,
      pushNotifications: false,
      blockedUserIds: [],
      recentlyViewedIds: [],
      updatedAt: new Date(),
    });

    if (assignedRole === 'ADMIN' || assignedRole === 'MODERATOR' || assignedRole === 'SUPER_ADMIN') {
      await adminDb.doc(`admins/${uid}`).set({
        role: assignedRole,
        updatedAt: new Date(),
      });
    }

    res.json({ success: true, uid, email, displayName, role: assignedRole });
  } catch (err) {
    next(err);
  }
});

export default router;
