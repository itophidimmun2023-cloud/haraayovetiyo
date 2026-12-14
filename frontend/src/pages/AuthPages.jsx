import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, KeyRound, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { NEPAL_PROVINCES, getDistrictsByProvince } from '../data/nepalLocations.js';
import { db } from '../lib/firebase.js';
import { LogoMark } from '../components/LogoMark.jsx';

export const LoginPage = () => {
  const { t } = useTranslation();
  const { signInWithGoogle, signInWithEmail } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signInWithEmail(email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please check your email/password or use Google Sign-In.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center">
          <div className="inline-flex justify-center mb-3">
            <LogoMark className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-bold text-[#17233D]">{t('nav.login')}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Access your reports, AI matches, and safe private messaging.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={busy}
          className="w-full py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-[#17233D] flex items-center justify-center gap-2.5 transition-colors"
        >
          <ShieldCheck className="w-4 h-4 text-[#2457C5]" />
          <span>Continue with Google</span>
        </button>

        <div className="relative flex items-center justify-center">
          <div className="border-t border-slate-200 w-full" />
          <span className="bg-white px-3 text-xs text-slate-400 uppercase tracking-wider">or</span>
          <div className="border-t border-slate-200 w-full" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-600">Password</label>
              <Link to="/forgot-password" className="text-xs font-medium text-[#2457C5] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8] disabled:opacity-50"
          >
            {busy ? 'Signing in...' : t('nav.login')}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500">
          New to Haraayo Vetiyo?{' '}
          <Link to="/register" className="font-semibold text-[#2457C5] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
};

export const RegisterPage = () => {
  const { signInWithGoogle, registerWithEmail } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await registerWithEmail(email.trim(), password, displayName.trim());
      navigate('/verify-email');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-[#17233D]">Create Your Account</h1>
          <p className="mt-1 text-sm text-slate-500">
            Join Nepal’s trusted Lost & Found community.
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            try {
              await signInWithGoogle();
              navigate('/complete-profile');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
            }
          }}
          className="w-full py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-[#17233D] flex items-center justify-center gap-2"
        >
          <ShieldCheck className="w-4 h-4 text-[#2457C5]" />
          <span>Sign Up Quickly with Google</span>
        </button>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Suman Limbu"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8] disabled:opacity-50"
          >
            {busy ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#2457C5] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export const ForgotPasswordPage = () => {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await sendPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset link.');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5 text-[#2457C5]">
          <KeyRound className="w-5 h-5" />
          <h1 className="text-xl font-bold text-[#17233D]">Reset Password</h1>
        </div>
        {sent ? (
          <div className="p-4 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/30 text-sm text-[#0F766E]">
            Password reset email sent to <strong>{email}</strong>. Check your inbox and spam folder.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-slate-500">
              Enter your registered email address and we will send a password reset link.
            </p>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8]"
            >
              Send Reset Link
            </button>
          </form>
        )}
        <Link to="/login" className="block text-center text-xs font-semibold text-[#2457C5] hover:underline">
          Back to Sign In
        </Link>
      </div>
    </div>
  );
};

export const VerifyEmailPage = () => {
  const { user, resendVerification, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [statusMsg, setStatusMsg] = useState('');

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm text-center space-y-5">
        <div className="mx-auto w-12 h-12 rounded-xl bg-[#2457C5]/10 text-[#2457C5] flex items-center justify-center">
          <Mail className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-[#17233D]">Verify Your Email</h1>
        <p className="text-sm text-slate-600">
          We sent a verification link to <strong>{user?.email || 'your email'}</strong>. Click the link, then refresh below to activate posting and messaging.
        </p>
        {statusMsg && <p className="text-xs text-[#0F766E] font-medium">{statusMsg}</p>}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={async () => {
              await refreshProfile();
              if (user?.emailVerified) {
                navigate('/complete-profile');
              } else {
                setStatusMsg('Checked status — if you just clicked the email link, reload once or try again in a few seconds.');
              }
            }}
            className="w-full py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8]"
          >
            I’ve Verified My Email
          </button>
          <button
            type="button"
            onClick={async () => {
              await resendVerification();
              setStatusMsg('Verification email resent.');
            }}
            className="w-full py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#17233D] hover:bg-slate-50"
          >
            Resend Verification Email
          </button>
        </div>
      </div>
    </div>
  );
};

export const CompleteProfilePage = () => {
  const { user, profile, privateInfo, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [province, setProvince] = useState(profile?.province || 'Bagmati Province');
  const [district, setDistrict] = useState(profile?.district || 'Kathmandu');
  const [phone, setPhone] = useState(privateInfo?.phone || '');
  const [saving, setSaving] = useState(false);

  const districts = getDistrictsByProvince(province);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await setDoc(
        doc(db, 'userProfiles', user.uid),
        {
          uid: user.uid,
          displayName: displayName.trim() || 'Community Member',
          photoURL: user.photoURL || '',
          role: profile?.role || 'USER',
          verified: profile?.verified || false,
          trustScore: profile?.trustScore ?? 20,
          province,
          district,
          isSuspended: profile?.isSuspended || false,
          createdAt: profile?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await setDoc(
        doc(db, 'userPrivate', user.uid),
        {
          uid: user.uid,
          email: user.email || '',
          phone: phone.trim(),
          hidePhonePublicly: true,
          alertProvince: province,
          alertDistrict: district,
          emailNotifications: true,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await refreshProfile();
      navigate('/dashboard');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5">
          <UserCheck className="w-5 h-5 text-[#13A89E]" />
          <h1 className="text-xl font-bold text-[#17233D]">Complete Your Nepal Profile</h1>
        </div>
        <p className="text-xs text-slate-500">
          Set your preferred province and district to receive nearby Lost & Found alerts safely. Your phone number stays private.
        </p>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Display Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Province</label>
              <select
                value={province}
                onChange={(e) => {
                  setProvince(e.target.value);
                  setDistrict('');
                }}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
              >
                {NEPAL_PROVINCES.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">District</label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
              >
                <option value="">Select District</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Private Phone Number (Hidden from public feeds)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+977 98XXXXXXXX"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8] flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save & Continue to Dashboard'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
