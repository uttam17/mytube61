import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const measurementId = process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID?.trim();

const firebaseConfig = {
  projectId: 'mytube-61-pro',
  appId: '1:143082729630:web:10020a3ba0c73b24ce8b8f',
  storageBucket: 'mytube-61-pro.firebasestorage.app',
  apiKey: 'AIzaSyDbSdyc0G08XfneMxec7HItVjmSfaDDBCE',
  authDomain: 'mytube-61-pro.firebaseapp.com',
  messagingSenderId: '143082729630',
  ...(measurementId ? { measurementId } : {}),
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

export { app, auth, db, storage, firebaseConfig };
