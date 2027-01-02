# Security Specification — FOX Movie Firestore Rules

## 1. Data Invariants
1. **Default Deny**: Every unmatched path in `/databases/{database}/documents` is denied for both read and write.
2. **Public Catalog Scoping**: Unauthenticated and non-admin visitors may ONLY `get` or `list` documents in `/movies/{movieId}` where `resource.data.status == 'published'`. Draft documents are strictly hidden from public queries.
3. **Verified Admin Writes Only**: Only verified admins (`request.auth != null && request.auth.token.email_verified == true` and either matching bootstrapped owner email `alamin715390@gmail.com` or an existing `/admins/{uid}` document) may create, update, or delete `/movies/{movieId}` and `/adSlots/{slotId}`.
4. **Immutable Audit Fields**: `authorId` and `createdAt` on `/movies/{movieId}` (and `createdAt` on `/adSlots/{slotId}`, `/movieStats/{movieId}`, `/presence/{sessionId}`) must match `request.time` on creation and can never change during updates. `updatedAt` must always equal `request.time`.
5. **Strict Key & Size Enforcement**: Every create enforces `hasAll` + `hasOnly`, every update enforces `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity](incoming())`, every string enforces `.size()`, and arrays are bounded (`tags.size() <= 10`, `cast.size() <= 15`).
6. **PII Isolation**: `/admins/{adminUid}` contains admin emails and is readable only by the matching `adminUid` or the bootstrapped owner, never via blanket `isSignedIn()` reads.
7. **Atomic View Counters (`/movieStats/{movieId}`)**: Readable only by verified admins. Public visitors may only create a counter with `views == 1` for an existing published movie in `/movies/{movieId}` or increment `views` by strictly `+1` (`incoming().views == existing().views + 1`) with server timestamps. Deletes are admin-only.
8. **Zero-PII Live Presence (`/presence/{sessionId}`)**: Readable and deletable strictly by verified admins. Anonymous visitor heartbeats must match `^vis_[a-zA-Z0-9_-]{12,48}$`, enforce strict key/size/enum validation, immutable `sessionId` and `createdAt`, and server-enforced `lastSeen == request.time`.
9. **Fixed Allowlisted Ad Slots (`/adSlots/{slotId}`)**: Document IDs are strictly restricted to `['home-top', 'home-mid', 'watch-card', 'watch-related', 'sticky-footer']`. Public reads are scoped to `existing().enabled == true || isAdmin()`. Only verified admins may create, update, or delete slots, and `imageUrl`/`linkUrl` must be empty or begin with `https://` or `http://`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Movie Create**: Anonymous visitor tries `create` on `/movies/hack1` -> DENIED.
2. **Non-Admin Authenticated Create**: Signed-in verified regular user tries `create` on `/movies/hack2` -> DENIED.
3. **Unverified Admin Email Spoof**: User with email `alamin715390@gmail.com` and `email_verified: false` tries `create` on `/movies/spoof` -> DENIED.
4. **Shadow / Ghost Field Injection**: Admin creates `/movies/ghost1` or `/adSlots/home-top` including extra field `isSuperFeatured: true` -> DENIED (`hasOnly` check).
5. **Public Draft / Disabled Scraping**: Unauthenticated user tries `list` on `/movies` without `where('status', '==', 'published')` or on `/adSlots` without `where('enabled', '==', true)` -> DENIED.
6. **ID Poisoning / Unknown Ad Slot**: Admin tries `create` on `/adSlots/arbitrary-slot` or `/movies/bad$id!...` -> DENIED (`isValidAdSlotId` / `isValidId`).
7. **Author / Admin Identity Spoofing**: Admin creates `/movies/spoof-author` with `authorId: "someone-else"` or `/adSlots/home-top` with `updatedBy: "other-uid"` -> DENIED.
8. **Timestamp Forgery**: Admin creates `/movies/fake-time` or `/adSlots/home-top` with client-supplied past `createdAt` instead of `request.time` -> DENIED.
9. **Unsafe URL Scheme Injection on Ad Banner**: Admin attempts to save `linkUrl: "javascript:alert(1)"` in `/adSlots/home-top` -> DENIED (`isOptionalHttpUrl`).
10. **View Counter Inflation / Orphan Creation**: Visitor tries to create `/movieStats/nonexistent` or update `/movieStats/mv1` setting `views: 999999` instead of `+1` -> DENIED (`exists` + `views == existing().views + 1`).
11. **Presence Scraping / PII Injection**: Unauthenticated user tries `list` on `/presence` or writes an extra `email` / `ip` field into `/presence/vis_123456789012` -> DENIED (`isAdmin()` on reads, `hasOnly` on writes).
12. **PII / Privilege Escalation on `/admins`**: Regular user tries to `create` `/admins/{theirUid}` to promote themselves or `get` another admin's record -> DENIED.
