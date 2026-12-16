import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";

// Config pública de Firebase (Console > Project settings > Your apps > Web app).
// Estos valores no son secretos: la seguridad la dan las Firestore Security Rules.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Dominios de producción (Firebase Hosting). Ahí el login usa el mismo dominio de la app:
// Safari / Chrome en iPhone bloquean compartir la sesión con cubaglogin.firebaseapp.com
// ("falta del estado inicial"). Hosting sirve /__/auth/handler en cada dominio del sitio,
// y esa URL tiene que estar autorizada como redirect en el cliente OAuth (Google Cloud).
const DOMINIOS_PRODUCCION = ["rugby.cuba.org.ar", "cuba-rugby.web.app"];

// Inicialización perezosa: solo se crea al usarse en el navegador.
// Así el build estático no depende de las variables de Firebase.
function app(): FirebaseApp {
  if (getApps().length) return getApp();
  const dominio = typeof window !== "undefined" ? window.location.hostname : "";
  const enProduccion = DOMINIOS_PRODUCCION.includes(dominio);
  return initializeApp({ ...firebaseConfig, ...(enProduccion ? { authDomain: dominio } : {}) });
}

// Desarrollo local con datos ficticios: NEXT_PUBLIC_USE_EMULATORS=1 (ver README)
const usarEmuladores = process.env.NEXT_PUBLIC_USE_EMULATORS === "1";
let emuladoresConectados = false;

function conectarEmuladores(auth: Auth, db: Firestore) {
  if (!usarEmuladores || emuladoresConectados) return;
  emuladoresConectados = true;
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

export function getClientAuth(): Auth {
  const auth = getAuth(app());
  conectarEmuladores(auth, getFirestore(app()));
  return auth;
}

export function getDb(): Firestore {
  const db = getFirestore(app());
  conectarEmuladores(getAuth(app()), db);
  return db;
}
