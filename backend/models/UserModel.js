export const USER_ROLES = ['USER', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN'];
export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'adhikaripradeep11@gmail.com';

export const UserModel = {
  profileCollection: 'userProfiles',
  privateCollection: 'userPrivate',

  isAdminRole(role) {
    return role === 'MODERATOR' || role === 'ADMIN' || role === 'SUPER_ADMIN';
  },

  createDefaultProfile(user) {
    return {
      uid: user.uid,
      displayName: user.displayName || user.email?.split('@')[0] || 'Community Member',
      photoURL: user.photoURL || '',
      role: 'USER',
      verified: false,
      trustScore: 20,
      isSuspended: false,
    };
  },
};
