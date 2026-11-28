import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence } from 'firebase/auth'
import { getDatabase } from 'firebase/database'
import { getStorage } from 'firebase/storage'

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDFQoMTsMN06zMwPOWcZyKoJ1QUT7v0XgA',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'pvlmurl.firebaseapp.com',
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || 'https://pvlmurl-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'pvlmurl',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'pvlmurl.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '681915606380',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:681915606380:web:b0f0e2445848165ab97f49',
}

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
void setPersistence(auth, browserLocalPersistence).catch(() => {})
export const googleProvider = new GoogleAuthProvider()
export const db = getDatabase(app)
export const storage = getStorage(app)
export default app
