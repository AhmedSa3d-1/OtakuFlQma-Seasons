import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

let connectionTested = false;

export async function testConnection(force = false): Promise<boolean> {
  if (connectionTested && !force) return true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    connectionTested = true;
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    // If permission-denied is returned, the server actually responded cleanly.
    if (msg.includes('permission') || msg.includes('insufficient')) {
      connectionTested = true;
      return true;
    }
    connectionTested = false;
    if (msg.includes('offline') || msg.includes('network')) {
      console.error('Please check your Firebase configuration or network connection.');
    }
    return false;
  }
}
