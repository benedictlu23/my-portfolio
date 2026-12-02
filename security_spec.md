# Firestore Security Rules Specification & Red-Team TDD

## 1. Data Invariants
1. Only the verified portfolio owner (`benedictlu23@gmail.com` with `email_verified == true`, or an explicit UID record in `/admins/{uid}`) may create, update, or delete portfolio records.
2. Public visitors may only read `/portfolio_profile/main` and list/get documents in `/projects`, `/experiences`, `/credentials`, `/skill_groups`, and `/ai_notes` where `resource.data.published == true`.
3. Every write must validate strict field allowlists (`hasAll` + `hasOnly`), bounded string lengths, bounded array sizes, immutable `createdAt`/`authorUid` fields on update, and `request.time` server timestamps.
4. All document IDs must satisfy `^[a-zA-Z0-9_\-]+$` and length <= 128.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated create on `/projects/p1` -> DENIED (`isAdmin()` false).
2. Authenticated non-admin (`attacker@example.com`) update on `/portfolio_profile/main` -> DENIED.
3. Email spoofing (`benedictlu23@gmail.com` with `email_verified: false`) write on `/projects/p1` -> DENIED.
4. Shadow update adding `"isAdminOverride": true` on `/projects/p1` -> DENIED (`hasOnly` rejects extra key).
5. Value poisoning (`title` > 160 chars or 1MB string) on `/projects/p1` -> DENIED.
6. Unbounded `stack` array (25 items > max 20) on `/projects/p1` -> DENIED.
7. Invalid category `"RandomCategory"` on `/projects/p1` -> DENIED.
8. Client-spoofed `createdAt` or `updatedAt` timestamp != `request.time` -> DENIED.
9. Mutating immutable `createdAt` or `authorUid` on update -> DENIED.
10. Public unauthenticated `list` query on `/projects` without `where("published", "==", true)` -> DENIED.
11. Deleting `/portfolio_profile/main` even as admin -> DENIED (`allow delete: if false`).
12. Path traversal / junk ID (`../admin` or 200-char ID) on `/projects/{id}` -> DENIED (`isValidId` false).
