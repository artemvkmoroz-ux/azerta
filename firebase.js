import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const CFG = {
  apiKey: "AIzaSyD8UAMYokYk-F-BK_ATjFMwiH_WI0LCPKI",
  authDomain: "azerta-1111.firebaseapp.com",
  projectId: "azerta-1111",
  storageBucket: "azerta-1111.firebasestorage.app",
  messagingSenderId: "99903940151",
  appId: "1:99903940151:web:3868f06957a90c58c841b2"
};

const app = initializeApp(CFG);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
