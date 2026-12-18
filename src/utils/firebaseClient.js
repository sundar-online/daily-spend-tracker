// ═══════════════════════════════════════════════════════
// Firebase Configuration — SpendSmart Daily Tracker
// Reuses the same Firebase project as GoalForge (goalforage)
// ═══════════════════════════════════════════════════════
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
    initializeAuth,
    getAuth,
    indexedDBLocalPersistence,
    browserLocalPersistence,
    browserPopupRedirectResolver,
} from 'firebase/auth';
import {
    initializeFirestore,
    persistentLocalCache,
    persistentMultipleTabManager,
    persistentSingleTabManager,
    getFirestore,
} from 'firebase/firestore';

// ── Config reads strictly from .env.local (VITE_ prefix required by Vite) ──
const firebaseConfig = {
    apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId:             import.meta.env.VITE_FIREBASE_APP_ID,
};

const requiredEnvKeys = [
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_PROJECT_ID',
    'VITE_FIREBASE_STORAGE_BUCKET',
    'VITE_FIREBASE_MESSAGING_SENDER_ID',
    'VITE_FIREBASE_APP_ID',
];

const missingEnvKeys = requiredEnvKeys.filter(key => !import.meta.env[key]);
if (missingEnvKeys.length > 0 && import.meta.env.MODE !== 'test') {
    throw new Error(
        `[Firebase] Missing required environment variables: ${missingEnvKeys.join(', ')}. Check your .env.local configuration.`
    );
}

// Initialize Firebase App (guard against HMR double-init)
const app = missingEnvKeys.length === 0
    ? (getApps().length === 0 ? initializeApp(firebaseConfig) : getApp())
    : null;

// ── Auth: IndexedDB persistence so session survives page reloads ──
let authInstance = null;
if (app) {
    try {
        authInstance = initializeAuth(app, {
            persistence: [indexedDBLocalPersistence, browserLocalPersistence],
            popupRedirectResolver: browserPopupRedirectResolver,
        });
    } catch {
        // Already initialized (Vite HMR) — get existing instance
        authInstance = getAuth(app);
    }
}
export const auth = authInstance;

// ── Firestore: persistent cache ──
let dbInstance = null;
if (app) {
    try {
        const isMobile = typeof window !== 'undefined' && (
            !!window.Capacitor ||
            /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
        );
        dbInstance = initializeFirestore(app, {
            localCache: persistentLocalCache({
                tabManager: isMobile ? persistentSingleTabManager() : persistentMultipleTabManager(),
            }),
        });
    } catch {
        try {
            dbInstance = getFirestore(app);
        } catch (fallbackErr) {
            console.error('[Firestore] Critical initialization failure:', fallbackErr);
            throw fallbackErr;
        }
    }
}

export const db = dbInstance;
export default app;
