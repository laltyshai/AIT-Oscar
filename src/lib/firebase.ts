import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  inMemoryPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInAnonymously,
  type User,
} from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";
import { DEMO } from "./demo";

const env = import.meta.env;

// In demo mode nothing talks to Firebase; placeholder values just keep the SDK from complaining.
export const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY || "demo-key",
  authDomain:
    env.VITE_FIREBASE_AUTH_DOMAIN || "demo-winter-awards.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "demo-winter-awards",
  appId: env.VITE_FIREBASE_APP_ID || "demo-app",
});

export const usingEmulators = env.VITE_USE_EMULATORS === "true";

if (!DEMO && !usingEmulators && env.VITE_RECAPTCHA_SITE_KEY) {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(env.VITE_RECAPTCHA_SITE_KEY),
    isTokenAutoRefreshEnabled: true,
  });
}

// Demo mode: memory-only auth, so it never restores a saved login or contacts Google.
export const auth = DEMO
  ? initializeAuth(app, { persistence: inMemoryPersistence })
  : getAuth(app);
export const db = getFirestore(app);

if (usingEmulators) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

/** Resolves with the current user once Firebase has restored the session from storage. */
export function currentUser(): Promise<User | null> {
  return new Promise((resolve) => {
    const off = onAuthStateChanged(auth, (u) => {
      off();
      resolve(u);
    });
  });
}

/** The voter's identity: an anonymous account remembered by this browser. */
export async function ensureVoter(): Promise<User> {
  if (DEMO) return { uid: "demo-voter", isAnonymous: true } as User;
  const u = await currentUser();
  if (u) return u;
  const cred = await signInAnonymously(auth);
  return cred.user;
}
