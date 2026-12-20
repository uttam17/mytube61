import { create } from 'zustand';
import { User, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { deleteField, doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';

interface AuthState {
  user: User | null;
  loading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

async function syncUserProfile(user: User) {
  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef);
  const email = user.email?.toLowerCase() || '';

  if (!userSnap.exists()) {
    await setDoc(userRef, {
      displayName: user.displayName,
      photoURL: user.photoURL,
      isProfilePublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else if (userSnap.data().email) {
    await updateDoc(userRef, {
      email: deleteField(),
      updatedAt: serverTimestamp(),
    });
  }

  if (email) {
    await setDoc(doc(db, 'users', user.uid, 'private', 'account'), {
      email,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'emailIndex', email), {
      uid: user.uid,
      displayName: user.displayName || '',
      photoURL: user.photoURL || '',
      updatedAt: serverTimestamp(),
    });
  }
}

export const useAuthStore = create<AuthState>((set) => {
  onAuthStateChanged(auth, async (user) => {
    if (user) {
      try {
        await syncUserProfile(user);
      } catch (error) {
        console.error('Failed to sync user profile:', error);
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
        prompt: 'select_account',
      });
      await signInWithPopup(auth, provider);
    },
    logout: async () => {
      await signOut(auth);
    },
  };
});
