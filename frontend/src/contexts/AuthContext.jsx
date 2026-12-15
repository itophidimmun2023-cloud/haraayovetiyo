import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState(null);
  const [privateInfo, setPrivateInfo] = useState(null);
  const [adminRole, setAdminRole] = useState(null);
  const [notifications, setNotifications] = useState([]);

  const loadUserRecords = async (u) => {
    try {
      const profileRef = doc(db, 'userProfiles', u.uid);
      const privateRef = doc(db, 'userPrivate', u.uid);
      const adminRef = doc(db, 'admins', u.uid);

      const [profSnap, privSnap, admSnap] = await Promise.all([
        getDoc(profileRef).catch(() => null),
        getDoc(privateRef).catch(() => null),
        getDoc(adminRef).catch(() => null),
      ]);

      const isBootstrapAdmin =
        u.emailVerified && u.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase();

      if (admSnap?.exists()) {
        const admData = admSnap.data();
        setAdminRole(admData.role || 'ADMIN');
      } else if (isBootstrapAdmin) {
        setAdminRole('SUPER_ADMIN');
      } else {
        setAdminRole(null);
      }

      if (profSnap?.exists()) {
        setProfile(profSnap.data());
      } else if (u.emailVerified) {
        const newProfile = {
          uid: u.uid,
          displayName: u.displayName || u.email?.split('@')[0] || 'Community Member',
          photoURL: u.photoURL || '',
          role: 'USER',
          verified: false,
          trustScore: 20,
          isSuspended: false,
        };
        await setDoc(profileRef, {
          ...newProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setProfile(newProfile);
      }

      if (privSnap?.exists()) {
        setPrivateInfo(privSnap.data());
      } else if (u.emailVerified) {
        const newPriv = {
          uid: u.uid,
          email: u.email || '',
          hidePhonePublicly: true,
          emailNotifications: true,
          pushNotifications: false,
          blockedUserIds: [],
          recentlyViewedIds: [],
        };
        await setDoc(privateRef, {
          ...newPriv,
          updatedAt: serverTimestamp(),
        });
        setPrivateInfo(newPriv);
      }
    } catch (err) {
      console.warn('Profile load deferred:', err);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        await loadUserRecords(u);
      } else {
        setProfile(null);
        setPrivateInfo(null);
        setAdminRole(null);
        setNotifications([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user?.uid) return;
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.uid),
      limit(30)
    );
    let firstSnapshot = true;
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        items.sort((a, b) => {
          const tA = a.createdAt?.seconds || 0;
          const tB = b.createdAt?.seconds || 0;
          return tB - tA;
        });

        if (!firstSnapshot) {
          const hasUnreadNew = items.some((it) => !it.read);
          if (hasUnreadNew) {
            try {
              const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
              const osc = audioCtx.createOscillator();
              const gain = audioCtx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
              gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
              osc.connect(gain);
              gain.connect(audioCtx.destination);
              osc.start();
              osc.stop(audioCtx.currentTime + 0.35);
            } catch {
              // Audio context not allowed or unsupported
            }
          }
        }
        firstSnapshot = false;
        setNotifications(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      }
    );
    return unsub;
  }, [authReady, user?.uid]);

  const role =
    adminRole ||
    (user?.emailVerified && user.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase()
      ? 'SUPER_ADMIN'
      : profile?.role || 'USER');

  const isSuperAdmin = role === 'SUPER_ADMIN';
  const isAdmin = role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'MODERATOR';

  const signInWithGoogle = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    await loadUserRecords(cred.user);
  };

  const signInWithEmail = async (email, password) => {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    await loadUserRecords(cred.user);
  };

  const registerWithEmail = async (email, password, displayName) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    await sendEmailVerification(cred.user);
  };

  const sendPasswordReset = async (email) => {
    await sendPasswordResetEmail(auth, email);
  };

  const resendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const signOutUser = async () => {
    await signOut(auth);
  };

  const refreshProfile = async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      setUser({ ...auth.currentUser });
      await loadUserRecords(auth.currentUser);
    }
  };

  const getIdToken = async (forceRefresh = false) => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken(forceRefresh);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        profile,
        privateInfo,
        role,
        isAdmin,
        isSuperAdmin,
        notifications,
        unreadCount,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendPasswordReset,
        resendVerification,
        signOutUser,
        refreshProfile,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
