// =============================
// FIREBASE INIT (COMPAT CDN)
// =============================

const firebaseConfig = {
  apiKey: "AIzaSyCIIFdIv03C5QemLUAEQhKr-2C3kwdPrUE",
  authDomain: "mini-asteroids-leaderboard.firebaseapp.com",
  projectId: "mini-asteroids-leaderboard",
  storageBucket: "mini-asteroids-leaderboard.appspot.com",
  messagingSenderId: "54070958631",
  appId: "1:54070958631:web:27298a1d79f8c903bb4c02"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Initialize Firestore
const db = firebase.firestore();

// Make global
window.db = db;