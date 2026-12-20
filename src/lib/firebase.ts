import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  linkWithCredential,
  updateProfile,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
  onAuthStateChanged,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  runTransaction,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  OperationType,
  WITHDRAWAL_SLABS,
  type FirestoreErrorInfo,
  type UserProfile,
  type WalletTransaction,
  type WithdrawalRequest,
  type MatchEntry,
  type LeaderboardPlayer,
  type AppNotification,
  type SlotSelection,
  type ContestJoinedSlotWithUid,
  type ContestResultSummary,
  type ContestResultWinnerRow,
} from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function subscribeAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

function normalizePhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/email-already-in-use') {
    return 'This Gmail address is already registered. Switch to Login instead.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid Gmail address or password.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid Gmail address.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'For security, please log out and log back in before updating your password.';
  }
  if (code === 'auth/provider-already-linked') {
    return 'A password is already linked to this account.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'This sign-in method must be enabled in Firebase Console -> Authentication -> Sign-in method.';
  }
  if (code === 'auth/billing-not-enabled') {
    return 'Phone SMS OTP ke liye Firebase project mein Blaze billing plan ON karna zaroori hai (Console -> Usage & billing).';
  }
  if (code === 'auth/quota-exceeded') {
    return 'SMS OTP quota khatam ho gaya hai. Thodi der baad try karein ya Gmail OTP use karein.';
  }
  if (code === 'auth/invalid-phone-number') {
    return 'Please enter a valid 10-digit mobile number.';
  }
  if (code === 'auth/invalid-verification-code') {
    return 'Galat OTP code hai. Please check karke sahi 6-digit OTP enter karein.';
  }
  if (code === 'auth/code-expired') {
    return 'Yeh OTP expire ho gaya hai. Please Resend OTP click karein.';
  }
  if (code === 'auth/captcha-check-failed') {
    return 'Security verification fail hui. Page refresh karke dobara try karein.';
  }
  return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
}

let activeRecaptchaVerifier: RecaptchaVerifier | null = null;
let activeConfirmationResult: ConfirmationResult | null = null;

export function clearPhoneRecaptcha(): void {
  if (activeRecaptchaVerifier) {
    try {
      activeRecaptchaVerifier.clear();
    } catch {
      // Ignore cleanup error on detached DOM node
    }
    activeRecaptchaVerifier = null;
  }
  activeConfirmationResult = null;
}

function formatToE164Phone(raw: string): string {
  const trimmed = raw.trim();
  const digits = normalizePhoneDigits(trimmed);
  if (trimmed.startsWith('+') && digits.length >= 10 && digits.length <= 15) {
    return `+${digits}`;
  }
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  if (digits.length >= 11 && digits.length <= 15) {
    return `+${digits}`;
  }
  throw new Error('Enter a valid 10-digit mobile number (e.g. 9876543210).');
}

export async function sendPhoneSmsOtp(params: {
  phoneNumber: string;
  containerId?: string;
}): Promise<{ e164Phone: string; resendAfterSeconds: number }> {
  const e164Phone = formatToE164Phone(params.phoneNumber);
  const containerId = params.containerId || 'battlex-recaptcha-container';
  const containerEl = document.getElementById(containerId);
  if (!containerEl) {
    throw new Error('Security check container missing. Please refresh the page.');
  }

  // Always recreate verifier cleanly so resend/retry never throws already-rendered errors
  if (activeRecaptchaVerifier) {
    try {
      activeRecaptchaVerifier.clear();
    } catch {
      // Ignore
    }
    activeRecaptchaVerifier = null;
  }
  containerEl.innerHTML = '';

  try {
    activeRecaptchaVerifier = new RecaptchaVerifier(auth, containerEl, {
      size: 'invisible',
    });
    activeConfirmationResult = await signInWithPhoneNumber(
      auth,
      e164Phone,
      activeRecaptchaVerifier
    );
    return { e164Phone, resendAfterSeconds: 60 };
  } catch (err) {
    if (activeRecaptchaVerifier) {
      try {
        activeRecaptchaVerifier.clear();
      } catch {
        // Ignore
      }
      activeRecaptchaVerifier = null;
    }
    activeConfirmationResult = null;
    throw new Error(mapAuthError(err));
  }
}

export async function confirmPhoneSmsOtp(params: {
  otp: string;
  username?: string;
  phoneNumber?: string;
}): Promise<User> {
  const cleanOtp = params.otp.replace(/\D/g, '').slice(0, 6);
  if (cleanOtp.length !== 6) {
    throw new Error('Please enter the 6-digit SMS OTP.');
  }
  if (!activeConfirmationResult) {
    throw new Error('Pehle mobile number dal kar Send OTP click karein.');
  }

  try {
    const cred = await activeConfirmationResult.confirm(cleanOtp);
    const digits = normalizePhoneDigits(cred.user.phoneNumber || params.phoneNumber || '').slice(
      0,
      20
    );
    const displayName = (params.username || '').trim().slice(0, 40);
    if (displayName.length >= 2) {
      const normalizedHandle = displayName
        .toLowerCase()
        .replace(/\s+/g, '_')
        .replace(/[^a-z0-9_]/g, '')
        .replace(/^_+|_+$/g, '')
        .slice(0, 24);
      const cleanUser =
        normalizedHandle.length >= 3 && !looksLikePhoneHandle(normalizedHandle, digits)
          ? normalizedHandle
          : `player_${digits.slice(-4) || cred.user.uid.slice(0, 4)}`;
      await updateProfile(cred.user, { displayName }).catch(() => {});
      await ensureUserProfile(cred.user, {
        username: cleanUser,
        inGameName: displayName,
        phoneNumber: digits,
      });
    }
    clearPhoneRecaptcha();
    return cred.user;
  } catch (err) {
    throw new Error(mapAuthError(err));
  }
}

const pendingPhoneSignupOverrides = new Map<
  string,
  { username: string; inGameName: string; phoneNumber: string }
>();

function extractSyntheticPhoneDigits(email: string | null | undefined): string {
  if (!email) return '';
  const match = email.trim().match(/^p(\d{8,15})@battlex\.app$/i);
  return match ? match[1] : '';
}

function looksLikePhoneHandle(value: string | undefined | null, phoneDigits?: string): boolean {
  const v = (value || '').trim();
  if (!v) return true;
  if (/^p?\d{7,15}$/i.test(v)) return true;
  if (phoneDigits && phoneDigits.length >= 7 && (v === phoneDigits || v.toLowerCase() === `p${phoneDigits}`)) {
    return true;
  }
  return false;
}

export async function sendGmailOtp(email: string): Promise<{
  expiresInSeconds: number;
  resendAfterSeconds: number;
}> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.endsWith('@battlex.app')) {
    throw new Error('Please enter a valid Gmail address.');
  }

  let res: globalThis.Response;
  try {
    res = await fetch('/api/auth/send-email-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail }),
    });
  } catch {
    throw new Error('Network error while sending OTP. Please try again.');
  }

  const rawText = await res.text().catch(() => '');
  let data: {
    error?: string;
    expiresInSeconds?: number;
    resendAfterSeconds?: number;
  } = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    throw new Error(
      'OTP server response invalid. Please app ko Publish/refresh karein ya Email Link option use karein.'
    );
  }
  if (!res.ok) {
    throw new Error(data.error || 'Could not send OTP to your Gmail. Please try again.');
  }
  return {
    expiresInSeconds: Number(data.expiresInSeconds || 600),
    resendAfterSeconds: Number(data.resendAfterSeconds || 60),
  };
}

export async function verifyGmailOtp(params: {
  email: string;
  otp: string;
}): Promise<{ email: string; verificationToken: string }> {
  const cleanEmail = params.email.trim().toLowerCase().slice(0, 120);
  const cleanOtp = params.otp.replace(/\D/g, '').slice(0, 6);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.endsWith('@battlex.app')) {
    throw new Error('Please enter a valid Gmail address.');
  }
  if (cleanOtp.length !== 6) {
    throw new Error('Please enter the 6-digit OTP sent to your Gmail.');
  }

  let res: globalThis.Response;
  try {
    res = await fetch('/api/auth/verify-email-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail, otp: cleanOtp }),
    });
  } catch {
    throw new Error('Network error while verifying OTP. Please try again.');
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    verified?: boolean;
    email?: string;
    verificationToken?: string;
  };
  if (!res.ok || !data.verified || !data.verificationToken) {
    throw new Error(data.error || 'Invalid or expired OTP. Please try again.');
  }
  return {
    email: data.email || cleanEmail,
    verificationToken: data.verificationToken,
  };
}

async function consumeGmailVerificationToken(
  email: string,
  verificationToken: string
): Promise<void> {
  let res: globalThis.Response;
  try {
    res = await fetch('/api/auth/consume-verification-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, verificationToken }),
    });
  } catch {
    throw new Error('Network error while confirming Gmail verification. Please try again.');
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string; valid?: boolean };
  if (!res.ok || !data.valid) {
    throw new Error(
      data.error || 'Gmail OTP verification expired or invalid. Please verify again.'
    );
  }
}

export async function signUpWithEmail(params: {
  username: string;
  email: string;
  password: string;
  verificationToken?: string;
  useFirebaseVerificationLink?: boolean;
}): Promise<User> {
  const cleanEmail = params.email.trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.endsWith('@battlex.app')) {
    throw new Error('Please enter a valid Gmail address.');
  }
  const displayName = params.username.trim().slice(0, 40);
  if (displayName.length < 2) {
    throw new Error('Please enter your name (at least 2 characters).');
  }
  if (params.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  if (!params.useFirebaseVerificationLink) {
    if (!params.verificationToken) {
      throw new Error('Please verify your Gmail address with OTP before creating an account.');
    }
    await consumeGmailVerificationToken(cleanEmail, params.verificationToken);
  }

  const normalizedHandle = displayName
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  const emailHandle = cleanEmail
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 20);
  const cleanUser =
    normalizedHandle.length >= 3 && !looksLikePhoneHandle(normalizedHandle)
      ? normalizedHandle
      : emailHandle.length >= 3
      ? emailHandle
      : `player_${Date.now().toString().slice(-4)}`;

  pendingPhoneSignupOverrides.set(cleanEmail, {
    username: cleanUser,
    inGameName: displayName,
    phoneNumber: '',
  });

  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
    await updateProfile(cred.user, { displayName });
    await ensureUserProfile(cred.user, {
      username: cleanUser,
      inGameName: displayName,
      phoneNumber: '',
    });
    sendEmailVerification(cred.user).catch(() => {});
    return cred.user;
  } catch (err) {
    throw new Error(mapAuthError(err));
  } finally {
    pendingPhoneSignupOverrides.delete(cleanEmail);
  }
}

export async function signInWithEmail(params: {
  email: string;
  password: string;
}): Promise<User> {
  const cleanEmail = params.email.trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.endsWith('@battlex.app')) {
    throw new Error('Please enter your registered Gmail address.');
  }
  if (!params.password) {
    throw new Error('Enter your password.');
  }
  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, params.password);
    return cred.user;
  } catch (err) {
    throw new Error(mapAuthError(err));
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.endsWith('@battlex.app')) {
    throw new Error('Please enter a valid registered email address.');
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    // Prevent email enumeration on user-not-found
    if (code === 'auth/user-not-found') {
      return;
    }
    throw new Error(mapAuthError(err));
  }
}

export async function changeAccountPassword(params: {
  currentPassword?: string;
  newPassword: string;
}): Promise<'updated' | 'linked'> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first to update your password.');
  }
  if (params.newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
  try {
    if (hasPasswordProvider) {
      if (!user.email) {
        throw new Error('Account login email not found.');
      }
      if (!params.currentPassword) {
        throw new Error('Please enter your current password.');
      }
      const cred = EmailAuthProvider.credential(user.email, params.currentPassword);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, params.newPassword);
      return 'updated';
    }
    if (!user.email) {
      throw new Error('An email address is required to set a password for this account.');
    }
    const cred = EmailAuthProvider.credential(user.email, params.newPassword);
    await linkWithCredential(user, cred);
    return 'linked';
  } catch (err) {
    throw new Error(mapAuthError(err));
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function sanitizeUsername(raw: string, fallbackUid: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  if (cleaned.length >= 3 && !/^p?\d{7,15}$/.test(cleaned)) return cleaned;
  return `player_${fallbackUid.slice(0, 6)}`;
}

export async function ensureUserProfile(
  user: User,
  overrides?: { username?: string; inGameName?: string; phoneNumber?: string }
): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const pendingOverride = user.email
    ? pendingPhoneSignupOverrides.get(user.email.toLowerCase())
    : undefined;
  const effectiveOverrides = overrides ?? pendingOverride;
  const syntheticDigits = extractSyntheticPhoneDigits(user.email);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      let curUsername = String(data.username || '');
      let curInGameName = String(data.inGameName || '');
      let curPhone = String(data.phoneNumber || '');

      const authDisplay =
        user.displayName && !looksLikePhoneHandle(user.displayName, syntheticDigits || curPhone)
          ? user.displayName.trim().slice(0, 40)
          : '';
      const desiredIgn =
        effectiveOverrides?.inGameName?.trim().slice(0, 40) || authDisplay;
      const desiredUsername = effectiveOverrides?.username
        ? sanitizeUsername(effectiveOverrides.username, user.uid)
        : authDisplay
        ? sanitizeUsername(authDisplay, user.uid)
        : '';

      const patch: Record<string, unknown> = {};
      if (
        (looksLikePhoneHandle(curUsername, syntheticDigits || curPhone) ||
          (effectiveOverrides?.username && curUsername.startsWith('player_'))) &&
        desiredUsername &&
        desiredUsername !== curUsername
      ) {
        curUsername = desiredUsername;
        patch.username = desiredUsername;
      }
      if (
        (looksLikePhoneHandle(curInGameName, syntheticDigits || curPhone) ||
          curInGameName === String(data.username || '') && patch.username) &&
        desiredIgn &&
        desiredIgn !== curInGameName
      ) {
        curInGameName = desiredIgn;
        patch.inGameName = desiredIgn;
      }
      if (!curPhone && (effectiveOverrides?.phoneNumber || syntheticDigits)) {
        curPhone = normalizePhoneDigits(effectiveOverrides?.phoneNumber || syntheticDigits).slice(0, 20);
        if (curPhone) {
          patch.phoneNumber = curPhone;
        }
      }

      if (Object.keys(patch).length > 0) {
        try {
          const healBatch = writeBatch(db);
          healBatch.update(userRef, { ...patch, updatedAt: serverTimestamp() });
          if (patch.username) {
            healBatch.update(doc(db, 'leaderboard', user.uid), {
              username: curUsername,
              updatedAt: serverTimestamp(),
            });
          }
          await healBatch.commit();
        } catch {
          // Ignore non-critical background heal failure (e.g. missing leaderboard doc)
          if (Object.keys(patch).length > 0) {
            await updateDoc(userRef, { ...patch, updatedAt: serverTimestamp() }).catch(() => {});
          }
        }
      }

      return {
        uid: data.uid,
        username: curUsername,
        inGameName: curInGameName,
        gameUid: data.gameUid || '',
        email: data.email || '',
        phoneNumber: curPhone,
        referralCode: data.referralCode,
        depositBalance: Number(data.depositBalance || 0),
        winBalance: Number(data.winBalance || 0),
        matchesPlayed: Number(data.matchesPlayed || 0),
        totalKills: Number(data.totalKills || 0),
        totalEarning: Number(data.totalEarning || 0),
        importantNoticeEnabled: Boolean(data.importantNoticeEnabled ?? true),
      };
    }

    const emailPrefix =
      user.email && !syntheticDigits ? user.email.split('@')[0] : '';
    const safeDisplay =
      user.displayName && !looksLikePhoneHandle(user.displayName, syntheticDigits)
        ? user.displayName.trim()
        : '';
    const baseName = sanitizeUsername(
      effectiveOverrides?.username || safeDisplay || emailPrefix || `player_${user.uid.slice(0, 6)}`,
      user.uid
    );
    const referralCode = `${baseName.slice(0, 12)}${user.uid.slice(0, 4)}`.toLowerCase();
    const initialInGameName = (
      effectiveOverrides?.inGameName ||
      safeDisplay ||
      effectiveOverrides?.username ||
      emailPrefix ||
      'Player'
    ).slice(0, 40);
    const phoneDigits = normalizePhoneDigits(
      effectiveOverrides?.phoneNumber || user.phoneNumber || syntheticDigits || ''
    ).slice(0, 20);
    const storedEmail =
      user.email && !user.email.endsWith('@battlex.app') ? user.email.slice(0, 120) : '';

    const newProfilePayload = {
      uid: user.uid,
      username: baseName,
      inGameName: initialInGameName,
      gameUid: '',
      email: storedEmail,
      phoneNumber: phoneDigits,
      referralCode,
      depositBalance: 0,
      winBalance: 0,
      matchesPlayed: 0,
      totalKills: 0,
      totalEarning: 0,
      importantNoticeEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(userRef, newProfilePayload);
    batch.set(doc(db, 'leaderboard', user.uid), {
      uid: user.uid,
      username: baseName,
      weeklyPrize: 0,
      monthlyPrize: 0,
      fulltimePrize: 0,
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      uid: user.uid,
      username: baseName,
      inGameName: initialInGameName,
      gameUid: '',
      email: storedEmail,
      phoneNumber: phoneDigits,
      referralCode,
      depositBalance: 0,
      winBalance: 0,
      matchesPlayed: 0,
      totalKills: 0,
      totalEarning: 0,
      importantNoticeEnabled: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile) => void
): Unsubscribe {
  const userRef = doc(db, 'users', uid);
  return onSnapshot(
    userRef,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      onData({
        uid: data.uid,
        username: data.username,
        inGameName: data.inGameName,
        gameUid: data.gameUid || '',
        email: data.email || '',
        phoneNumber: data.phoneNumber || '',
        referralCode: data.referralCode,
        depositBalance: Number(data.depositBalance || 0),
        winBalance: Number(data.winBalance || 0),
        matchesPlayed: Number(data.matchesPlayed || 0),
        totalKills: Number(data.totalKills || 0),
        totalEarning: Number(data.totalEarning || 0),
        importantNoticeEnabled: Boolean(data.importantNoticeEnabled ?? true),
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
  );
}

export async function fetchUserTransactions(uid: string): Promise<WalletTransaction[]> {
  const path = `users/${uid}/transactions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'transactions'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
      return {
        id: d.id,
        userId: data.userId,
        type: data.type,
        walletSource: data.walletSource,
        txNumber: data.txNumber,
        amount: Number(data.amount),
        newBalance: Number(data.newBalance),
        description: data.description,
        contestId: data.contestId || '',
        timestampLabel: ts.toLocaleString('en-IN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeUserTransactions(
  uid: string,
  onTxs: (txs: WalletTransaction[]) => void
): Unsubscribe {
  const path = `users/${uid}/transactions`;
  const q = query(
    collection(db, 'users', uid, 'transactions'),
    where('userId', '==', uid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const sorted = snap.docs
        .map((d) => {
          const data = d.data();
          const ts = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
          return {
            tsMs: ts.getTime(),
            item: {
              id: d.id,
              userId: data.userId,
              type: data.type,
              walletSource: data.walletSource,
              txNumber: data.txNumber,
              amount: Number(data.amount),
              newBalance: Number(data.newBalance),
              description: data.description,
              contestId: data.contestId || '',
              timestampLabel: ts.toLocaleString('en-IN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              }),
            } satisfies WalletTransaction,
          };
        })
        .sort((a, b) => b.tsMs - a.tsMs)
        .map((x) => x.item);
      onTxs(sorted);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function fetchUserEntries(uid: string): Promise<MatchEntry[]> {
  const path = `users/${uid}/entries`;
  try {
    const q = query(
      collection(db, 'users', uid, 'entries'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: data.userId,
        contestId: data.contestId,
        contestTitle: data.contestTitle,
        categoryId: data.categoryId,
        categoryLabel: data.categoryLabel,
        teamNumber: Number(data.teamNumber),
        positionSlot: data.positionSlot,
        inGameName: data.inGameName,
        entryFee: Number(data.entryFee),
        status: data.status,
        scheduleLabel: data.scheduleLabel,
        mapName: data.mapName,
        matchType: data.matchType,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchContestSlots(
  contestId: string
): Promise<Array<{ teamNumber: number; positionSlot: 'A' | 'B' | 'C' | 'D'; inGameName: string }>> {
  const path = 'contestSlots';
  try {
    const q = query(
      collection(db, 'contestSlots'),
      where('isPublic', '==', true),
      where('contestId', '==', contestId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        teamNumber: Number(data.teamNumber),
        positionSlot: data.positionSlot,
        inGameName: data.inGameName,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAllContestSlots(
  onSlotsByContest: (
    byContest: Record<
      string,
      Array<{ teamNumber: number; positionSlot: 'A' | 'B' | 'C' | 'D'; inGameName: string }>
    >
  ) => void
): Unsubscribe {
  const path = 'contestSlots';
  const q = query(
    collection(db, 'contestSlots'),
    where('isPublic', '==', true),
    limit(2000)
  );
  return onSnapshot(
    q,
    (snap) => {
      const grouped: Record<
        string,
        Array<{ teamNumber: number; positionSlot: 'A' | 'B' | 'C' | 'D'; inGameName: string }>
      > = {};
      for (const d of snap.docs) {
        const data = d.data();
        const cid = typeof data.contestId === 'string' ? data.contestId : '';
        if (!cid) continue;
        if (!grouped[cid]) grouped[cid] = [];
        grouped[cid].push({
          teamNumber: Number(data.teamNumber),
          positionSlot: data.positionSlot,
          inGameName: data.inGameName,
        });
      }
      onSlotsByContest(grouped);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function fetchPublicLeaderboard(): Promise<LeaderboardPlayer[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('isPublic', '==', true),
      orderBy('weeklyPrize', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: data.uid,
        username: data.username,
        weeklyPrize: Number(data.weeklyPrize || 0),
        monthlyPrize: Number(data.monthlyPrize || 0),
        fulltimePrize: Number(data.fulltimePrize || 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateProfileSettings(
  uid: string,
  updates: {
    username?: string;
    inGameName?: string;
    gameUid?: string;
    email?: string;
    phoneNumber?: string;
    importantNoticeEnabled?: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.username !== undefined) {
      const sanitized = updates.username.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32);
      if (sanitized.length < 2) {
        throw new Error('Username must have at least 2 letters or numbers.');
      }
      clean.username = sanitized;
    }
    if (updates.inGameName !== undefined) {
      const trimmedIgn = updates.inGameName.trim().slice(0, 40);
      if (trimmedIgn.length < 1) {
        throw new Error('In-Game Name cannot be empty.');
      }
      clean.inGameName = trimmedIgn;
    }
    if (updates.gameUid !== undefined) {
      clean.gameUid = updates.gameUid.trim().slice(0, 24);
    }
    if (updates.email !== undefined) {
      const trimmedEmail = updates.email.trim().toLowerCase().slice(0, 120);
      if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        throw new Error('Please enter a valid email address.');
      }
      clean.email = trimmedEmail;
    }
    if (updates.phoneNumber !== undefined) {
      clean.phoneNumber = normalizePhoneDigits(updates.phoneNumber).slice(0, 20);
    }
    if (updates.importantNoticeEnabled !== undefined) {
      clean.importantNoticeEnabled = updates.importantNoticeEnabled;
    }
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Username must') ||
        error.message.includes('In-Game Name') ||
        error.message.includes('valid email'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function executeWalletAction(
  profile: UserProfile,
  action: 'deposit' | 'withdraw',
  amount: number,
  detail: string
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Must be signed in to update wallet.');
  }
  const uid = currentUser.uid;
  const activeProfile = profile.uid === uid ? profile : await ensureUserProfile(currentUser);
  const path = `users/${uid}`;
  try {
    const txId = `tx_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    const txNum = `BX${Math.floor(100000 + Math.random() * 899999)}`;
    const batch = writeBatch(db);
    const userRef = doc(db, 'users', uid);

    if (action === 'deposit') {
      const nextDeposit = activeProfile.depositBalance + amount;
      const nextTotal = nextDeposit + activeProfile.winBalance;
      batch.update(userRef, {
        depositBalance: nextDeposit,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', uid, 'transactions', txId), {
        userId: uid,
        type: 'credit',
        walletSource: 'depositWallet',
        txNumber: txNum,
        amount,
        newBalance: nextTotal,
        description: detail.slice(0, 240),
        contestId: '',
        createdAt: serverTimestamp(),
      });
    } else {
      const nextWin = Math.max(0, activeProfile.winBalance - amount);
      const nextTotal = activeProfile.depositBalance + nextWin;
      batch.update(userRef, {
        winBalance: nextWin,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', uid, 'transactions', txId), {
        userId: uid,
        type: 'debit',
        walletSource: 'winWallet',
        txNumber: txNum,
        amount,
        newBalance: nextTotal,
        description: detail.slice(0, 240),
        contestId: '',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

const WITHDRAWAL_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateWithdrawalCode(amount: number): string {
  const bytes = new Uint8Array(6);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += WITHDRAWAL_CODE_CHARS[bytes[i] % WITHDRAWAL_CODE_CHARS.length];
  }
  return `BXW-${amount}-${suffix}`;
}

export async function executeWithdrawalRequest(params: {
  profile: UserProfile;
  amount: number;
  upiId: string;
}): Promise<WithdrawalRequest> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Must be signed in to withdraw coins.');
  }
  const uid = currentUser.uid;
  const cleanAmount = Math.round(Number(params.amount) || 0);
  const cleanUpi = params.upiId.trim().slice(0, 100);
  if (!(WITHDRAWAL_SLABS as readonly number[]).includes(cleanAmount)) {
    throw new Error(
      `Withdrawal amount is locked. Choose from: ${WITHDRAWAL_SLABS.join(', ')} coins.`
    );
  }
  if (cleanUpi.length < 3 || !cleanUpi.includes('@')) {
    throw new Error('Please enter a valid UPI ID or Email (e.g. player@okaxis).');
  }

  const activeProfile = params.profile.uid === uid ? params.profile : await ensureUserProfile(currentUser);
  const requestId = `wd_${uid.slice(0, 6)}_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const withdrawalCode = generateWithdrawalCode(cleanAmount);
  const txId = `tx_wd_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const txNum = `WD${Math.floor(100000 + Math.random() * 899999)}`;
  const path = `withdrawalRequests/${requestId}`;

  try {
    await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', uid);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('User profile not initialized.');
      }
      const userData = userSnap.data();
      const currentWin = Number(userData.winBalance || 0);
      const currentDeposit = Number(userData.depositBalance || 0);
      if (currentWin < cleanAmount) {
        throw new Error(`Insufficient Win Balance. Available withdrawable coins: ${currentWin}.`);
      }

      const nextWin = currentWin - cleanAmount;
      const nextTotal = currentDeposit + nextWin;
      const cleanUsername = String(userData.username || activeProfile.username).slice(0, 32);
      const cleanIgn = String(userData.inGameName || activeProfile.inGameName || cleanUsername).slice(0, 40);

      tx.update(userRef, {
        winBalance: nextWin,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'users', uid, 'transactions', txId), {
        userId: uid,
        type: 'debit',
        walletSource: 'winWallet',
        txNumber: txNum,
        amount: cleanAmount,
        newBalance: nextTotal,
        description: `Withdrawal Code ${withdrawalCode} to ${cleanUpi} (Pending)`.slice(0, 240),
        contestId: '',
        createdAt: serverTimestamp(),
      });

      tx.set(doc(db, 'withdrawalRequests', requestId), {
        requestId,
        userId: uid,
        username: cleanUsername,
        inGameName: cleanIgn,
        amount: cleanAmount,
        upiId: cleanUpi,
        withdrawalCode,
        status: 'pending',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    return {
      requestId,
      userId: uid,
      username: activeProfile.username,
      inGameName: activeProfile.inGameName || activeProfile.username,
      amount: cleanAmount,
      upiId: cleanUpi,
      withdrawalCode,
      status: 'pending',
      adminNote: '',
      timestampLabel: 'Just now',
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('Insufficient Win Balance')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserWithdrawalRequests(
  uid: string,
  onRequests: (items: WithdrawalRequest[]) => void
): Unsubscribe {
  const path = 'withdrawalRequests';
  const q = query(
    collection(db, 'withdrawalRequests'),
    where('userId', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const sorted = snap.docs
        .map((d) => {
          const data = d.data();
          const ts = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
          return {
            tsMs: ts.getTime(),
            item: {
              requestId: data.requestId || d.id,
              userId: data.userId,
              username: data.username || 'player',
              inGameName: data.inGameName || data.username || 'Player',
              amount: Number(data.amount || 0),
              upiId: data.upiId || '',
              withdrawalCode: String(data.withdrawalCode || ''),
              status: data.status || 'pending',
              adminNote: data.adminNote || '',
              timestampLabel: ts.toLocaleString('en-IN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              }),
            } satisfies WithdrawalRequest,
          };
        })
        .sort((a, b) => b.tsMs - a.tsMs)
        .map((x) => x.item);
      onRequests(sorted);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAllWithdrawalRequests(
  onRequests: (items: WithdrawalRequest[]) => void
): Unsubscribe {
  const path = 'withdrawalRequests';
  const q = query(collection(db, 'withdrawalRequests'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const order: Record<string, number> = { pending: 0, paid: 1, rejected: 2 };
      const sorted = snap.docs
        .map((d) => {
          const data = d.data();
          const ts = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
          return {
            tsMs: ts.getTime(),
            item: {
              requestId: data.requestId || d.id,
              userId: data.userId,
              username: data.username || 'player',
              inGameName: data.inGameName || data.username || 'Player',
              amount: Number(data.amount || 0),
              upiId: data.upiId || '',
              withdrawalCode: String(data.withdrawalCode || ''),
              status: (data.status || 'pending') as WithdrawalRequest['status'],
              adminNote: data.adminNote || '',
              timestampLabel: ts.toLocaleString('en-IN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              }),
            } satisfies WithdrawalRequest,
          };
        })
        .sort((a, b) => {
          const sDiff = (order[a.item.status] ?? 9) - (order[b.item.status] ?? 9);
          if (sDiff !== 0) return sDiff;
          return b.tsMs - a.tsMs;
        })
        .map((x) => x.item);
      onRequests(sorted);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAllUsersForAdmin(
  onUsers: (users: UserProfile[]) => void
): Unsubscribe {
  const path = 'users';
  const q = query(collection(db, 'users'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list: UserProfile[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            uid: data.uid || d.id,
            username: data.username || 'player',
            inGameName: data.inGameName || data.username || 'Player',
            gameUid: data.gameUid || '',
            email: data.email || '',
            phoneNumber: data.phoneNumber || '',
            referralCode: data.referralCode || '',
            depositBalance: Number(data.depositBalance || 0),
            winBalance: Number(data.winBalance || 0),
            matchesPlayed: Number(data.matchesPlayed || 0),
            totalKills: Number(data.totalKills || 0),
            totalEarning: Number(data.totalEarning || 0),
            importantNoticeEnabled: Boolean(data.importantNoticeEnabled ?? true),
          };
        })
        .sort((a, b) => a.username.localeCompare(b.username));
      onUsers(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function adminCreditUserCoins(params: {
  targetUid: string;
  amount: number;
  walletTarget: 'winWallet' | 'depositWallet';
  reason?: string;
}): Promise<{ targetUsername: string; newWinBalance: number; newDepositBalance: number }> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Must be signed in as admin to send coins.');
  }
  const cleanAmount = Math.round(Number(params.amount) || 0);
  if (cleanAmount < 1 || cleanAmount > 100000) {
    throw new Error('Enter a coin amount between 1 and 100,000.');
  }
  const cleanReason = (params.reason?.trim() || 'Admin Payout / Reward').slice(0, 140);
  const path = `users/${params.targetUid}`;
  const txId = `tx_adm_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const txNum = `AD${Math.floor(100000 + Math.random() * 899999)}`;
  const notifId = `coin_${Date.now()}_${Math.floor(Math.random() * 999)}`;

  try {
    let resultUsername = '';
    let resultWin = 0;
    let resultDeposit = 0;

    await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', params.targetUid);
      const lbRef = doc(db, 'leaderboard', params.targetUid);
      const [userSnap, lbSnap] = await Promise.all([tx.get(userRef), tx.get(lbRef)]);

      if (!userSnap.exists()) {
        throw new Error('Selected player account was not found.');
      }

      const userData = userSnap.data();
      const curDeposit = Number(userData.depositBalance || 0);
      const curWin = Number(userData.winBalance || 0);
      const curEarning = Number(userData.totalEarning || 0);

      const nextDeposit =
        params.walletTarget === 'depositWallet'
          ? Math.min(1000000, curDeposit + cleanAmount)
          : curDeposit;
      const nextWin =
        params.walletTarget === 'winWallet'
          ? Math.min(1000000, curWin + cleanAmount)
          : curWin;
      const nextTotalEarning =
        params.walletTarget === 'winWallet'
          ? Math.min(10000000, curEarning + cleanAmount)
          : curEarning;
      const nextTotal = nextDeposit + nextWin;

      resultUsername = String(userData.username || 'player');
      resultWin = nextWin;
      resultDeposit = nextDeposit;

      tx.update(userRef, {
        depositBalance: nextDeposit,
        winBalance: nextWin,
        totalEarning: nextTotalEarning,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'users', params.targetUid, 'transactions', txId), {
        userId: params.targetUid,
        type: 'credit',
        walletSource: params.walletTarget,
        txNumber: txNum,
        amount: cleanAmount,
        newBalance: nextTotal,
        description: `${cleanReason} (Sent by Admin)`.slice(0, 240),
        contestId: '',
        createdAt: serverTimestamp(),
      });

      const walletLabel =
        params.walletTarget === 'winWallet'
          ? 'Win Balance (Withdrawable via UPI)'
          : 'Deposit Balance';

      tx.set(doc(db, 'users', params.targetUid, 'notifications', notifId), {
        userId: params.targetUid,
        createdBy: currentUser.uid,
        contestId: '',
        title: `+${cleanAmount} Coins Received!`.slice(0, 120),
        body: `Admin sent ${cleanAmount} coins to your ${walletLabel}. Reason: ${cleanReason}`.slice(
          0,
          300
        ),
        roomId: '',
        roomPass: '',
        unread: true,
        createdAt: serverTimestamp(),
      });

      if (params.walletTarget === 'winWallet' && lbSnap.exists()) {
        const lbData = lbSnap.data();
        tx.update(lbRef, {
          weeklyPrize: Math.min(10000000, Number(lbData.weeklyPrize || 0) + cleanAmount),
          monthlyPrize: Math.min(10000000, Number(lbData.monthlyPrize || 0) + cleanAmount),
          fulltimePrize: Math.min(10000000, Number(lbData.fulltimePrize || 0) + cleanAmount),
          updatedAt: serverTimestamp(),
        });
      }
    });

    return {
      targetUsername: resultUsername,
      newWinBalance: resultWin,
      newDepositBalance: resultDeposit,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('not found')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminProcessWithdrawalRequest(params: {
  requestId: string;
  decision: 'paid' | 'rejected';
  adminNote?: string;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Must be signed in as admin to process withdrawals.');
  }
  const cleanNote = (params.adminNote?.trim() || '').slice(0, 200);
  const path = `withdrawalRequests/${params.requestId}`;
  const txId = `tx_rf_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const txNum = `RF${Math.floor(100000 + Math.random() * 899999)}`;
  const notifId = `wd_${Date.now()}_${Math.floor(Math.random() * 999)}`;

  try {
    await runTransaction(db, async (tx) => {
      const reqRef = doc(db, 'withdrawalRequests', params.requestId);
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists()) {
        throw new Error('Withdrawal request not found.');
      }
      const reqData = reqSnap.data();
      if (reqData.status !== 'pending') {
        throw new Error(`This request is already marked as ${reqData.status}.`);
      }

      const targetUid = String(reqData.userId);
      const amount = Number(reqData.amount || 0);
      const upiId = String(reqData.upiId || '');
      const withdrawalCode = String(reqData.withdrawalCode || '');
      const userRef = doc(db, 'users', targetUid);
      const userSnap = params.decision === 'rejected' ? await tx.get(userRef) : null;

      tx.update(reqRef, {
        status: params.decision,
        adminNote: cleanNote,
        updatedAt: serverTimestamp(),
      });

      if (params.decision === 'rejected' && userSnap && userSnap.exists()) {
        const uData = userSnap.data();
        const curWin = Number(uData.winBalance || 0);
        const curDeposit = Number(uData.depositBalance || 0);
        const nextWin = Math.min(1000000, curWin + amount);
        const nextTotal = curDeposit + nextWin;

        tx.update(userRef, {
          winBalance: nextWin,
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'users', targetUid, 'transactions', txId), {
          userId: targetUid,
          type: 'credit',
          walletSource: 'winWallet',
          txNumber: txNum,
          amount,
          newBalance: nextTotal,
          description: `Refund: Withdrawal${withdrawalCode ? ` (${withdrawalCode})` : ''} of ${amount} coins to ${upiId} declined${
            cleanNote ? ` (${cleanNote})` : ''
          }`.slice(0, 240),
          contestId: '',
          createdAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'users', targetUid, 'notifications', notifId), {
        userId: targetUid,
        createdBy: currentUser.uid,
        contestId: '',
        title:
          params.decision === 'paid'
            ? `Withdrawal Paid: ₹${amount} Sent!`
            : `Withdrawal Declined & ${amount} Coins Refunded`,
        body:
          params.decision === 'paid'
            ? `${amount} coins (₹${amount})${withdrawalCode ? ` · Code ${withdrawalCode}` : ''} sent to ${upiId}${cleanNote ? ` · ${cleanNote}` : ''}`.slice(
                0,
                300
              )
            : `${amount} coins${withdrawalCode ? ` (${withdrawalCode})` : ''} refunded to your Win Balance${cleanNote ? ` · Reason: ${cleanNote}` : ''}`.slice(
                0,
                300
              ),
        roomId: '',
        roomPass: '',
        unread: true,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('not found') || error.message.includes('already marked'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function commitContestJoin(params: {
  profile: UserProfile;
  contestId: string;
  displayContestId?: string;
  contestTitle: string;
  categoryId: string;
  categoryLabel: string;
  entryFee: number;
  totalSpots: number;
  maxSlotsPerUser: number;
  slots: Array<SlotSelection & { inGameName: string }>;
  scheduleLabel: string;
  mapName: string;
  matchType: string;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Must be signed in to join match.');
  }
  const uid = currentUser.uid;
  if (params.profile.uid !== uid) {
    await ensureUserProfile(currentUser);
  }

  const {
    contestId,
    displayContestId,
    contestTitle,
    categoryId,
    categoryLabel,
    entryFee,
    totalSpots,
    maxSlotsPerUser,
    slots,
    scheduleLabel,
    mapName,
    matchType,
  } = params;
  const shownId = displayContestId || contestId;

  if (slots.length === 0) {
    throw new Error('Please select at least 1 slot to join.');
  }
  if (slots.length > maxSlotsPerUser) {
    throw new Error(`You can book at most ${maxSlotsPerUser} slot(s) in this match.`);
  }

  const path = `users/${uid}/entries`;
  try {
    // Check live slot capacity and user's existing bookings in this contest
    const [existingSlots, userEntries] = await Promise.all([
      fetchContestSlots(contestId),
      fetchUserEntries(uid),
    ]);

    const remainingCapacity = Math.max(0, totalSpots - existingSlots.length);
    if (remainingCapacity === 0 || slots.length > remainingCapacity) {
      throw new Error(
        remainingCapacity === 0
          ? `Match #${shownId} is full (${totalSpots}/${totalSpots}).`
          : `Only ${remainingCapacity} spot(s) left in Match #${shownId}.`
      );
    }

    const userExistingCount = userEntries.filter((e) => e.contestId === contestId).length;
    if (userExistingCount + slots.length > maxSlotsPerUser) {
      const remainingForUser = Math.max(0, maxSlotsPerUser - userExistingCount);
      throw new Error(
        remainingForUser === 0
          ? `You have already booked the maximum ${maxSlotsPerUser} slot(s) for this match.`
          : `You can book at most ${remainingForUser} more slot(s) in this match.`
      );
    }

    const totalFee = entryFee * slots.length;
    const txId = `tx_join_${contestId}_${Date.now()}`;
    const userRef = doc(db, 'users', uid);
    const joinedRef = doc(db, 'users', uid, 'joinedContests', contestId);

    await runTransaction(db, async (tx) => {
      // All reads first
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('User profile not initialized. Please try again.');
      }
      const joinedSnap = await tx.get(joinedRef);
      const slotRefs = slots.map((s) =>
        doc(db, 'contestSlots', `${contestId}_${s.teamNumber}_${s.positionSlot}`)
      );
      const slotSnaps = await Promise.all(slotRefs.map((ref) => tx.get(ref)));

      for (let i = 0; i < slotSnaps.length; i++) {
        if (slotSnaps[i].exists()) {
          const taken = slots[i];
          throw new Error(
            `Team ${taken.teamNumber}-${taken.positionSlot} was just taken by another player! Please pick another open slot.`
          );
        }
      }

      const userData = userSnap.data();
      let nextDeposit = Number(userData.depositBalance || 0);
      let nextWin = Number(userData.winBalance || 0);
      const currentMatchesPlayed = Number(userData.matchesPlayed || 0);

      if (nextDeposit + nextWin < totalFee) {
        throw new Error('Insufficient coin balance. Please add coins to your wallet first.');
      }

      let walletSource: 'depositWallet' | 'winWallet' = 'depositWallet';
      if (nextDeposit >= totalFee) {
        nextDeposit -= totalFee;
        walletSource = 'depositWallet';
      } else {
        const remaining = totalFee - nextDeposit;
        nextDeposit = 0;
        nextWin = Math.max(0, nextWin - remaining);
        walletSource = 'winWallet';
      }

      const nextTotal = nextDeposit + nextWin;

      // All writes
      tx.update(userRef, {
        depositBalance: nextDeposit,
        winBalance: nextWin,
        matchesPlayed: currentMatchesPlayed + (joinedSnap.exists() ? 0 : 1),
        updatedAt: serverTimestamp(),
      });

      if (!joinedSnap.exists()) {
        tx.set(joinedRef, {
          userId: uid,
          contestId,
          createdAt: serverTimestamp(),
        });
      }

      slots.forEach((s, idx) => {
        const entryId = `entry_${contestId}_${s.teamNumber}_${s.positionSlot}`;
        const cleanIgn = s.inGameName.trim().slice(0, 40);
        tx.set(doc(db, 'users', uid, 'entries', entryId), {
          userId: uid,
          contestId,
          contestTitle: contestTitle.slice(0, 160),
          categoryId,
          categoryLabel: categoryLabel.slice(0, 60),
          teamNumber: s.teamNumber,
          positionSlot: s.positionSlot,
          inGameName: cleanIgn,
          entryFee,
          status: 'upcoming',
          scheduleLabel: scheduleLabel.slice(0, 60),
          mapName: mapName.slice(0, 40),
          matchType: matchType.slice(0, 20),
          createdAt: serverTimestamp(),
        });

        tx.set(slotRefs[idx], {
          contestId,
          userId: uid,
          teamNumber: s.teamNumber,
          positionSlot: s.positionSlot,
          inGameName: cleanIgn,
          isPublic: true,
          createdAt: serverTimestamp(),
        });
      });

      const slotSummary = slots.map((s) => `${s.teamNumber}-${s.positionSlot}`).join(', ');
      tx.set(doc(db, 'users', uid, 'transactions', txId), {
        userId: uid,
        type: 'debit',
        walletSource,
        txNumber: `BX${Math.floor(100000 + Math.random() * 899999)}`,
        amount: totalFee,
        newBalance: nextTotal,
        description: `Joined Contest #${shownId} (${slots.length} slot${
          slots.length > 1 ? 's' : ''
        }: Team ${slotSummary})`.slice(0, 240),
        contestId,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('just taken') ||
        error.message.includes('is full') ||
        error.message.includes('spot(s) left') ||
        error.message.includes('at most') ||
        error.message.includes('Insufficient') ||
        error.message.includes('select at least'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const ADMIN_EMAIL = 'navneetmaurya166@gmail.com';

export interface AppBrandingConfig {
  appName: string;
  adminName: string;
  apkDownloadUrl: string;
}

export interface AdminAccessConfig {
  adminEmail: string;
  allowBootstrapAdmin: boolean;
}

export const DEFAULT_APP_BRANDING: AppBrandingConfig = {
  appName: 'BattleX',
  adminName: 'BattleX Admin',
  apkDownloadUrl: '',
};

const BRANDING_CACHE_KEY = 'battlex_app_branding_v1';

export function getCachedAppBranding(): AppBrandingConfig {
  if (typeof window === 'undefined') return DEFAULT_APP_BRANDING;
  try {
    const raw = window.localStorage.getItem(BRANDING_CACHE_KEY);
    if (!raw) return DEFAULT_APP_BRANDING;
    const parsed = JSON.parse(raw) as Partial<AppBrandingConfig>;
    const rawApkUrl = typeof parsed.apkDownloadUrl === 'string' ? parsed.apkDownloadUrl.trim().slice(0, 500) : '';
    return {
      appName:
        typeof parsed.appName === 'string' && parsed.appName.trim().length >= 2
          ? parsed.appName.trim().slice(0, 40)
          : DEFAULT_APP_BRANDING.appName,
      adminName:
        typeof parsed.adminName === 'string' && parsed.adminName.trim().length >= 2
          ? parsed.adminName.trim().slice(0, 40)
          : DEFAULT_APP_BRANDING.adminName,
      apkDownloadUrl: rawApkUrl.startsWith('https://') ? rawApkUrl : '',
    };
  } catch {
    return DEFAULT_APP_BRANDING;
  }
}

export function saveCachedAppBranding(branding: AppBrandingConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BRANDING_CACHE_KEY, JSON.stringify(branding));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function isAdminUser(user: User | null): boolean {
  if (!user) return false;
  return Boolean(user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL);
}

export async function resolveAdminStatus(
  user: User | null
): Promise<{ isAdmin: boolean; config: AdminAccessConfig | null }> {
  if (!user || !user.emailVerified || !user.email) {
    return { isAdmin: false, config: null };
  }
  const userEmail = user.email.toLowerCase();
  try {
    const snap = await getDoc(doc(db, 'adminConfig', 'primary'));
    if (!snap.exists()) {
      const fallback: AdminAccessConfig = {
        adminEmail: ADMIN_EMAIL,
        allowBootstrapAdmin: true,
      };
      return {
        isAdmin: userEmail === ADMIN_EMAIL,
        config: userEmail === ADMIN_EMAIL ? fallback : null,
      };
    }
    const data = snap.data();
    const cfg: AdminAccessConfig = {
      adminEmail:
        typeof data.adminEmail === 'string' && data.adminEmail.trim()
          ? data.adminEmail.trim().toLowerCase()
          : ADMIN_EMAIL,
      allowBootstrapAdmin: Boolean(data.allowBootstrapAdmin ?? true),
    };
    const isAdmin =
      userEmail === cfg.adminEmail || (cfg.allowBootstrapAdmin && userEmail === ADMIN_EMAIL);
    return { isAdmin, config: isAdmin ? cfg : null };
  } catch {
    // Non-admin users receive permission-denied when reading /adminConfig/primary
    return { isAdmin: false, config: null };
  }
}

export function subscribeAppBranding(
  onBranding: (branding: AppBrandingConfig) => void
): Unsubscribe {
  const path = 'appBranding/main';
  return onSnapshot(
    doc(db, 'appBranding', 'main'),
    (snap) => {
      if (!snap.exists()) {
        const cached = DEFAULT_APP_BRANDING;
        saveCachedAppBranding(cached);
        onBranding(cached);
        return;
      }
      const data = snap.data();
      const rawApkUrl = typeof data.apkDownloadUrl === 'string' ? data.apkDownloadUrl.trim().slice(0, 500) : '';
      const next: AppBrandingConfig = {
        appName:
          typeof data.appName === 'string' && data.appName.trim().length >= 2
            ? data.appName.trim().slice(0, 40)
            : DEFAULT_APP_BRANDING.appName,
        adminName:
          typeof data.adminName === 'string' && data.adminName.trim().length >= 2
            ? data.adminName.trim().slice(0, 40)
            : DEFAULT_APP_BRANDING.adminName,
        apkDownloadUrl: rawApkUrl.startsWith('https://') ? rawApkUrl : '',
      };
      saveCachedAppBranding(next);
      onBranding(next);
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export async function publishAppBranding(params: {
  appName: string;
  adminName: string;
  apkDownloadUrl?: string;
}): Promise<AppBrandingConfig> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Must be signed in as admin to update app & admin name.');
  }
  const cleanAppName = params.appName.trim().slice(0, 40);
  const cleanAdminName = params.adminName.trim().slice(0, 40);
  const cleanApkUrl = (params.apkDownloadUrl ?? '').trim().slice(0, 500);
  if (cleanAppName.length < 2) {
    throw new Error('App name must be at least 2 characters.');
  }
  if (cleanAdminName.length < 2) {
    throw new Error('Admin name must be at least 2 characters.');
  }
  if (cleanApkUrl && !cleanApkUrl.startsWith('https://')) {
    throw new Error('APK Download URL must start with https:// (or leave blank).');
  }
  const path = 'appBranding/main';
  try {
    await setDoc(doc(db, 'appBranding', 'main'), {
      configId: 'main',
      appName: cleanAppName,
      adminName: cleanAdminName,
      apkDownloadUrl: cleanApkUrl,
      isPublic: true,
      updatedBy: currentUser.uid,
      updatedAt: serverTimestamp(),
    });
    const next: AppBrandingConfig = {
      appName: cleanAppName,
      adminName: cleanAdminName,
      apkDownloadUrl: cleanApkUrl,
    };
    saveCachedAppBranding(next);
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function publishAdminConfig(params: {
  adminEmail: string;
  allowBootstrapAdmin: boolean;
}): Promise<AdminAccessConfig> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Must be signed in as admin to update admin email.');
  }
  const cleanEmail = params.adminEmail.trim().toLowerCase().slice(0, 120);
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail) || cleanEmail.length < 5) {
    throw new Error('Please enter a valid Google email address.');
  }
  const path = 'adminConfig/primary';
  try {
    await setDoc(doc(db, 'adminConfig', 'primary'), {
      configId: 'primary',
      adminEmail: cleanEmail,
      allowBootstrapAdmin: Boolean(params.allowBootstrapAdmin),
      updatedBy: currentUser.uid,
      updatedAt: serverTimestamp(),
    });
    return {
      adminEmail: cleanEmail,
      allowBootstrapAdmin: Boolean(params.allowBootstrapAdmin),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface RoomCredential {
  contestId: string;
  roomId: string;
  roomPass: string;
}

export async function fetchContestRoomDetails(
  contestId: string
): Promise<RoomCredential | null> {
  const path = `contestRooms/${contestId}`;
  try {
    const snap = await getDoc(doc(db, 'contestRooms', contestId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      contestId: data.contestId,
      roomId: data.roomId || '',
      roomPass: data.roomPass || '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeContestRoomDetails(
  contestId: string,
  onRoom: (room: RoomCredential | null) => void
): Unsubscribe {
  const path = `contestRooms/${contestId}`;
  return onSnapshot(
    doc(db, 'contestRooms', contestId),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      const data = snap.data();
      onRoom({
        contestId: data.contestId,
        roomId: data.roomId || '',
        roomPass: data.roomPass || '',
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export async function fetchAllContestRooms(): Promise<Record<string, RoomCredential>> {
  const path = 'contestRooms';
  try {
    const snap = await getDocs(query(collection(db, 'contestRooms'), limit(500)));
    const map: Record<string, RoomCredential> = {};
    for (const d of snap.docs) {
      const data = d.data();
      map[d.id] = {
        contestId: data.contestId,
        roomId: data.roomId || '',
        roomPass: data.roomPass || '',
      };
    }
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishContestRoomDetails(params: {
  contestId: string;
  displayContestId?: string;
  contestTitle?: string;
  roomId: string;
  roomPass: string;
}): Promise<{ notifiedCount: number }> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Must be signed in as admin to publish Room Details.');
  }
  const cleanRoomId = params.roomId.trim().slice(0, 40);
  const cleanRoomPass = params.roomPass.trim().slice(0, 40);
  const path = `contestRooms/${params.contestId}`;
  try {
    await setDoc(doc(db, 'contestRooms', params.contestId), {
      contestId: params.contestId,
      roomId: cleanRoomId,
      roomPass: cleanRoomPass,
      updatedBy: currentUser.uid,
      updatedAt: serverTimestamp(),
    });

    // Notify all players who joined this contest
    const slotsSnap = await getDocs(
      query(
        collection(db, 'contestSlots'),
        where('isPublic', '==', true),
        where('contestId', '==', params.contestId),
        limit(100)
      )
    );
    const recipientUids = Array.from(
      new Set(
        slotsSnap.docs
          .map((d) => d.data()?.userId)
          .filter((uid): uid is string => typeof uid === 'string' && uid.length > 0)
      )
    );

    if (recipientUids.length === 0) {
      return { notifiedCount: 0 };
    }

    const shownId = params.displayContestId || params.contestId;
    const notifId = `room_${params.contestId}_${Date.now()}`;
    const title = `Room ID & Password Live (#${shownId})`.slice(0, 120);
    const label = params.contestTitle?.trim() || `Contest #${shownId}`;
    const body = `${label} — Room ID: ${cleanRoomId} | Password: ${cleanRoomPass}`.slice(0, 300);

    const results = await Promise.allSettled(
      recipientUids.map((recipientUid) =>
        setDoc(doc(db, 'users', recipientUid, 'notifications', notifId), {
          userId: recipientUid,
          createdBy: currentUser.uid,
          contestId: params.contestId,
          title,
          body,
          roomId: cleanRoomId,
          roomPass: cleanRoomPass,
          unread: true,
          createdAt: serverTimestamp(),
        })
      )
    );

    const notifiedCount = results.filter((r) => r.status === 'fulfilled').length;
    return { notifiedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserNotifications(
  uid: string,
  onNotifications: (items: AppNotification[]) => void
): Unsubscribe {
  const path = `users/${uid}/notifications`;
  const q = query(
    collection(db, 'users', uid, 'notifications'),
    where('userId', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const sorted = snap.docs
        .map((d) => {
          const data = d.data();
          const tsDate = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
          const tsMs = tsDate.getTime();
          return {
            tsMs,
            item: {
              id: d.id,
              title: data.title || 'Room Details Released',
              body: data.body || '',
              timeLabel: tsDate.toLocaleString('en-IN', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              }),
              unread: Boolean(data.unread),
              contestId: data.contestId || '',
              roomId: data.roomId || '',
              roomPass: data.roomPass || '',
              isPersistent: true,
            } satisfies AppNotification,
          };
        })
        .sort((a, b) => b.tsMs - a.tsMs)
        .map((entry) => entry.item);

      onNotifications(sorted);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
      unread: false,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(
  uid: string,
  notificationIds: string[]
): Promise<void> {
  if (notificationIds.length === 0) return;
  const path = `users/${uid}/notifications`;
  try {
    const batch = writeBatch(db);
    for (const id of notificationIds) {
      batch.update(doc(db, 'users', uid, 'notifications', id), { unread: false });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface ContestScheduleOverride {
  contestId: string;
  scheduleLabel: string;
  scheduledAtIso: string;
  cycleRound?: number;
}

export function formatScheduleLabelFromIso(isoLocal: string): string {
  if (!isoLocal) return '';
  const dt = new Date(isoLocal);
  if (Number.isNaN(dt.getTime())) return isoLocal;
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  let hours = dt.getHours();
  const minutes = String(dt.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const hh = String(hours).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} at ${hh}:${minutes} ${ampm}`;
}

export function parseScheduleToDatetimeLocal(
  scheduleLabel: string,
  scheduledAtIso?: string
): string {
  if (scheduledAtIso && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(scheduledAtIso)) {
    return scheduledAtIso.slice(0, 16);
  }
  const match = scheduleLabel.match(
    /^(\d{2})\/(\d{2})\/(\d{4})\s+at\s+(\d{1,2}):(\d{2})\s+(AM|PM)$/i
  );
  if (match) {
    const [, dd, mm, yyyy, hhStr, minStr, ampm] = match;
    let h = Number(hhStr);
    if (ampm.toUpperCase() === 'PM' && h < 12) h += 12;
    if (ampm.toUpperCase() === 'AM' && h === 12) h = 0;
    return `${yyyy}-${mm}-${dd}T${String(h).padStart(2, '0')}:${minStr}`;
  }
  return '';
}

export function subscribeAllContestSchedules(
  onSchedules: (map: Record<string, ContestScheduleOverride>) => void
): Unsubscribe {
  const path = 'contestSchedules';
  const q = query(
    collection(db, 'contestSchedules'),
    where('isPublic', '==', true),
    limit(250)
  );
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, ContestScheduleOverride> = {};
      for (const d of snap.docs) {
        const data = d.data();
        const cid = typeof data.contestId === 'string' ? data.contestId : d.id;
        map[cid] = {
          contestId: cid,
          scheduleLabel: data.scheduleLabel || '',
          scheduledAtIso: data.scheduledAtIso || '',
          cycleRound:
            typeof data.cycleRound === 'number' && Number.isFinite(data.cycleRound)
              ? Math.max(0, Math.round(data.cycleRound))
              : 0,
        };
      }
      onSchedules(map);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function publishContestSchedule(params: {
  contestId: string;
  scheduleLabel: string;
  scheduledAtIso: string;
  cycleRound?: number;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Must be signed in as admin to update match date and time.');
  }
  const cleanLabel = params.scheduleLabel.trim().slice(0, 60);
  const cleanIso = params.scheduledAtIso.trim().slice(0, 40);
  if (!cleanLabel) {
    throw new Error('Please provide a valid date and time.');
  }
  const path = `contestSchedules/${params.contestId}`;
  try {
    const payload: Record<string, unknown> = {
      contestId: params.contestId,
      scheduleLabel: cleanLabel,
      scheduledAtIso: cleanIso,
      isPublic: true,
      updatedBy: currentUser.uid,
      updatedAt: serverTimestamp(),
    };
    if (typeof params.cycleRound === 'number' && Number.isFinite(params.cycleRound)) {
      payload.cycleRound = Math.min(100000, Math.max(0, Math.round(params.cycleRound)));
    }
    await setDoc(doc(db, 'contestSchedules', params.contestId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface ContestPricingOverride {
  contestId: string;
  prizePool: number;
  perKill: number;
  entryFee: number;
}

export function subscribeAllContestPricing(
  onPricing: (map: Record<string, ContestPricingOverride>) => void
): Unsubscribe {
  const path = 'contestPricing';
  const q = query(
    collection(db, 'contestPricing'),
    where('isPublic', '==', true),
    limit(250)
  );
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, ContestPricingOverride> = {};
      for (const d of snap.docs) {
        const data = d.data();
        const cid = typeof data.contestId === 'string' ? data.contestId : d.id;
        map[cid] = {
          contestId: cid,
          prizePool: Number(data.prizePool ?? 0),
          perKill: Number(data.perKill ?? 0),
          entryFee: Number(data.entryFee ?? 0),
        };
      }
      onPricing(map);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function publishContestPricing(params: {
  contestId: string;
  prizePool: number;
  perKill: number;
  entryFee: number;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Must be signed in as admin to update contest coins.');
  }
  const cleanPrizePool = Math.min(10000000, Math.max(0, Math.round(Number(params.prizePool) || 0)));
  const cleanPerKill = Math.min(1000000, Math.max(0, Math.round(Number(params.perKill) || 0)));
  const cleanEntryFee = Math.min(100000, Math.max(0, Math.round(Number(params.entryFee) || 0)));
  const path = `contestPricing/${params.contestId}`;
  try {
    await setDoc(doc(db, 'contestPricing', params.contestId), {
      contestId: params.contestId,
      prizePool: cleanPrizePool,
      perKill: cleanPerKill,
      entryFee: cleanEntryFee,
      isPublic: true,
      updatedBy: currentUser.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface ArenaControlsState {
  modes: Record<string, boolean>;
  matches: Record<string, boolean>;
}

export const EMPTY_ARENA_CONTROLS: ArenaControlsState = {
  modes: {},
  matches: {},
};

export function subscribeArenaControls(
  onControls: (controls: ArenaControlsState) => void
): Unsubscribe {
  const path = 'arenaControls';
  const q = query(
    collection(db, 'arenaControls'),
    where('isPublic', '==', true),
    limit(250)
  );
  return onSnapshot(
    q,
    (snap) => {
      const modes: Record<string, boolean> = {};
      const matches: Record<string, boolean> = {};
      for (const d of snap.docs) {
        const data = d.data();
        const targetType = data.targetType === 'mode' ? 'mode' : data.targetType === 'match' ? 'match' : null;
        const targetId = typeof data.targetId === 'string' ? data.targetId : '';
        const enabled = Boolean(data.enabled ?? true);
        if (!targetType || !targetId) continue;
        if (targetType === 'mode') {
          modes[targetId] = enabled;
        } else {
          matches[targetId] = enabled;
        }
      }
      onControls({ modes, matches });
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function publishArenaControl(params: {
  targetType: 'mode' | 'match';
  targetId: string;
  enabled: boolean;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Must be signed in as admin to toggle match or mode status.');
  }
  const cleanId = params.targetId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanId) {
    throw new Error('Invalid mode or match ID.');
  }
  const targetKey = `${params.targetType}_${cleanId}`;
  const path = `arenaControls/${targetKey}`;
  try {
    await setDoc(doc(db, 'arenaControls', targetKey), {
      targetKey,
      targetType: params.targetType,
      targetId: cleanId,
      enabled: Boolean(params.enabled),
      isPublic: true,
      updatedBy: currentUser.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}


export async function fetchContestSlotsWithUsers(
  contestId: string
): Promise<ContestJoinedSlotWithUid[]> {
  const path = 'contestSlots';
  try {
    const q = query(
      collection(db, 'contestSlots'),
      where('isPublic', '==', true),
      where('contestId', '==', contestId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          userId: typeof data.userId === 'string' ? data.userId : '',
          teamNumber: Number(data.teamNumber || 1),
          positionSlot: (data.positionSlot || 'A') as 'A' | 'B' | 'C' | 'D',
          inGameName: typeof data.inGameName === 'string' ? data.inGameName : 'Player',
        };
      })
      .sort((a, b) =>
        a.teamNumber !== b.teamNumber
          ? a.teamNumber - b.teamNumber
          : a.positionSlot.localeCompare(b.positionSlot)
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeContestSlotsWithUsers(
  contestId: string,
  onSlots: (slots: ContestJoinedSlotWithUid[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const path = 'contestSlots';
  const q = query(
    collection(db, 'contestSlots'),
    where('isPublic', '==', true),
    where('contestId', '==', contestId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: ContestJoinedSlotWithUid[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            userId: typeof data.userId === 'string' ? data.userId : '',
            teamNumber: Number(data.teamNumber || 1),
            positionSlot: (data.positionSlot || 'A') as 'A' | 'B' | 'C' | 'D',
            inGameName: typeof data.inGameName === 'string' ? data.inGameName : 'Player',
          };
        })
        .sort((a, b) =>
          a.teamNumber !== b.teamNumber
            ? a.teamNumber - b.teamNumber
            : a.positionSlot.localeCompare(b.positionSlot)
        );
      onSlots(rows);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function fetchUserProfileByUid(uid: string): Promise<UserProfile | null> {
  const cleanUid = uid.trim();
  if (!cleanUid) return null;
  const path = `users/${cleanUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', cleanUid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: data.uid || snap.id,
      username: data.username || 'player',
      inGameName: data.inGameName || data.username || 'Player',
      gameUid: data.gameUid || '',
      email: data.email || '',
      phoneNumber: data.phoneNumber || '',
      referralCode: data.referralCode || '',
      depositBalance: Number(data.depositBalance || 0),
      winBalance: Number(data.winBalance || 0),
      matchesPlayed: Number(data.matchesPlayed || 0),
      totalKills: Number(data.totalKills || 0),
      totalEarning: Number(data.totalEarning || 0),
      importantNoticeEnabled: Boolean(data.importantNoticeEnabled ?? true),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeAllContestResults(
  onResults: (map: Record<string, ContestResultSummary>) => void
): Unsubscribe {
  const path = 'contestResults';
  const q = query(
    collection(db, 'contestResults'),
    where('isPublic', '==', true),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const next: Record<string, ContestResultSummary> = {};
      for (const d of snap.docs) {
        const data = d.data();
        const cid = typeof data.contestId === 'string' ? data.contestId : d.id;
        if (!cid) continue;
        next[cid] = {
          contestId: cid,
          displayContestId:
            typeof data.displayContestId === 'string' ? data.displayContestId : cid,
          contestTitle: typeof data.contestTitle === 'string' ? data.contestTitle : '',
          scheduleLabel: typeof data.scheduleLabel === 'string' ? data.scheduleLabel : '',
          winnerSummary: typeof data.winnerSummary === 'string' ? data.winnerSummary : '',
          notes: typeof data.notes === 'string' ? data.notes : '',
          updatedAtLabel: data.updatedAt?.toDate
            ? data.updatedAt.toDate().toLocaleString('en-IN', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })
            : '',
        };
      }
      onResults(next);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeContestResultWinners(
  contestId: string,
  onWinners: (rows: ContestResultWinnerRow[]) => void
): Unsubscribe {
  const path = `contestResults/${contestId}/winners`;
  const q = query(
    collection(db, 'contestResults', contestId, 'winners'),
    where('isPublic', '==', true),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: ContestResultWinnerRow[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            rowId: typeof data.rowId === 'string' ? data.rowId : d.id,
            contestId: typeof data.contestId === 'string' ? data.contestId : contestId,
            rank: Number(data.rank || 1),
            teamLabel: typeof data.teamLabel === 'string' ? data.teamLabel : 'Solo',
            inGameName: typeof data.inGameName === 'string' ? data.inGameName : 'Player',
            kills: Number(data.kills || 0),
            prizeCoins: Number(data.prizeCoins || 0),
            credited: Boolean(data.credited),
          };
        })
        .sort((a, b) => a.rank - b.rank || b.prizeCoins - a.prizeCoins);
      onWinners(rows);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function publishContestResult(params: {
  contestId: string;
  displayContestId: string;
  contestTitle: string;
  scheduleLabel: string;
  notes?: string;
  winners: Array<{
    rowId?: string;
    userId?: string;
    rank: number;
    teamLabel: string;
    inGameName: string;
    kills: number;
    prizeCoins: number;
    creditNow: boolean;
    alreadyCredited?: boolean;
  }>;
}): Promise<{ creditedPlayers: number; totalCoinsCredited: number }> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Must be signed in as admin to publish match results.');
  }
  const cleanContestId = params.contestId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  const cleanDisplayId =
    params.displayContestId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || cleanContestId;
  if (!cleanContestId) {
    throw new Error('Invalid contest ID.');
  }
  const validRows = params.winners
    .map((w, idx) => ({
      ...w,
      rowId:
        (w.rowId || `rank_${Math.max(1, Math.round(w.rank || idx + 1))}_${idx + 1}`)
          .replace(/[^a-zA-Z0-9_-]/g, '')
          .slice(0, 64) || `row_${idx + 1}`,
      rank: Math.min(100, Math.max(1, Math.round(Number(w.rank) || idx + 1))),
      teamLabel: (w.teamLabel.trim() || `Rank #${idx + 1}`).slice(0, 32),
      inGameName: w.inGameName.trim().slice(0, 40),
      kills: Math.min(500, Math.max(0, Math.round(Number(w.kills) || 0))),
      prizeCoins: Math.min(1000000, Math.max(0, Math.round(Number(w.prizeCoins) || 0))),
    }))
    .filter((w) => w.inGameName.length > 0)
    .slice(0, 50);

  if (validRows.length === 0) {
    throw new Error('Add at least 1 winner / player row with an In-Game Name.');
  }

  const sortedForSummary = [...validRows].sort(
    (a, b) => a.rank - b.rank || b.prizeCoins - a.prizeCoins
  );
  const top = sortedForSummary[0];
  const winnerSummary =
    sortedForSummary.length === 1
      ? `Winner: #${top.rank} ${top.inGameName} (${top.kills} Kills · ${top.prizeCoins} Coins)`
      : `Winner: #1 ${top.inGameName} (${top.kills} Kills · ${top.prizeCoins} Coins) + ${sortedForSummary.length - 1} more`;

  const path = `contestResults/${cleanContestId}`;
  try {
    // 1) Credit player wallets + kills + leaderboard + notifications first for rows marked creditNow
    const creditStatusByRowId: Record<string, boolean> = {};
    let creditedPlayers = 0;
    let totalCoinsCredited = 0;

    for (let i = 0; i < validRows.length; i++) {
      const row = validRows[i];
      if (row.alreadyCredited) {
        creditStatusByRowId[row.rowId] = true;
        continue;
      }
      if (!row.creditNow || !row.userId || (row.prizeCoins <= 0 && row.kills <= 0)) {
        creditStatusByRowId[row.rowId] = false;
        continue;
      }

      const targetUid = row.userId;
      const txId = `tx_res_${cleanDisplayId}_${Date.now()}_${i}`;
      const txNum = `RS${Math.floor(100000 + Math.random() * 899999)}`;
      const notifId = `res_${cleanDisplayId}_${Date.now()}_${i}`;

      await runTransaction(db, async (tx) => {
        const userRef = doc(db, 'users', targetUid);
        const lbRef = doc(db, 'leaderboard', targetUid);
        const [userSnap, lbSnap] = await Promise.all([tx.get(userRef), tx.get(lbRef)]);
        if (!userSnap.exists()) {
          throw new Error(`Player profile for ${row.inGameName} not found.`);
        }
        const uData = userSnap.data();
        const curDeposit = Number(uData.depositBalance || 0);
        const curWin = Number(uData.winBalance || 0);
        const curKills = Number(uData.totalKills || 0);
        const curEarning = Number(uData.totalEarning || 0);

        const nextWin = Math.min(1000000, curWin + row.prizeCoins);
        const nextKills = Math.min(1000000, curKills + row.kills);
        const nextEarning = Math.min(10000000, curEarning + row.prizeCoins);
        const nextTotal = curDeposit + nextWin;

        tx.update(userRef, {
          winBalance: nextWin,
          totalKills: nextKills,
          totalEarning: nextEarning,
          updatedAt: serverTimestamp(),
        });

        if (row.prizeCoins > 0) {
          tx.set(doc(db, 'users', targetUid, 'transactions', txId), {
            userId: targetUid,
            type: 'credit',
            walletSource: 'winWallet',
            txNumber: txNum,
            amount: row.prizeCoins,
            newBalance: nextTotal,
            description: `Match #${cleanDisplayId} Result: Rank #${row.rank}, ${row.kills} Kill(s)`.slice(
              0,
              240
            ),
            contestId: cleanContestId,
            createdAt: serverTimestamp(),
          });

          if (lbSnap.exists()) {
            const lbData = lbSnap.data();
            tx.update(lbRef, {
              weeklyPrize: Math.min(10000000, Number(lbData.weeklyPrize || 0) + row.prizeCoins),
              monthlyPrize: Math.min(10000000, Number(lbData.monthlyPrize || 0) + row.prizeCoins),
              fulltimePrize: Math.min(10000000, Number(lbData.fulltimePrize || 0) + row.prizeCoins),
              updatedAt: serverTimestamp(),
            });
          }
        }

        tx.set(doc(db, 'users', targetUid, 'notifications', notifId), {
          userId: targetUid,
          createdBy: currentUser.uid,
          contestId: cleanContestId,
          title: `Match #${cleanDisplayId} Result Published!`.slice(0, 120),
          body:
            row.prizeCoins > 0
              ? `Rank #${row.rank} (${row.kills} Kills) — +${row.prizeCoins} Win Coins credited to your Wallet!`
              : `Rank #${row.rank} (${row.kills} Kills) recorded in official match results.`,
          roomId: '',
          roomPass: '',
          unread: true,
          createdAt: serverTimestamp(),
        });
      });

      creditStatusByRowId[row.rowId] = true;
      creditedPlayers++;
      totalCoinsCredited += row.prizeCoins;
    }

    // 2) Atomically publish contestResults summary + winners scoreboard rows
    const existingWinnersSnap = await getDocs(
      query(
        collection(db, 'contestResults', cleanContestId, 'winners'),
        where('isPublic', '==', true),
        limit(100)
      )
    );
    const keepIds = new Set(validRows.map((r) => r.rowId));

    const batch = writeBatch(db);
    batch.set(doc(db, 'contestResults', cleanContestId), {
      contestId: cleanContestId,
      displayContestId: cleanDisplayId,
      contestTitle: (params.contestTitle.trim() || `Match #${cleanDisplayId}`).slice(0, 160),
      scheduleLabel: (params.scheduleLabel.trim() || 'Completed').slice(0, 60),
      winnerSummary: winnerSummary.slice(0, 240),
      notes: (params.notes?.trim() || '').slice(0, 300),
      isPublic: true,
      updatedBy: currentUser.uid,
      updatedAt: serverTimestamp(),
    });

    for (const oldDoc of existingWinnersSnap.docs) {
      if (!keepIds.has(oldDoc.id)) {
        batch.delete(oldDoc.ref);
      }
    }

    for (const row of validRows) {
      batch.set(doc(db, 'contestResults', cleanContestId, 'winners', row.rowId), {
        contestId: cleanContestId,
        rowId: row.rowId,
        rank: row.rank,
        teamLabel: row.teamLabel,
        inGameName: row.inGameName,
        kills: row.kills,
        prizeCoins: row.prizeCoins,
        credited: Boolean(creditStatusByRowId[row.rowId]),
        isPublic: true,
        updatedBy: currentUser.uid,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { creditedPlayers, totalCoinsCredited };
  } catch (error) {
    if (error instanceof Error && error.message.includes('not found')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitFeedbackTicket(params: {
  uid: string;
  category: 'feedback' | 'support';
  subject: string;
  message: string;
  rating: number;
}): Promise<void> {
  const id = `fb_${params.uid.slice(0, 6)}_${Date.now()}`;
  const path = `feedback/${id}`;
  try {
    await setDoc(doc(db, 'feedback', id), {
      userId: params.uid,
      category: params.category,
      subject: params.subject.trim().slice(0, 100),
      message: params.message.trim().slice(0, 1000),
      rating: Math.min(5, Math.max(1, Math.round(params.rating))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
