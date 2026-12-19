import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  enableNetwork,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  if (typeof window === 'undefined') {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
  try {
    return initializeFirestore(
      app,
      {
        // Avoid WebChannel streaming timeouts inside sandboxed iframes, proxies, or restricted ISPs.
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: {
          timeoutSeconds: 20,
        },
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

let connectionTested = false;
let inFlightConnectionTest: Promise<boolean> | null = null;

function isTransientNetworkError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('offline') ||
    lower.includes('network') ||
    lower.includes('unavailable') ||
    lower.includes("didn't respond") ||
    lower.includes('timeout') ||
    lower.includes('failed to fetch')
  );
}

export async function ensureFirestoreNetwork(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await enableNetwork(db);
  } catch {
    // Ignore if already enabled or blocked by browser environment
  }
}

export async function testConnection(force = false): Promise<boolean> {
  if (connectionTested && !force) return true;
  if (inFlightConnectionTest) return inFlightConnectionTest;

  const runAttempt = async (): Promise<boolean> => {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      connectionTested = true;
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      const lower = msg.toLowerCase();
      // Permission-denied or not-found means the Firestore server responded cleanly.
      if (
        lower.includes('permission') ||
        lower.includes('insufficient') ||
        lower.includes('not-found') ||
        lower.includes('not found')
      ) {
        connectionTested = true;
        return true;
      }
      throw error;
    }
  };

  inFlightConnectionTest = (async () => {
    if (force) {
      await ensureFirestoreNetwork();
    }
    try {
      return await runAttempt();
    } catch (firstError) {
      const firstMsg = firstError instanceof Error ? firstError.message : String(firstError);
      if (isTransientNetworkError(firstMsg) && typeof window !== 'undefined') {
        await ensureFirestoreNetwork();
        await new Promise((resolve) => window.setTimeout(resolve, 1200));
        try {
          return await runAttempt();
        } catch (retryError) {
          const retryMsg = retryError instanceof Error ? retryError.message : String(retryError);
          connectionTested = false;
          if (isTransientNetworkError(retryMsg) && navigator.onLine !== false) {
            console.error('Please check your Firebase configuration or network connection.');
          }
          return false;
        }
      }
      connectionTested = false;
      if (isTransientNetworkError(firstMsg)) {
        console.error('Please check your Firebase configuration or network connection.');
      }
      return false;
    } finally {
      inFlightConnectionTest = null;
    }
  })();

  return inFlightConnectionTest;
}
