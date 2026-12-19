# BriefReady 4.1 — Firestore Security Specification

## Scope
BriefReady 4.1 keeps pasted client requests strictly **in memory for the current session only**. Firestore stores only a minimal owner-only user profile document at `/users/{userId}` when a user signs in with Google.

## Data Invariants
1. Every operation in Firestore is denied by default unless explicitly permitted.
2. Only the authenticated owner (`request.auth.uid == userId`) can read (`get`), create, update, or delete `/users/{userId}`.
3. Collection listing (`list`) on `/users` is disabled to prevent account enumeration.
4. All writes require `request.auth.token.email_verified == true`.
5. `uid` and `createdAt` are immutable after creation; timestamps must equal `request.time`.
6. Document IDs and `uid` values must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
7. Optional `photoURL` must be a string up to 1024 characters starting with `https://` when non-empty.
8. Unknown ("shadow") fields are rejected on both create and update.

## Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated read**: `GET /users/abc` with `auth = null`.
2. **Cross-user PII read**: `GET /users/userB` signed in as `userA`.
3. **User enumeration**: `LIST /users` signed in as `userA`.
4. **Unverified email write**: `CREATE /users/userA` with `email_verified = false`.
5. **Identity spoofing on create**: `CREATE /users/userA` with `{ uid: "userB", ... }`.
6. **Shadow field on create**: `CREATE /users/userA` with extra field `{ isAdmin: true }`.
7. **Shadow field on update**: `UPDATE /users/userA` adding `{ role: "admin" }`.
8. **Immutable field tampering**: `UPDATE /users/userA` changing `uid` or `createdAt`.
9. **Client-forged timestamp**: `CREATE /users/userA` with `createdAt` != `request.time`.
10. **Oversized displayName**: `UPDATE /users/userA` with `displayName` of 500 chars (> 120).
11. **Unsafe photoURL scheme**: `UPDATE /users/userA` with `photoURL: "javascript:alert(1)"`.
12. **ID poisoning**: `CREATE /users/bad$id%20!` with invalid characters or length > 128.
