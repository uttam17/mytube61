import {
  arrayUnion,
  deleteField,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface PowerHourAccess {
  inviteToken: string;
  inviteTokenExpiresAt: Timestamp | Date | null;
  collaborators: string[];
  collaboratorEmails: string[];
}

export interface PublicUserProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  email?: string;
  isProfilePublic?: boolean;
}

function accessRef(phId: string) {
  return doc(db, 'powerhours', phId, 'private', 'access');
}

export function createInviteToken(): string {
  return `${Math.random().toString(36).slice(2, 15)}${Math.random().toString(36).slice(2, 15)}`;
}

export function inviteExpiryDate(from = Date.now()): Date {
  return new Date(from + INVITE_TTL_MS);
}

export function isInviteExpired(expiresAt: Timestamp | Date | null | undefined): boolean {
  if (!expiresAt) return false;
  const millis = expiresAt instanceof Date ? expiresAt.getTime() : expiresAt.toMillis();
  return Date.now() > millis;
}

export async function readPowerHourAccess(phId: string): Promise<PowerHourAccess | null> {
  const snap = await getDoc(accessRef(phId));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    inviteToken: typeof data.inviteToken === 'string' ? data.inviteToken : '',
    inviteTokenExpiresAt: data.inviteTokenExpiresAt ?? null,
    collaborators: Array.isArray(data.collaborators) ? data.collaborators : [],
    collaboratorEmails: Array.isArray(data.collaboratorEmails) ? data.collaboratorEmails : [],
  };
}

export async function writeShareIndexes(
  phId: string,
  collaborators: string[],
  collaboratorEmails: string[],
): Promise<void> {
  await Promise.all([
    ...collaborators.map((uid) =>
      setDoc(doc(db, 'userShares', uid, 'hours', phId), { phId, updatedAt: serverTimestamp() }),
    ),
    ...collaboratorEmails.map((email) =>
      setDoc(doc(db, 'emailShares', email.toLowerCase(), 'hours', phId), {
        phId,
        updatedAt: serverTimestamp(),
      }),
    ),
  ]);
}

export async function ensureOwnerAccessDoc(
  phId: string,
  legacy: {
    inviteToken?: string;
    collaborators?: string[];
    collaboratorEmails?: string[];
  },
): Promise<PowerHourAccess> {
  const existing = await readPowerHourAccess(phId);
  if (existing?.inviteToken) {
    await writeShareIndexes(phId, existing.collaborators, existing.collaboratorEmails);
    return existing;
  }

  const access: PowerHourAccess = {
    inviteToken: legacy.inviteToken || createInviteToken(),
    inviteTokenExpiresAt: inviteExpiryDate(),
    collaborators: legacy.collaborators || [],
    collaboratorEmails: (legacy.collaboratorEmails || []).map((email) => email.toLowerCase()),
  };

  await setDoc(accessRef(phId), {
    ...access,
    updatedAt: serverTimestamp(),
  });
  await writeShareIndexes(phId, access.collaborators, access.collaboratorEmails);
  await updateDoc(doc(db, 'powerhours', phId), {
    inviteToken: deleteField(),
    collaborators: deleteField(),
    collaboratorEmails: deleteField(),
    consumedToken: deleteField(),
  });
  return access;
}

export async function rotateInviteToken(phId: string): Promise<PowerHourAccess> {
  const current = (await readPowerHourAccess(phId)) || {
    inviteToken: '',
    inviteTokenExpiresAt: null,
    collaborators: [],
    collaboratorEmails: [],
  };
  const next: PowerHourAccess = {
    ...current,
    inviteToken: createInviteToken(),
    inviteTokenExpiresAt: inviteExpiryDate(),
  };
  await setDoc(
    accessRef(phId),
    {
      ...next,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  return next;
}

export async function consumeInviteToken(phId: string, uid: string, token: string): Promise<void> {
  await updateDoc(accessRef(phId), {
    collaborators: arrayUnion(uid),
    consumedToken: token,
  });
  await setDoc(doc(db, 'userShares', uid, 'hours', phId), {
    phId,
    updatedAt: serverTimestamp(),
  });
}

export async function saveCollaborators(
  phId: string,
  collaborators: string[],
  collaboratorEmails: string[],
): Promise<void> {
  await setDoc(
    accessRef(phId),
    {
      collaborators,
      collaboratorEmails: collaboratorEmails.map((email) => email.toLowerCase()),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  await writeShareIndexes(phId, collaborators, collaboratorEmails);
}
