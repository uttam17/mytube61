import { create } from 'zustand';
import { User, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

interface AuthState {
  user: User | null;
  loading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => {
  // Listen for auth changes immediately
  onAuthStateChanged(auth, async (user) => {
    if (user) {
      // Ensure user document exists in Firestore
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);
      
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          displayName: user.displayName,
          photoURL: user.photoURL,
          email: user.email,
          isProfilePublic: true, // Default to public as requested
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    set({ user, loading: false });
  });

  return {
    user: null,
    loading: true,
    login: async () => {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account'
      });
      await signInWithPopup(auth, provider);
    },
    logout: async () => {
      await signOut(auth);
    },
  };
});
