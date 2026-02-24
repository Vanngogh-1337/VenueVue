# The White Glove Protocol

**VenueVue Quality Assurance & State Integrity Framework**

**Created:** February 24, 2026
**Classification:** Internal — Engineering Standards
**Owner-Invoked:** This protocol is triggered manually by the project owner. It is never run automatically.

---

## Purpose

We built a glass house. Every change must be verified not to crack the glass.

The White Glove Protocol is a deeply intensive verification process designed to prevent state drift, ensure compliance integrity, and confirm that VenueVue's 26 business invariants remain unbroken after any change that affects core objects, categories, or invariants.

---

## When to Invoke

Invoke the White Glove Protocol when:

- Before any publish/deployment to production
- After any change that touches authentication, payments, minor safety, or privacy
- After any change to the database schema or business logic
- After any change to CronOps jobs or background processes
- When state drift is a concern
- When returning to the project after a break
- Anytime confidence in system integrity is needed

**How to invoke:** Tell the agent: *"Run White Glove"*

---

## Mission Statement Anchor

Every verification begins and ends with the mission:

> **VenueVue: Where Your Night Comes Alive.**
>
> We exist because the best moments in life happen in person — but the courage to start them often doesn't. VenueVue is the bridge between being in the same room and being in the same conversation.
>
> We transform every venue into a living, breathing social network. When you walk into a bar, a concert, a coffee shop, or a rooftop party, VenueVue shows you who else is there, who wants to connect, and who shares your vibe. Through beacons, stories, and real-time presence, we give people something technology rarely provides: the confidence to say hello.
>
> **Our Principles:**
>
> - **Presence over profiles.** What you're doing right now matters more than your follower count.
> - **Safety by default.** Private accounts, anti-stalking guards, minor protections, and moderation aren't features — they're foundations.
> - **Amplify, don't replace.** We don't compete with the real world. We make it richer.
> - **Every venue is a community.** From the local dive bar to the stadium, every space deserves tools to bring its people together.
>
> We're not building another social network. We're building the social layer for physical spaces — and we won't stop until every night out is one worth remembering.

---

## Methodology Origin

This protocol was derived from the development methodology used in the February 2026 hardening sprint:

### Phase 1 — Assessment & Documentation
Audit the entire platform. Identify failure points, security gaps, and compliance boundaries. Produce the infrastructure assessment as the source of truth.

### Phase 2 — Hardening the Foundation
Systematically close every identified gap: security headers, CORS, body limits, crash handlers, webhook idempotency, transaction safety, audit logging, timeout enforcement, rate limiting.

### Phase 3 — Compliance Layer
Triple-review all minor safety policies. Ensure every restriction is enforced server-side, not just in the UI. Test bypass vectors (alternate field names, missing fields, direct API calls).

### Phase 4 — Feature Parity
Verify that mobile and web surfaces have equivalent functionality and safety gates.

### Phase 5 — Verification
Run multi-tier E2E test suites. Fix any bugs found. Re-test until clean.

### Phase 6 — State Lock
Update all documentation. Run architect review. Publish. Verify deployment logs. Confirm desired state.

---

## The 6 Layers

### Layer 1 — Invariant Gate

Before evaluating any change, identify which of the 26 business invariants it touches.

- If it touches **zero** invariants → proceed with standard development
- If it touches **1+ invariants** → the full White Glove Protocol activates

The 26 invariants are listed in Section 10 of `docs/INFRASTRUCTURE_ASSESSMENT.md` and in `docs/invariants.json`.

### Layer 2 — Impact Trace

Map the blast radius of the change:

- Which API endpoints are affected?
- Which database tables are modified?
- Which CronOps jobs interact with the affected data?
- Does the change cross a compliance boundary? (minor safety, payments, auth, privacy)

### Layer 3 — Server-Side Verification

Confirm all guards are enforced at the API level, not just in the UI:

- [ ] `checkMinorRestrictions()` covers all minor-related endpoints
- [ ] `db.transaction()` wraps all money/inventory movements
- [ ] Idempotency keys protect retryable actions (boost, follow, gift-send, webhooks)
- [ ] Rate limiting is active on auth endpoints (login, register, password reset)
- [ ] Helmet, CORS, and body size limits are applied globally
- [ ] Admin endpoints require `requireAuth` + `requireAdmin` middleware
- [ ] Banned users cannot log in
- [ ] DOB is required for registration and under-13 is rejected

### Layer 4 — E2E Regression Suite

Run the 3-tier test battery:

**Tier 1: Auth + Profile + Store** (core user flow)
- Login with valid credentials
- Profile page loads with user data
- Store page loads with products
- Settings page accessible

**Tier 2: Inbox + Gifts + Following + Explore** (social features)
- Inbox loads without error
- Gift catalog accessible
- Following page renders
- Explore page shows content

**Tier 3: COPPA + Admin + Access Control** (compliance + security)
- Under-13 registration rejected (both `dob` and `dateOfBirth` fields)
- Missing DOB registration rejected
- Valid adult registration succeeds
- Non-admin blocked from admin endpoints
- Admin can access admin dashboard
- Minor user flagged with `isMinor: true`

Any failure in any tier **blocks publishing**.

### Layer 5 — Deployment Log Audit

After publish, check production logs:

- [ ] No ERROR or FATAL entries (excluding known CronOps startup warnings)
- [ ] CronOps missed executions are settling, not escalating
- [ ] No unhandled rejections or uncaught exceptions
- [ ] No authentication failures from system accounts
- [ ] Stale session warnings limited to initial startup only

### Layer 6 — Desired State Confirmation

Final verification against the mission:

- [ ] The 26 business invariants are intact (verified by pass/fail scorecard)
- [ ] The mission statement principles are reflected in system behavior
- [ ] Documentation (`replit.md`, `INFRASTRUCTURE_ASSESSMENT.md`) is current
- [ ] Published checkpoint matches the verified development state

---

## The 26 Business Invariants

These rules must never break. They are the load-bearing walls of the glass house.

| # | Invariant | Category |
|---|-----------|----------|
| 1 | Blocked users never appear in beacon discovery | Safety |
| 2 | Minors cannot access dating mode | COPPA |
| 3 | Romance gifts blocked for minor accounts | COPPA |
| 4 | Gift transactions always debit sender wallet | Payments |
| 5 | Match creation requires mutual likes | Social |
| 6 | Private profiles visible only to matches/followers | Privacy |
| 7 | Story privacy enforced: public/followers/mutuals/private | Privacy |
| 8 | Username uniqueness enforced case-insensitively | Auth |
| 9 | Check-in creates recently-met records | Social |
| 10 | Read receipts are in-thread only (no HUD) | Messaging |
| 11 | Notification preferences respected for notification creation | Notifications |
| 12 | Banned users cannot log in | Auth |
| 13 | Users under 13 cannot register | COPPA |
| 14 | Minor accounts require guardian consent before using features | COPPA |
| 15 | Minor curfew: beacon/message/story blocked 10PM-6AM | COPPA |
| 16 | Venue chat messages reset at 4AM epoch | Messaging |
| 17 | Only venue owners/managers can modify venue ops | Authorization |
| 18 | Admin endpoints require isAdmin flag on user | Authorization |
| 19 | Follow requests required when user profile is private | Privacy |
| 20 | Wallet balance cannot go negative on purchase | Payments |
| 21 | Boost expiry enforced by CronOps job | Commerce |
| 22 | Stories auto-expire after 24 hours | Content |
| 23 | Check-in visibility respects user privacy settings | Privacy |
| 24 | DM reactions limited to safe emoji set | Safety |
| 25 | Idempotency keys prevent duplicate purchases | Payments |
| 26 | Email uniqueness enforced at registration | Auth |

---

## Scorecard Format

When the White Glove Protocol is executed, the output is a scorecard:

```
╔══════════════════════════════════════════════╗
║         WHITE GLOVE PROTOCOL REPORT          ║
║            VenueVue State Integrity          ║
╠══════════════════════════════════════════════╣
║ Date:        [timestamp]                     ║
║ Triggered:   [owner-invoked]                 ║
║ Environment: [development/production]        ║
╠══════════════════════════════════════════════╣
║ LAYER 1 - Invariant Gate      [PASS/FAIL]   ║
║ LAYER 2 - Impact Trace        [PASS/FAIL]   ║
║ LAYER 3 - Server-Side Guards  [PASS/FAIL]   ║
║ LAYER 4 - E2E Regression      [PASS/FAIL]   ║
║ LAYER 5 - Deployment Logs     [PASS/FAIL]   ║
║ LAYER 6 - Desired State       [PASS/FAIL]   ║
╠══════════════════════════════════════════════╣
║ OVERALL VERDICT:              [PASS/FAIL]   ║
╚══════════════════════════════════════════════╝
```

---

## Reference Files

- `docs/INFRASTRUCTURE_ASSESSMENT.md` — Full 468-line infrastructure audit
- `docs/invariants.json` — Machine-readable 26 business invariants
- `scripts/white-glove.ts` — On-demand verification script
- `replit.md` — Project memory and architecture reference

---

*This protocol is a living document. Update it as new invariants are added or existing ones evolve.*
