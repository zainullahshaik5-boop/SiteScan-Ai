# SiteScan-AI Firestore Security Specification

## 1. Data Invariants
1. **Private PII Isolation**: `/users/{userId}` holds `email` (PII). Reads are strictly restricted to the owning UID (`request.auth.uid == userId`) or a verified admin. No blanket `list` is permitted for non-admins.
2. **No Self-Assigned Privilege**: On `/users/{userId}` creation, `role` must equal `'coordinator'` unless the caller is already a verified admin (`isAdmin()`). On updates, `role`, `uid`, `email`, and `createdAt` are immutable for non-admins.
3. **Verified Writes**: Standard client writes require `request.auth != null && request.auth.token.email_verified == true`.
4. **Assessment Ownership & Query Enforcement**: Every `/assessments/{assessmentId}` document carries an immutable `ownerId` matching `request.auth.uid` on creation. `list` queries explicitly enforce `isAdmin() || resource.data.ownerId == request.auth.uid`.
5. **Terminal State Locking**: Once an assessment reaches `status: 'completed'`, non-admins cannot modify its fields.
6. **Admin Registry Lockdown**: `/admins/{adminUid}` denies all client writes (`create`, `update`, `delete`).
7. **Temporal & Schema Integrity**: Every string has a strict `.size()` bound, every ID matches `^[a-zA-Z0-9_\-]+$`, `createdAt == request.time` on create, `updatedAt == request.time` on update, and `hasAll`/`hasOnly` forbid shadow fields.

## 2. The "Dirty Dozen" Attack Payloads
1. Unauthenticated `get` on `/users/u1` -> `PERMISSION_DENIED`
2. Non-owner `get` on `/users/victimUid` (PII leak attempt) -> `PERMISSION_DENIED`
3. User self-escalating `role: "admin"` during `/users/{uid}` create -> `PERMISSION_DENIED`
4. User updating `role: "admin"` on own `/users/{uid}` profile -> `PERMISSION_DENIED`
5. Shadow/ghost field `isVerified: true` injected on `/users/{uid}` create -> `PERMISSION_DENIED`
6. Spoofed unverified admin email (`email: "zainullahshaik5@gmail.com", email_verified: false`) -> `PERMISSION_DENIED`
7. Forged `ownerId` on `/assessments/a1` create pointing to another user -> `PERMISSION_DENIED`
8. Unscoped `list` query on `/assessments` without `ownerId == auth.uid` -> `PERMISSION_DENIED`
9. Client-forged `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`
10. Resource poisoning with 5,000-character document ID or `title` -> `PERMISSION_DENIED`
11. Non-admin updating an assessment already in terminal `status: "completed"` -> `PERMISSION_DENIED`
12. Client attempting `create` on `/admins/{uid}` to grant self admin access -> `PERMISSION_DENIED`
