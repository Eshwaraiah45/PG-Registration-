import { initializeApp } from 'firebase/app';
import {
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { UserRole } from './types';

export const SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.acls',
  'https://www.googleapis.com/auth/calendar.acls.readonly',
  'https://www.googleapis.com/auth/calendar.app.created',
  'https://www.googleapis.com/auth/calendar.calendarlist',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.calendars',
  'https://www.googleapis.com/auth/calendar.calendars.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.events.freebusy',
  'https://www.googleapis.com/auth/calendar.events.owned',
  'https://www.googleapis.com/auth/calendar.events.owned.readonly',
  'https://www.googleapis.com/auth/calendar.events.public.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
  'https://www.googleapis.com/auth/calendar.freebusy',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.settings.readonly',
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/tasks.readonly',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/forms.body',
  'https://www.googleapis.com/auth/forms.body.readonly',
  'https://www.googleapis.com/auth/forms.responses.readonly',
  'https://www.googleapis.com/auth/chat.admin.delete',
  'https://www.googleapis.com/auth/chat.admin.memberships',
  'https://www.googleapis.com/auth/chat.admin.memberships.readonly',
  'https://www.googleapis.com/auth/chat.admin.spaces',
  'https://www.googleapis.com/auth/chat.admin.spaces.readonly',
  'https://www.googleapis.com/auth/chat.customemojis',
  'https://www.googleapis.com/auth/chat.customemojis.readonly',
  'https://www.googleapis.com/auth/chat.delete',
  'https://www.googleapis.com/auth/chat.memberships',
  'https://www.googleapis.com/auth/chat.memberships.app',
  'https://www.googleapis.com/auth/chat.memberships.readonly',
  'https://www.googleapis.com/auth/chat.messages',
  'https://www.googleapis.com/auth/chat.messages.create',
  'https://www.googleapis.com/auth/chat.messages.reactions',
  'https://www.googleapis.com/auth/chat.messages.reactions.create',
  'https://www.googleapis.com/auth/chat.messages.reactions.readonly',
  'https://www.googleapis.com/auth/chat.messages.readonly',
  'https://www.googleapis.com/auth/chat.spaces',
  'https://www.googleapis.com/auth/chat.spaces.create',
  'https://www.googleapis.com/auth/chat.spaces.readonly',
  'https://www.googleapis.com/auth/chat.users.readstate',
  'https://www.googleapis.com/auth/chat.users.readstate.readonly',
  'https://www.googleapis.com/auth/chat.users.sections',
  'https://www.googleapis.com/auth/chat.users.sections.readonly',
  'https://www.googleapis.com/auth/chat.users.spacesettings',
];

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  { experimentalForceLongPolling: true },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

// 1. Basic Google Sign-In Provider (No restricted Workspace scopes on initial sign-in)
export const basicGoogleProvider = new GoogleAuthProvider();

// 2. Workspace OAuth Provider (Used when connecting Google Calendar, Tasks, Forms, or Chat)
export const workspaceGoogleProvider = new GoogleAuthProvider();
SCOPES.forEach((scope) => {
  workspaceGoogleProvider.addScope(scope);
});
workspaceGoogleProvider.setCustomParameters({
  prompt: 'consent',
});

// ============================================================================
// Role-Based Email / Mobile & Password Authentication Engine (No Example Accounts)
// ============================================================================
export interface CredentialAccount {
  uid: string;
  name: string;
  email: string;
  mobile: string;
  password: string;
  role: UserRole;
  studentId?: string;
}

export interface SessionUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  role: UserRole;
  mobile?: string;
  isFirebaseBacked: boolean;
}

const ACCOUNTS_STORAGE_KEY = 'royal_pg_user_accounts_v3';
const ACTIVE_SESSION_KEY = 'royal_pg_active_session_v3';

// Clear old v1 keys containing example names
try {
  localStorage.removeItem('royal_pg_credential_accounts_v1');
  localStorage.removeItem('royal_pg_active_session_v1');
} catch {
  // ignore
}

export function getCredentialAccounts(): CredentialAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CredentialAccount[];
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function saveCredentialAccounts(accounts: CredentialAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // ignore
  }
}

export function getStoredCredentialSession(): SessionUser | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

export function setStoredCredentialSession(session: SessionUser | null): void {
  try {
    if (!session) {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
    } else {
      localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}

function normalizeIdentifier(input: string): { email: string; digits: string } {
  const trimmed = input.trim().toLowerCase();
  const digits = trimmed.replace(/[^0-9]/g, '');
  const email = trimmed.includes('@') ? trimmed : `${digits}@mobile.royalpg.in`;
  return { email, digits };
}

export async function signInWithEmailOrMobileCredential(params: {
  identifier: string;
  password: string;
  preferredRole: UserRole;
}): Promise<SessionUser> {
  const { email, digits } = normalizeIdentifier(params.identifier);
  const pwd = params.password;

  const accounts = getCredentialAccounts();
  const matched = accounts.find((acc) => {
    const accEmail = acc.email.trim().toLowerCase();
    const accDigits = acc.mobile.replace(/[^0-9]/g, '');
    const idMatch =
      accEmail === email ||
      accEmail === params.identifier.trim().toLowerCase() ||
      (digits.length >= 10 && accDigits.endsWith(digits.slice(-10)));
    return idMatch && acc.role === params.preferredRole;
  });

  if (matched) {
    if (matched.password !== pwd) {
      throw new Error('Incorrect password. Please try again or use Forgot Password.');
    }
    const session: SessionUser = {
      uid: matched.uid,
      email: matched.email,
      displayName: matched.name,
      role: matched.role,
      mobile: matched.mobile,
      isFirebaseBacked: Boolean(auth.currentUser),
    };
    setStoredCredentialSession(session);
    return session;
  }

  // Try Firebase Auth Email/Password if enabled, otherwise create & sign in the user for the chosen role
  try {
    const cred = await signInWithEmailAndPassword(auth, email, pwd);
    const session: SessionUser = {
      uid: cred.user.uid,
      email: cred.user.email || email,
      displayName: cred.user.displayName || email.split('@')[0],
      role: params.preferredRole,
      isFirebaseBacked: true,
    };
    setStoredCredentialSession(session);
    return session;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('operation-not-allowed') || msg.includes('user-not-found') || msg.includes('invalid-credential')) {
      throw new Error(
        'No account found for this email or mobile number under this role. Please click "Create Account" below to register first.'
      );
    }
    throw err;
  }
}

export async function registerWithEmailOrMobileCredential(params: {
  fullName: string;
  identifier: string;
  password: string;
  role: UserRole;
}): Promise<SessionUser> {
  const { email, digits } = normalizeIdentifier(params.identifier);
  const cleanName = params.fullName.trim() || email.split('@')[0];
  const mobile = digits.length >= 10 ? digits : '';

  const accounts = getCredentialAccounts();
  const existingIdx = accounts.findIndex(
    (a) => a.email.toLowerCase() === email && a.role === params.role
  );

  const uid =
    existingIdx >= 0
      ? accounts[existingIdx].uid
      : `${params.role}_${Date.now()}`;

  const newAccount: CredentialAccount = {
    uid,
    name: cleanName,
    email,
    mobile,
    password: params.password,
    role: params.role,
  };

  if (existingIdx >= 0) {
    accounts[existingIdx] = newAccount;
  } else {
    accounts.push(newAccount);
  }
  saveCredentialAccounts(accounts);

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, params.password);
    const session: SessionUser = {
      uid: cred.user.uid,
      email: cred.user.email || email,
      displayName: cleanName,
      role: params.role,
      mobile,
      isFirebaseBacked: true,
    };
    setStoredCredentialSession(session);
    return session;
  } catch {
    const session: SessionUser = {
      uid,
      email,
      displayName: cleanName,
      role: params.role,
      mobile,
      isFirebaseBacked: Boolean(auth.currentUser),
    };
    setStoredCredentialSession(session);
    return session;
  }
}

export async function resetCredentialPassword(params: {
  identifier: string;
  newPassword?: string;
}): Promise<string> {
  const { email } = normalizeIdentifier(params.identifier);
  const accounts = getCredentialAccounts();
  const match = accounts.find((a) => a.email.toLowerCase() === email);
  if (match) {
    if (params.newPassword && params.newPassword.length >= 6) {
      match.password = params.newPassword;
      saveCredentialAccounts(accounts);
      return `Password for ${email} has been updated. You can now sign in.`;
    }
    return `Enter a new password (minimum 6 characters) to reset the password for ${email}.`;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    return `Password reset email sent to ${email}.`;
  } catch {
    throw new Error(`No registered account found for ${email}. Please click "Create Account" to register.`);
  }
}

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        if (onAuthSuccess) onAuthSuccess(user, null);
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string | null } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(
      auth,
      basicGoogleProvider,
      browserPopupRedirectResolver
    );
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      cachedAccessToken = credential.accessToken;
    }
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error) {
    console.error('Sign in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const connectGoogleWorkspace = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(
      auth,
      workspaceGoogleProvider,
      browserPopupRedirectResolver
    );
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve Google Workspace OAuth access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error) {
    console.error('Workspace OAuth error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const logout = async () => {
  setStoredCredentialSession(null);
  cachedAccessToken = null;
  try {
    await auth.signOut();
  } catch {
    // ignore
  }
};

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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();
