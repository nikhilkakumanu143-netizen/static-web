/**
 * Firebase Configuration & Initialization (Firebase JS SDK v13.4.0)
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

export const firebaseConfig = {
  apiKey: "AIzaSyAkVo3vBEGcCxdb-MG84AdzeHdKC2ZMWf4",
  authDomain: "pet-clinic-18c4c.firebaseapp.com",
  projectId: "pet-clinic-18c4c",
  storageBucket: "pet-clinic-18c4c.firebasestorage.app",
  messagingSenderId: "229806677734",
  appId: "1:229806677734:web:a3760b13e4a0a1af2d2527",
  measurementId: "G-YEC7PKY580"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

/**
 * Returns true once the placeholder Firebase keys have been replaced.
 */
export function isFirebaseConfigured() {
  return (
    Boolean(firebaseConfig.apiKey) &&
    !firebaseConfig.apiKey.startsWith("YOUR_") &&
    !firebaseConfig.projectId.startsWith("YOUR_")
  );
}