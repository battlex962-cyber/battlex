# BattleX Firestore Security Specification

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, or updated by the verified owner (`request.auth.uid == userId`), and `uid` must match `userId`.
2. `WalletTransaction` records at `/users/{userId}/transactions/{txId}` belong strictly to `userId`, require parent `/users/{userId}` existence, are immutable after creation, and must use server timestamps (`request.time`).
3. `MatchEntry` records at `/users/{userId}/entries/{entryId}` belong strictly to `userId`, require parent `/users/{userId}` existence, and cannot be altered to spoof another `userId` or `contestId`.
4. `ContestSlot` records at `/contestSlots/{slotDocId}` allow authenticated verified users to claim an unoccupied slot with their own `userId`, and public/signed-in listing only where `resource.data.isPublic == true`.
5. `LeaderboardEntry` records at `/leaderboard/{entryId}` contain zero PII (`email` excluded), enforce `uid == request.auth.uid` on writes, and only allow listing where `resource.data.isPublic == true`.
6. `FeedbackTicket` records at `/feedback/{feedbackId}` can only be created and listed by the owning verified user (`resource.data.userId == request.auth.uid`).

## 2. Dirty Dozen Adversarial Payloads
1. Cross-user profile read (`GET /users/other_uid`) -> `PERMISSION_DENIED`.
2. Shadow field injection on profile create (`{ ..., isAdmin: true }`) -> `PERMISSION_DENIED`.
3. Spoofed `uid` on profile create (`uid: "someone_else"`) -> `PERMISSION_DENIED`.
4. Client-forged `createdAt` timestamp (`createdAt: "2020-01-01"`) -> `PERMISSION_DENIED`.
5. Unverified email write (`email_verified: false`) -> `PERMISSION_DENIED`.
6. Overlong document ID poisoning (`150-char docId`) -> `PERMISSION_DENIED`.
7. Negative wallet balance update (`depositBalance: -500`) -> `PERMISSION_DENIED`.
8. Mutating immutable `createdAt` or `uid` on user profile update -> `PERMISSION_DENIED`.
9. Deleting or editing immutable wallet transaction history -> `PERMISSION_DENIED`.
10. Blank list scrape on `/users` collection -> `PERMISSION_DENIED`.
11. Claiming a `ContestSlot` with another user's `userId` -> `PERMISSION_DENIED`.
12. Creating a `FeedbackTicket` with a 2000-character message (>1000 limit) -> `PERMISSION_DENIED`.
