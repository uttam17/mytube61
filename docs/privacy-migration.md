# Privacy and invite migration

This change splits secrets off publicly readable documents. Firestore rules cannot hide individual fields, so emails, invite tokens, and collaborator lists move to documents with tighter read rules.

## What changes

- Public `users/{uid}` documents no longer store `email`.
- Each signed-in user writes `users/{uid}/private/account` and `emailIndex/{email}` for collaborator lookup.
- Public `powerhours/{id}` documents no longer store `inviteToken`, `collaborators`, or `collaboratorEmails`.
- Those fields live in `powerhours/{id}/private/access`.
- Share indexes live in `userShares/{uid}/hours/{phId}` and `emailShares/{email}/hours/{phId}`.
- New invite tokens expire after 7 days and can be rotated from the collaborate modal.

## Existing production data

Do not deploy the new rules until existing documents are migrated, or public reads will still return the old secret fields. The app also self-heals when a user signs in or an owner opens a power hour, but that only covers documents those users touch.

A one-time admin migration should:

1. For every `users` document, copy `email` to `users/{uid}/private/account` and `emailIndex/{lowercaseEmail}`, then delete `email` from the public user document.
2. For every `powerhours` document, copy `inviteToken`, `collaborators`, and `collaboratorEmails` into `powerhours/{id}/private/access`, write the share index documents, then delete those fields from the public power hour document.
3. Leave existing invite token values unchanged so current invite links keep working until they are rotated or expire. Documents without `inviteTokenExpiresAt` stay valid until the owner rotates the link.

Clip `slot`, `start`, and `end` values are normalized in the app when reading and writing. A data migration is optional: read each power hour, coerce those fields to numbers, and write the clips back. Do not clamp the four long clips in "Kyle's Bach" unless the owner wants those durations shortened.

## Preview hosting

Firebase Auth authorized domains must include the preview host, for example `mytube-61-pro--<channel>-<hash>.web.app`, or Google sign-in will fail on preview URLs. Static export also needs the existing Hosting rewrites for `/editor`, `/community`, and `/profile`.
