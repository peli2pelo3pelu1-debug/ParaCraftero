# Security Specification (Payload-First TDD)

## Data Invariants
1. A user profile at `/users/{userId}` can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId`, and never listed by other users.
2. A bot document at `/bots/{botId}` cannot exist without `ownerId == request.auth.uid`, valid Minecraft name (`3..16` chars), valid edition (`java` or `bedrock`), valid accountType (`cracked` or `premium`), and AI cooldown `>= 5`.
3. A bot log entry at `/bots/{botId}/logs/{logId}` must reference an existing parent bot owned by `request.auth.uid` and carry `ownerId == request.auth.uid`.
4. Immutable fields (`uid`, `ownerId`, `createdAt`) cannot be modified after creation, and timestamps must match `request.time`.

## The Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Bot Create**: Create `/bots/b1` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on User Create**: Create `/users/attacker_uid` with extra `isAdmin: true` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Attempt write with `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
4. **PII Blanket Read**: Authenticated user A reads `/users/user_b` -> `PERMISSION_DENIED`.
5. **Client-Delegated List Scrape**: Authenticated user queries `/bots` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Write `/bots/` with a 500-character document ID containing invalid characters -> `PERMISSION_DENIED`.
7. **Cooldown Bypass**: Create or update a bot with `aiCooldownSec: 1` (below 5s minimum) -> `PERMISSION_DENIED`.
8. **Invalid Bot Name**: Create a bot with `name: "a"` or `name: "has spaces!"` -> `PERMISSION_DENIED`.
9. **Owner Transfer Attack**: Update `/bots/b1` changing `ownerId` from `"user_a"` to `"user_b"` -> `PERMISSION_DENIED`.
10. **Timestamp Spoofing**: Create `/bots/b1` with backdated `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
11. **Unbounded Array Exhaustion**: Update `aiAllowedPlayers` with 50 entries (> 30 max) -> `PERMISSION_DENIED`.
12. **Orphaned Log Injection**: Create `/bots/nonexistent/logs/l1` or log under another user's bot -> `PERMISSION_DENIED`.
