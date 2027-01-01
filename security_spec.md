# Security Specification — FOX Movie Firestore Rules

## 1. Data Invariants
1. **Default Deny**: Every unmatched path in `/databases/{database}/documents` is denied for both read and write.
2. **Public Catalog Scoping**: Unauthenticated and non-admin visitors may ONLY `get` or `list` documents in `/movies/{movieId}` where `resource.data.status == 'published'`. Draft documents are strictly hidden from public queries.
3. **Verified Admin Writes Only**: Only verified admins (`request.auth != null && request.auth.token.email_verified == true` and either matching bootstrapped owner email `alamin715390@gmail.com` or an existing `/admins/{uid}` document) may create, update, or delete `/movies/{movieId}`.
4. **Immutable Audit Fields**: `authorId` and `createdAt` on `/movies/{movieId}` must match `request.auth.uid` and `request.time` on creation and can never change during updates. `updatedAt` must always equal `request.time`.
5. **Strict Key & Size Enforcement**: Every create enforces `hasAll` + `hasOnly`, every update enforces `affectedKeys().hasOnly(...)` wrapped by `isValidMovie(incoming())`, every string enforces `.size()`, and arrays are bounded (`tags.size() <= 10`, `cast.size() <= 15`).
6. **PII Isolation**: `/admins/{adminUid}` contains admin emails and is readable only by the matching `adminUid` or the bootstrapped owner, never via blanket `isSignedIn()` reads.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Movie Create**: Anonymous visitor tries `create` on `/movies/hack1` -> DENIED.
2. **Non-Admin Authenticated Create**: Signed-in verified regular user tries `create` on `/movies/hack2` -> DENIED.
3. **Unverified Admin Email Spoof**: User with email `alamin715390@gmail.com` and `email_verified: false` tries `create` on `/movies/spoof` -> DENIED.
4. **Shadow / Ghost Field Injection**: Admin creates `/movies/ghost1` including extra field `isSuperFeatured: true` -> DENIED (`hasOnly` check).
5. **Public Draft Scraping**: Unauthenticated user tries `list` on `/movies` without `where('status', '==', 'published')` -> DENIED (`existing().status == 'published'`).
6. **ID Poisoning**: Admin tries `create` with 200-char or invalid-character document ID `/movies/bad$id!...` -> DENIED (`isValidId`).
7. **Author Spoofing**: Admin creates `/movies/spoof-author` with `authorId: "someone-else"` -> DENIED (`authorId == request.auth.uid`).
8. **Timestamp Forgery**: Admin creates `/movies/fake-time` with client-supplied past `createdAt` instead of `request.time` -> DENIED.
9. **Immutable Field Tampering**: Admin updates `/movies/fox-01` attempting to alter `createdAt` or `authorId` -> DENIED (`affectedKeys().hasOnly(...)` + immutability check).
10. **Value / Type Poisoning on Update**: Admin updates `year` to `"2026"` (string) or `synopsis` to a 5,000-character string -> DENIED (`isValidMovie`).
11. **Unbounded Array Attack**: Admin sends `tags` with 25 items or `cast` with 30 items -> DENIED (`size() <= 10` / `size() <= 15`).
12. **PII / Privilege Escalation on `/admins`**: Regular user tries to `create` `/admins/{theirUid}` to promote themselves or `get` another admin's record -> DENIED.
