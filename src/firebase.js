// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries
import { getAuth } from "firebase/auth";
// With the imports at the top
import { getFirestore } from "firebase/firestore";

// Below const app = initializeApp(firebaseConfig);

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCpsBB_IocvFzgz7icQjLQ9x8LQUqRhed8",
  authDomain: "store-builder-bf179.firebaseapp.com",
  projectId: "store-builder-bf179",
  storageBucket: "store-builder-bf179.firebasestorage.app",
  messagingSenderId: "842516434647",
  appId: "1:842516434647:web:04a8c39f8536f477b0aa92",
  measurementId: "G-KL2D40D6ZT"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
const analytics = getAnalytics(app);
export const auth = getAuth(app);