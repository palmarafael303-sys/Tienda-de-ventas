import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBXfpsLeQf2biFr3mlTfNeEI40_ergtoHU",
  authDomain: "proyecto-jyg-sport.firebaseapp.com",
  projectId: "proyecto-jyg-sport",
  storageBucket: "proyecto-jyg-sport.firebasestorage.app",
  messagingSenderId: "247114765099",
  appId: "1:247114765099:web:7e4a0572dbe4b108aa6b6e",
  measurementId: "G-RBBS7KR0PS"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);