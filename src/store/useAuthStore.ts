import { create } from 'zustand';
import { User, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { deleteField, doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { isEmailAllowedToSignIn, SIGN_IN_INVITE_ONLY_MESSAGE } from '@/lib/signInAllowlist';
import { logAnalyticsEvent } from '@/lib/analytics';

interface AuthState {
  user: User | null;
  loading: boolean;
  authNotice: string | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  clearAuthNotice: () => void;
}

function isPermissionDenied(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'permission-denied';
}

async function writeOptionalProfileDoc(write: () => Promise<void>) {
  try {
    await write();
  } catch (error) {
    if (isPermissionDenied(error)) {
      console.warn('Skipping profile write until the updated Firestore rules are deployed.');
      return;
    }
    throw error;
  }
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
    await writeOptionalProfileDoc(() =>
      setDoc(doc(db, 'users', user.uid, 'private', 'account'), {
        email,
        updatedAt: serverTimestamp(),
      }),
    );
    await writeOptionalProfileDoc(() =>
      setDoc(doc(db, 'emailIndex', email), {
        uid: user.uid,
        displayName: user.displayName || '',
        photoURL: user.photoURL || '',
        updatedAt: serverTimestamp(),
      }),
    );
  }
}

export const useAuthStore = create<AuthState>((set) => {
  onAuthStateChanged(auth, async (user) => {
    if (user && !isEmailAllowedToSignIn(user.email)) {
      try {
        await signOut(auth);
      } catch (error) {
        console.error('Failed to sign out a non-allowlisted user:', error);
      }
      set({ user: null, loading: false, authNotice: SIGN_IN_INVITE_ONLY_MESSAGE });
      return;
    }

    if (user) {
      try {
        await syncUserProfile(user);
      } catch (error) {
        console.error('Failed to sync user profile:', error);
      }
    }
    set({ user, loading: false, authNotice: user ? null : useAuthStore.getState().authNotice });
  });

  return {
    user: null,
    loading: true,
    authNotice: null,
    login: async () => {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account',
      });
      const result = await signInWithPopup(auth, provider);
      if (isEmailAllowedToSignIn(result.user.email)) {
        void logAnalyticsEvent('sign_in_success', { method: 'google' });
      }
    },
    logout: async () => {
      await signOut(auth);
    },
    clearAuthNotice: () => set({ authNotice: null }),
  };
});
