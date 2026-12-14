# Haraayo Vetiyo — Firestore Security Specification

## 1. Data Invariants
1. Public `reports/{reportId}` records NEVER store private phone numbers, emails, verification answers, or police report numbers; those live exclusively in `reportSecrets/{reportId}` readable only by the report owner or verified administrators.
2. Public `userProfiles/{userId}` NEVER stores email addresses, phone numbers, or alert subscriptions; those live exclusively in `userPrivate/{userId}` readable/writable only by the owning user or verified administrators.
3. Users creating `userProfiles/{userId}` cannot self-assign elevated roles (`role` must equal `'USER'`, `verified: false`, `isSuspended: false`).
4. Missing Person and Found Person reports default to `moderationStatus: 'PENDING'` unless created by a verified admin, and public `list` queries on `reports` only return documents where `moderationStatus == 'APPROVED'` (unless the caller owns the document or is an admin).
5. Ownership claims (`claimRequests/{claimId}`) are strictly private to the claimant, the report owner, and admins; once `status == 'REUNITED'`, non-admins cannot mutate the claim.
6. `conversations/{conversationId}/messages/{messageId}` enforces the Master Gate via `get(/databases/$(database)/documents/conversations/$(conversationId))` so only the two participants (or admins) can read or post messages.
7. `auditLogs/{logId}`, `admins/{userId}`, `appSettings/{settingId}`, `siteContent/{contentId}`, and `categories/{categoryId}` mutations are restricted to verified administrators.
8. Every write validates `request.auth != null`, `request.auth.token.email_verified == true` (for authenticated mutations), `isValidId()`, server timestamps (`request.time`), strict key allowlists (`hasAll` + `hasOnly`), and field length/type bounds.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Role Escalation**: User creates `/userProfiles/{uid}` with `role: 'SUPER_ADMIN'`.
2. **Ghost Field Injection**: User updates `/reports/{id}` with an extra unallowed key `isAdminApproved: true`.
3. **PII Harvesting (`userPrivate`)**: Authenticated User B attempts `get` on `/userPrivate/{userA}`.
4. **Secret Extraction (`reportSecrets`)**: Authenticated User B attempts `get` on `/reportSecrets/{reportOwnedByA}`.
5. **Unverified Admin Email Spoof**: Request with `email == 'adhikaripradeep11@gmail.com'` and `email_verified == false` attempts admin write.
6. **Blanket Unapproved List Scraping**: Anonymous or User B queries `/reports` without `moderationStatus == 'APPROVED'` filter.
7. **ID Poisoning**: User creates `/reports/aaaa...1500chars` or `/reports/bad$id`.
8. **Impersonated Report Creation**: User A creates `/reports/{id}` with `ownerId: userB`.
9. **Terminal State Tampering**: Claimant updates `/claimRequests/{id}` after `status == 'REUNITED'`.
10. **Chat Eavesdropping**: User C reads `/conversations/{convAB}/messages/{msgId}`.
11. **Timestamp Forgery**: User creates `/reports/{id}` with a backdated `createdAt` not equal to `request.time`.
12. **Audit Log Deletion**: Non-admin (or even admin delete) attempts to delete `/auditLogs/{logId}`.
