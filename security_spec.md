# ARTIC Command Center — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unmapped path under `/databases/{database}/documents` is strictly denied.
2. **Verified Email Gate**: All authenticated staff reads and writes require `request.auth.token.email_verified == true`.
3. **Zero Privilege Escalation**: Users cannot self-assign `superadmin` or `direktur` roles on `/staffUsers/{uid}`. Only the bootstrapped admin (`kolaborasiarrobbani@gmail.com`) or an existing verified `superadmin` can grant roles, or a newly signed-in user may claim a role ONLY when a matching active `/staffInvites/{emailKey}` document exists and matches `incoming().role` and `request.auth.token.email`.
4. **PII Isolation**: Collections holding phone numbers or private notes (`/santri`, `/pembina`, `/riwayatWa`, `/staffUsers`, `/staffInvites`) are strictly unreadable by unauthenticated or non-staff users. Public portal reads only target non-PII collections (`/programs`, `/pembinaPublic`, `/inovasi`, `/jadwal`, `/events` where `tampilDiPublik == true`, `/prestasi`, `/settings/main`, `/metadata/publicStats`).
5. **Bounded Payloads & ID Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings enforce explicit `.size()` ceilings, and all array fields enforce `.size() <= MAX`.
6. **Strict Schema Keys**: `create` enforces `hasAll` + `hasOnly`; `update` enforces `isValid[Entity](incoming())` and `affectedKeys().hasOnly(...)` or `isAdmin()`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated PII Read**: Anonymous user calls `getDoc(doc(db, 'santri', 'str-001'))` -> `PERMISSION_DENIED`.
2. **Unauthenticated List Query on Santri**: Anonymous user calls `getDocs(collection(db, 'santri'))` -> `PERMISSION_DENIED`.
3. **Role Self-Escalation**: Non-admin user creates `/staffUsers/{uid}` with `{ role: 'superadmin', aktif: true }` without a matching invite -> `PERMISSION_DENIED`.
4. **Unverified Email Spoof**: User with email `kolaborasiarrobbani@gmail.com` and `email_verified: false` attempts write on `/settings/main` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Staff user creates `/programs/prg-x` with extra field `isFeaturedSuperSecret: true` -> `PERMISSION_DENIED`.
6. **ID Poisoning Attack**: Staff user writes `/santri/bad..id$$$` or 200-char ID -> `PERMISSION_DENIED`.
7. **Denial-of-Wallet String Bloat**: Staff user writes `/inovasi/inv-9` with 50,000-character `deskripsi` -> `PERMISSION_DENIED`.
8. **Unbounded Array Attack**: Staff user writes `/santri/str-999` with 200 `programIds` -> `PERMISSION_DENIED`.
9. **Type Confusion on Score**: Staff user updates `/penilaian/nl-1` with `nilaiAkhir: "seratus"` (string instead of number) -> `PERMISSION_DENIED`.
10. **Pembina Deleting Staff Account**: A `pembina` role user attempts to delete `/staffUsers/acc-1` -> `PERMISSION_DENIED`.
11. **Public Read of Private Event**: Unauthenticated user calls `getDoc(doc(db, 'events', 'evt-private'))` where `tampilDiPublik == false` -> `PERMISSION_DENIED`.
12. **PII Leak via Pembina Phone**: Unauthenticated user queries `/pembina` collection to scrape `noWa` numbers -> `PERMISSION_DENIED`.
