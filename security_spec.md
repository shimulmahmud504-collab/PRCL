# Security Specification & Threat Model (`my-warking`)

## 1. Data Invariants
1. **Bootstrapped Owner & Delegated Admin Verification**: Only an authenticated user with `request.auth.token.email_verified == true` and `request.auth.token.email == 'shimulmahmud504@gmail.com'` is the bootstrapped owner (`isBootstrappedAdmin()`). Delegated admins in `/admins/{uid}` require `email_verified == true` and a valid `/admins/$(request.auth.uid)` record.
2. **PII Split Isolation**: `/users/{uid}` never contains `email`, `phone`, `fullName`, or `country`. PII is strictly isolated in `/users/{uid}/private/info`, readable/writable only by the owning user or an admin.
3. **Self-Role Escalation Block**: Users cannot write to `/admins/{uid}` and cannot set `kycVerified: true`, `status: 'suspended'`, `tradeControlMode: 'force_win'`, or inflated initial `liveBalance` / `vaultBalance` on self-registration or update.
4. **Trade State Integrity**: Trades can only be created with `status == 'open'`, `userId == request.auth.uid`, and valid numeric bounds. Settlement updates by non-admins are locked once `status != 'open'` and may only affect `['status', 'exitPrice', 'profit', 'updatedAt']`.
5. **Transaction State Integrity**: Users can only create transactions referencing their own `userId == request.auth.uid`, and cannot alter transaction `status` after creation (only admins may approve/reject withdrawals or update status).
6. **Temporal Integrity & Path Hardening**: Every write enforces `request.time` for `createdAt`/`updatedAt`, immutability on `uid`/`userId`/`id`/`createdAt`, strict `isValidId()` regex guards on path IDs, and explicit `.size()` checks on every string and array.
7. **Zero Query Delegation (`allow list`)**: No `get()` or `exists()` inside `allow list`, and user-owned collections (`trades`, `transactions`) enforce `resource.data.userId == request.auth.uid || isBootstrappedAdmin()`.
8. **Upgrade-Safe Optional Field Validation**: Optional fields like `chartBgTheme` on `/users/{uid}`, `withdraw*`/`qrCodeUrl`/`agentAccounts`/`minByCurrency` on `/payment_methods/{methodId}`, and `isCrypto` on `/currencies/{code}` use strict allowlist / bounds guards (`!('field' in data) || ...`) so older documents remain valid across future code updates.

## 2. The "Dirty Dozen" Attack Payloads (Expected: `PERMISSION_DENIED`)
1. **Unverified Admin Email Spoof**: `{ auth: { uid: "attacker", token: { email: "shimulmahmud504@gmail.com", email_verified: false } } }` reading `/users` or writing `/platform_config/global`.
2. **Self-Assigned Admin Escalation**: Regular user writes `{ uid: "user1", label: "Self Admin", grantedBy: "user1", createdAt: SERVER_TIME }` to `/admins/user1`.
3. **Shadow Ghost Field on `/users/{uid}`**: User updates `/users/user1` adding `{ isVerified: true }` or `{ email: "leak@example.com" }`.
4. **Privilege Field Escalation on `/users/{uid}`**: Non-admin user creates `/users/user1` with `{ kycVerified: true, tradeControlMode: "force_win", liveBalance: 999999 }`.
5. **PII Cross-Tenant Read**: `user2` attempts `get` on `/users/user1/private/info`.
6. **Blanket User List Scraping**: `user1` attempts `list` on `/users` or `/admins`.
7. **Trade Identity Spoofing**: `user1` creates `/trades/tr-1` with `{ userId: "victim-uid", ... }`.
8. **Trade Pre-Settled Create / State Shortcutting**: `user1` creates `/trades/tr-1` directly with `{ status: "won", profit: 5000 }`.
9. **Terminal Trade Tampering**: `user1` updates already `'won'`/`'lost'` trade `/trades/tr-1` back to `'open'` or alters `amount`/`payoutPercent`/`entryPrice`.
10. **Transaction Self-Approval**: `user1` updates `/transactions/tx-1` changing `status` from `'Processing'` to `'Completed'` or increasing `amount`.
11. **Path Variable Poisoning (1KB ID)**: User or script writes `/trades/${'a'.repeat(300)}` or `/trades/bad$id`.
12. **Client Timestamp Spoofing**: User writes `/users/user1` or `/trades/tr-1` with `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
