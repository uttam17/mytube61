import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

const PROJECT_ID = 'mytube-61-rules';

const testEnv = await initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: {
    rules: readFileSync('firestore.rules', 'utf8'),
    host: '127.0.0.1',
    port: 8080,
  },
});

await testEnv.clearFirestore();

await testEnv.withSecurityRulesDisabled(async (context) => {
  const db = context.firestore();
  await setDoc(doc(db, 'users', 'owner'), {
    displayName: 'Owner',
    photoURL: '',
    isProfilePublic: true,
  });
  await setDoc(doc(db, 'users', 'owner', 'private', 'account'), {
    email: 'owner@example.com',
  });
  await setDoc(doc(db, 'emailIndex', 'owner@example.com'), {
    uid: 'owner',
    displayName: 'Owner',
  });
  await setDoc(doc(db, 'powerhours', 'public-hour'), {
    name: 'Public Hour',
    isPublic: true,
    userId: 'owner',
    clips: [],
  });
  await setDoc(doc(db, 'powerhours', 'public-hour', 'private', 'access'), {
    inviteToken: 'secret-token',
    collaborators: ['collab'],
    collaboratorEmails: ['collab@example.com'],
  });
  await setDoc(doc(db, 'userShares', 'collab', 'hours', 'public-hour'), { phId: 'public-hour' });
  await setDoc(doc(db, 'powerhours', 'legacy-hour'), {
    name: 'Legacy Hour',
    isPublic: true,
    userId: 'owner',
    inviteToken: 'legacy-token',
    collaborators: [],
    collaboratorEmails: [],
    clips: [],
  });
});

const guest = testEnv.unauthenticatedContext().firestore();
const owner = testEnv.authenticatedContext('owner', { email: 'owner@example.com' }).firestore();
const collab = testEnv.authenticatedContext('collab', { email: 'collab@example.com' }).firestore();
const stranger = testEnv.authenticatedContext('stranger', { email: 'stranger@example.com' }).firestore();

await assertSucceeds(getDoc(doc(guest, 'powerhours', 'public-hour')));
await assertSucceeds(getDoc(doc(guest, 'users', 'owner')));
await assertFails(getDoc(doc(guest, 'users', 'owner', 'private', 'account')));
await assertFails(getDoc(doc(guest, 'emailIndex', 'owner@example.com')));
await assertFails(getDoc(doc(guest, 'powerhours', 'public-hour', 'private', 'access')));
await assertFails(getDoc(doc(stranger, 'powerhours', 'public-hour', 'private', 'access')));

const publicUser = await assertSucceeds(getDoc(doc(guest, 'users', 'owner')));
if (publicUser.data()?.email) {
  throw new Error('Public user document exposed an email');
}

const publicHour = await assertSucceeds(getDoc(doc(guest, 'powerhours', 'public-hour')));
if (publicHour.data()?.inviteToken || publicHour.data()?.collaboratorEmails) {
  throw new Error('Public power hour exposed invite or collaborator secrets');
}

await assertSucceeds(getDoc(doc(owner, 'powerhours', 'public-hour', 'private', 'access')));
await assertSucceeds(getDoc(doc(collab, 'powerhours', 'public-hour', 'private', 'access')));
await assertSucceeds(updateDoc(doc(owner, 'powerhours', 'public-hour'), { name: 'Owner Edit' }));
await assertSucceeds(updateDoc(doc(collab, 'powerhours', 'public-hour'), { name: 'Collab Edit' }));
await assertFails(updateDoc(doc(stranger, 'powerhours', 'public-hour'), { name: 'Nope' }));
await assertFails(updateDoc(doc(guest, 'powerhours', 'public-hour'), { name: 'Nope' }));

await assertSucceeds(getDoc(doc(owner, 'emailIndex', 'owner@example.com')));
await assertFails(getDoc(doc(guest, 'powerhours', 'legacy-hour', 'private', 'access')));

const invitee = testEnv.authenticatedContext('invitee', { email: 'invitee@example.com' }).firestore();
await assertFails(
  updateDoc(doc(invitee, 'powerhours', 'public-hour', 'private', 'access'), {
    collaborators: ['collab', 'invitee'],
    consumedToken: 'wrong-token',
  }),
);
await assertSucceeds(
  updateDoc(doc(invitee, 'powerhours', 'public-hour', 'private', 'access'), {
    collaborators: ['collab', 'invitee'],
    consumedToken: 'secret-token',
  }),
);

await testEnv.cleanup();
console.log('Firestore rules tests passed');
