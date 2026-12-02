// src/firebase/config.ts
// Set these EXPO_PUBLIC_* values in the build environment. Firebase client
// configuration is public; never put service-account credentials here.

import { Platform } from "react-native";
import { initializeApp } from "firebase/app";
import { getAuth, initializeAuth, browserLocalPersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getDatabase } from "firebase/database";

const env = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  databaseURL: process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL,
};

export const isFirebaseConfigured = Boolean(
  env.apiKey && env.authDomain && env.projectId && env.appId && env.databaseURL
);

// Keep the app renderable before setup is complete, but report a clear error
// when someone tries to authenticate or use multiplayer.
const firebaseConfig = {
  apiKey: env.apiKey || "not-configured",
  authDomain: env.authDomain || "not-configured.firebaseapp.com",
  projectId: env.projectId || "not-configured",
  storageBucket: env.storageBucket || "not-configured.appspot.com",
  messagingSenderId: env.messagingSenderId || "not-configured",
  appId: env.appId || "not-configured",
  databaseURL: env.databaseURL || "https://not-configured-default-rtdb.firebaseio.com",
};

export const app = initializeApp(firebaseConfig);

function createAuth() {
  if (Platform.OS === "web" || typeof document !== "undefined") {
    try {
      return initializeAuth(app, { persistence: browserLocalPersistence });
    } catch {
      return getAuth(app);
    }
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const AsyncStorage = require("@react-native-async-storage/async-storage").default;
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { getReactNativePersistence } = require("firebase/auth");
    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    return getAuth(app);
  }
}

export const auth = createAuth();
export const db = getFirestore(app);
export const rtdb = getDatabase(app);
