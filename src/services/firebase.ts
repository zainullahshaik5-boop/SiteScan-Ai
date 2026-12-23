import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_CONSOLE_AUTH_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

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

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    // permission-denied on default-deny test doc confirms Firestore is reachable
  }
}

void testConnection();

export interface FirestoreUserProfile {
  uid: string;
  displayName: string;
  email: string;
  organization: string;
  role: 'coordinator' | 'admin';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export async function fetchUserProfile(uid: string): Promise<FirestoreUserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as FirestoreUserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncUserProfileToFirestore(
  user: User,
  extras?: { displayName?: string; organization?: string }
): Promise<FirestoreUserProfile | null> {
  // Hardened Firestore rules require email_verified == true for client writes
  if (!user.email || !user.emailVerified) return null;

  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  const safeDisplayName = (
    extras?.displayName?.trim() ||
    user.displayName?.trim() ||
    user.email.split('@')[0] ||
    'Coordinator'
  ).slice(0, 80);
  const safeOrg = (extras?.organization?.trim() || 'Partner Response Unit').slice(0, 120);
  const normalizedEmail = user.email.trim().toLowerCase().slice(0, 254);

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as FirestoreUserProfile;
      if (extras?.displayName || extras?.organization) {
        await updateDoc(docRef, {
          displayName: safeDisplayName,
          organization: extras.organization !== undefined ? safeOrg : existingData.organization,
          updatedAt: serverTimestamp(),
        });
        return {
          ...existingData,
          displayName: safeDisplayName,
          organization: extras.organization !== undefined ? safeOrg : existingData.organization,
        };
      }
      return existingData;
    }

    const newProfile: FirestoreUserProfile = {
      uid: user.uid,
      displayName: safeDisplayName,
      email: normalizedEmail,
      organization: safeOrg,
      role: 'coordinator',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(docRef, newProfile);
    return newProfile;
  } catch (error) {
    // Non-fatal during sign-in if rules or quota block write; log structured JSON per skill contract
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      return null;
    }
  }
}

export function mapFirebaseAuthError(err: unknown): {
  message: string;
  code: string;
  status: number;
} {
  const code =
    typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string'
      ? err.code
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return { message: 'Invalid email or password.', code, status: 401 };
    case 'auth/invalid-email':
      return { message: 'Please enter a valid email address.', code, status: 400 };
    case 'auth/email-already-in-use':
      return {
        message: 'An account with this email already exists. Switch to Sign In to continue.',
        code,
        status: 409,
      };
    case 'auth/weak-password':
      return { message: 'Password must be at least 6 characters long (8+ recommended).', code, status: 400 };
    case 'auth/operation-not-allowed':
      return {
        message:
          'Email/Password sign-in is not yet enabled in Firebase Console. Enable it under Authentication -> Sign-in method, or use Continue with Google.',
        code,
        status: 403,
      };
    case 'auth/popup-closed-by-user':
      return { message: 'Google sign-in popup was closed before completing.', code, status: 400 };
    case 'auth/popup-blocked':
      return { message: 'Your browser blocked the sign-in popup. Please allow popups for this site.', code, status: 400 };
    case 'auth/too-many-requests':
      return {
        message: 'Too many failed attempts. Wait a moment or reset your password.',
        code,
        status: 429,
      };
    case 'auth/network-request-failed':
      return { message: 'Network error contacting Firebase Authentication. Check your connection.', code, status: 503 };
    case 'auth/unauthorized-domain':
      return {
        message:
          'This domain is not yet allowlisted in Firebase Console -> Authentication -> Settings -> Authorized domains.',
        code,
        status: 403,
      };
    default:
      return {
        message: err instanceof Error ? err.message : 'Authentication failed. Please try again.',
        code,
        status: 400,
      };
  }
}
