import { FirebaseApp, FirebaseOptions, initializeApp } from 'firebase/app';
import {
  Auth,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updatePassword,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  Firestore,
  getFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';

type AppletFirebaseConfig = FirebaseOptions & {
  firestoreDatabaseId?: string;
};

const configModules = import.meta.glob<{ default: AppletFirebaseConfig }>(
  '../firebase-applet-config.json',
  { eager: true }
);

const rawConfig = Object.values(configModules)[0]?.default ?? null;
const hasValidConfig = Boolean(
  rawConfig &&
    rawConfig.projectId &&
    rawConfig.apiKey &&
    rawConfig.projectId !== 'remixed-project-id'
);

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;

if (hasValidConfig && rawConfig) {
  appInstance = initializeApp(rawConfig);
  dbInstance = rawConfig.firestoreDatabaseId
    ? getFirestore(appInstance, rawConfig.firestoreDatabaseId)
    : getFirestore(appInstance);
  authInstance = getAuth(appInstance);
}

export const isFirebaseConfigured = hasValidConfig;
export const app = appInstance;
export const db = dbInstance;
export const auth = authInstance;

export const OWNER_ADMIN_EMAIL = 'shimulmahmud504@gmail.com';

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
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

export function logFirestoreWarning(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn('Firestore Notice: ', JSON.stringify(errInfo));
  return errInfo;
}

export async function testConnection(): Promise<boolean> {
  if (!db) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

export async function signInWithGooglePopup(): Promise<User> {
  if (!auth) {
    throw new Error('Firebase authentication is not connected yet.');
  }
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function registerWithEmailPassword(
  email: string,
  password: string,
  fullName: string
): Promise<{ user: User; verificationSent: boolean }> {
  if (!auth) {
    throw new Error('Firebase authentication is not connected yet.');
  }
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = fullName.trim().slice(0, 60);
  if (cleanName) {
    try {
      await updateProfile(cred.user, { displayName: cleanName });
    } catch {
      // non-fatal if profile update fails transiently
    }
  }
  let verificationSent = false;
  try {
    await sendEmailVerification(cred.user);
    verificationSent = true;
  } catch {
    verificationSent = false;
  }
  return { user: cred.user, verificationSent };
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  if (!auth) {
    throw new Error('Firebase authentication is not connected yet.');
  }
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function resetPasswordWithEmail(email: string): Promise<void> {
  if (!auth) {
    throw new Error('Firebase authentication is not connected yet.');
  }
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth?.currentUser) {
    throw new Error('No active signed-in session found.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function reloadCurrentUser(): Promise<User | null> {
  if (!auth?.currentUser) return null;
  await auth.currentUser.reload();
  return auth.currentUser;
}

export async function updateFirebaseUserPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('Please sign in again before changing your password.');
  }
  const hasPasswordProvider = Boolean(
    user.providerData?.some((p) => p.providerId === 'password')
  );
  if (!hasPasswordProvider) {
    throw new Error(
      'This account uses Google Sign-In. Manage your password in your Google Account or send a password reset email.'
    );
  }
  if (!user.email) {
    throw new Error('Account email is required to update password.');
  }
  if (!currentPassword.trim()) {
    throw new Error('Enter your current password to verify your identity.');
  }
  const cred = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, cred);
  await updatePassword(user, newPassword);
}

export function formatFirebaseAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const code = (err as { code?: string })?.code ?? '';

  if (code === 'auth/operation-not-allowed' || raw.includes('operation-not-allowed')) {
    return 'Email & Password sign-in must be enabled in Firebase Console (Authentication → Sign-in method → Email/Password), or continue with Google below.';
  }
  if (code === 'auth/email-already-in-use' || raw.includes('email-already-in-use')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (code === 'auth/invalid-email' || raw.includes('invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/weak-password' || raw.includes('weak-password')) {
    return 'Password is too weak. Use at least 6 characters with letters and numbers.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    raw.includes('invalid-credential')
  ) {
    return 'Incorrect email or password. Double-check your credentials or reset your password.';
  }
  if (code === 'auth/too-many-requests' || raw.includes('too-many-requests')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (code === 'auth/popup-closed-by-user' || raw.includes('popup-closed-by-user')) {
    return 'Google sign-in popup was closed before completing.';
  }
  if (code === 'auth/popup-blocked' || raw.includes('popup-blocked')) {
    return 'Browser blocked the Google sign-in popup. Please allow popups for this site.';
  }
  if (code === 'auth/network-request-failed' || raw.includes('network-request-failed')) {
    return 'Network connection error. Check your internet and try again.';
  }
  if (code === 'auth/unauthorized-domain' || raw.includes('unauthorized-domain')) {
    return 'This domain is not yet authorized for Google Sign-In in Firebase Console (Authentication → Settings → Authorized domains). You can still sign in with Email & Password or add this domain.';
  }
  return raw || 'Authentication request could not be completed.';
}

export async function signOutFirebase(): Promise<void> {
  if (!auth) return;
  await firebaseSignOut(auth);
}

export function getUserNormalizedEmail(user: User | null | undefined): string {
  if (!user) return '';
  const candidate =
    user.email ||
    user.providerData?.find((p) => Boolean(p?.email))?.email ||
    '';
  return candidate.trim().toLowerCase();
}

export function isOwnerEmailCandidate(user: User | null | undefined): boolean {
  return getUserNormalizedEmail(user) === OWNER_ADMIN_EMAIL;
}

export function isVerifiedOwnerEmail(user: User | null | undefined): boolean {
  if (!user) return false;
  if (!isOwnerEmailCandidate(user)) return false;
  const hasVerifiedGoogleProvider = Boolean(
    user.providerData?.some(
      (p) =>
        p.providerId === 'google.com' &&
        (!p.email || p.email.trim().toLowerCase() === OWNER_ADMIN_EMAIL)
    )
  );
  return Boolean(user.emailVerified || hasVerifiedGoogleProvider);
}

export function isCloudVerifiedUser(user: User | null | undefined): user is User {
  return Boolean(user && (user.emailVerified || isVerifiedOwnerEmail(user)));
}

export function isCloudSignedInUser(user: User | null | undefined): user is User {
  return Boolean(user && user.uid);
}

export function isFirestorePermissionError(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? '';
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    code === 'permission-denied' ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('permission-denied')
  );
}

