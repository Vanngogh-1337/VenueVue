# VenueVue Infrastructure Assessment Report

**Date:** February 24, 2026  
**Version:** 1.0  
**Classification:** Internal — Strategic Planning  
**Prepared by:** VenueVue Engineering

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [System Overview](#2-system-overview)
3. [Failure Analysis — Processes Most Likely to Fail](#3-failure-analysis)
4. [Security Gap Assessment](#4-security-gap-assessment)
5. [Infrastructure Redundancy Needs](#5-infrastructure-redundancy-needs)
6. [99% Uptime Financial Model](#6-99-uptime-financial-model)
7. [Competitive Technology Gap Analysis](#7-competitive-technology-gap-analysis)
8. [Actionable Gap Closure Roadmap](#8-actionable-gap-closure-roadmap)
9. [Mission Statement](#9-mission-statement)
10. [Business Invariants](#10-business-invariants)
11. [Function Map Summary](#11-function-map-summary)
12. [Appendix: Recommended Technology Stack Upgrades](#appendix)

---

## 1. Executive Summary

VenueVue is a social presence platform with **444 API endpoints**, **68 CronOps maintenance jobs**, **20+ functional modules**, and **26 documented business invariants**. The platform serves real-time social interaction at physical venues through beaconing, matching, messaging, stories, gifts, and venue operations.

This assessment identifies **8 critical failure points**, **10 security gaps**, **7 high-priority technology gaps** versus market leaders (Instagram, TikTok, Snapchat), and provides a financial model for achieving 99.9% uptime at scale.

**Key Finding:** VenueVue's feature set is comprehensive and competitive at the product level. The primary gaps are in infrastructure resilience (single-instance architecture, in-memory state, no CDN) and operational maturity (monitoring, transaction safety, rate limiting durability). These are solvable with targeted investments estimated at $275–725/month.

---

## 2. System Overview

### Architecture

| Component | Technology | Status |
|-----------|-----------|--------|
| Frontend (Web) | React + Vite + Tailwind + shadcn/ui | Production |
| Frontend (Mobile) | React Native + Expo (Expo Go) | Scaffold — needs feature parity |
| Backend | Node.js + Express | Production |
| Database | PostgreSQL (Neon) + Drizzle ORM | Production |
| Real-time | Supabase Realtime Broadcast | Production |
| Payments | Stripe (Checkout + Webhooks) | Production |
| Media Storage | Supabase Storage | Production |
| Push Notifications | VAPID Web Push | Production |
| Scheduling | node-cron (CronOps) | Production (68 jobs) |
| AI | OpenAI (menu import) | Production |
| Auth | Session-based (express-session) | Production |

### Scale Metrics

- **API Endpoints:** 444 registered routes
- **Database Tables:** 50+ tables across auth, social, commerce, venues, and media
- **CronOps Jobs:** 68 scheduled maintenance tasks
- **Modules:** 20+ functional modules (auth, profile, social, beacon, dating, messaging, notifications, stories, gifts, store, venues, venue_ops, admin, media, map, events, moderation, support, payments, badges, venue_boosts, guardian, interactions, search)

---

## 3. Failure Analysis — Processes Most Likely to Fail

### CRITICAL TIER (Will fail under production load)

#### 3.1 Presence Heartbeats (Beacon System)
- **What:** The entire social discovery engine depends on knowing who's "near" whom. Clients send PUT/POST to `/api/presence/heartbeat` on intervals. Server writes to `presence_sessions` and caches in memory.
- **Failure Mode 1 — Server Restart:** In-memory cache is wiped on every deploy. All users appear "offline" for 30-60 seconds until their next heartbeat fires.
- **Failure Mode 2 — Supabase Limits:** Supabase free tier caps at 200 concurrent realtime connections. At 500+ active users, presence broadcasts silently drop.
- **Failure Mode 3 — Browser API Unreliability:** `sendBeacon` on page close is unreliable on iOS Safari and older Android. Users appear "online" long after leaving.
- **Failure Mode 4 — No Spatial Indexing:** Beacon discover does Haversine math in SQL. At 10K+ presence rows, every discover call becomes a full table scan with trigonometric calculations.
- **Impact:** Core feature (discovery) becomes slow and unreliable. Users see stale presence data. Trust in "who's nearby" erodes.
- **Fix:** Redis-backed presence cache, PostGIS spatial indexing, configurable heartbeat TTL, graceful presence degradation.

#### 3.2 Stripe Webhook Fulfillment
- **What:** When users buy coins, credits, boosts, pro badges, or venue incentives, Stripe sends a webhook. Our handler processes it synchronously in a single Express request.
- **Failure Mode 1 — Duplicate Fulfillment:** Stripe retries failed webhooks up to 3 times over 72 hours. If the handler throws on first attempt but succeeds on retry, user gets double coins/boosts.
- **Failure Mode 2 — No Event Deduplication:** No `processed_webhook_events` table. The same event ID can be processed multiple times.
- **Failure Mode 3 — Blocking Main Thread:** A slow webhook handler blocks all other API requests on that Node.js instance.
- **Impact:** Financial integrity compromised. Users could receive double products or lose payments without fulfillment.
- **Fix:** Add `processed_webhook_events` table, deduplicate by event ID, wrap fulfillment in database transactions, move to background queue.

#### 3.3 Media Uploads & Signed URLs
- **What:** Stories, profile pictures, venue media all go through Supabase Storage with signed URLs.
- **Failure Mode 1 — URL Expiry:** Signed URLs expire. Media resolver refreshes them client-side, but server should pre-sign with longer TTLs or use a CDN.
- **Failure Mode 2 — No Resumable Uploads:** If a user's connection drops mid-upload (50MB video at 80%), they start over. No chunked upload support.
- **Failure Mode 3 — No Virus Scanning:** Uploads are moderated after the fact, not at upload time.
- **Failure Mode 4 — Orphaned Records:** Failed uploads leave database records pointing to non-existent files. The `media_anomaly_logger` CronOps job detects these but doesn't clean them.
- **Impact:** Users see broken images, lose upload progress, and expired media appears as empty thumbnails.
- **Fix:** CDN (Cloudflare), longer-lived signed URLs, chunked/resumable uploads, upload-time content scanning.

#### 3.4 Gift & Purchase Transactions (Wallet Double-Spend)
- **What:** Wallet debit, gift creation, and notification creation happen as separate sequential queries — not atomic.
- **Failure Mode:** Two concurrent gift sends both read "100 credits" balance, both pass the check, both debit — leaving wallet at -100 credits.
- **Affected Operations:** Gift send, store purchase, boost activation, badge purchase.
- **Impact:** Financial loss, negative wallet balances, trust erosion.
- **Fix:** Wrap all wallet operations in PostgreSQL transactions with `SELECT ... FOR UPDATE` row-level locks.

#### 3.5 CronOps Scheduler (68 Jobs)
- **What:** All 68 jobs run in the same Node.js process as the web server.
- **Failure Mode 1 — Hung Jobs:** If a job hangs processing a corrupt video, it holds its slot indefinitely.
- **Failure Mode 2 — No Timeout:** A job running 30+ minutes blocks the next scheduled execution.
- **Failure Mode 3 — No Distributed Locking:** Only `store_selfheal` uses `pg_advisory_lock`. The other 67 jobs assume single-instance execution. Scaling to 2+ servers = double execution.
- **Failure Mode 4 — HealthGuard Already Alarming:** Reports `cron_jobs_stale(3)` — 3 jobs haven't completed recently. Currently "expected/non-critical" but it's a leading indicator.
- **Impact:** Maintenance tasks fail silently, expired content stays visible, media never gets thumbnails, wallet reconciliation misses discrepancies.
- **Fix:** Job timeout enforcement (5 min max), pg_advisory_lock on all jobs, dead letter queue for failed jobs.

### HIGH TIER (Will cause user-facing issues)

#### 3.6 Rate Limiter
- **What:** In-memory Map with IP+path key. Resets on every server restart.
- **Failure Mode:** Attackers wait for deploy/restart, then get fresh rate limit budget. Credential stuffing becomes easy.
- **Impact:** Brute-force attacks on login, spam registrations, password reset abuse.
- **Fix:** Redis-backed sliding window rate limiting (persists across restarts).

#### 3.7 Session Store
- **What:** Express sessions stored in memory. Lost on every restart/deploy.
- **Failure Mode:** All active users get logged out on every code deployment.
- **Impact:** Users mid-activity lose their session. At 1,000 active sessions = 1,000 people seeing unexpected login screen.
- **Fix:** PostgreSQL-backed session store (connect-pg-simple) or Redis.

#### 3.8 Notification Broadcasting
- **What:** Supabase Realtime Broadcast for live notifications. No guaranteed delivery, no offline queuing.
- **Failure Mode:** If user's phone is in airplane mode when a gift arrives, they never see the theatrical overlay. No retry mechanism.
- **Impact:** Users miss real-time notifications, gift/match overlays never trigger.
- **Fix:** Firebase Cloud Messaging (FCM) for guaranteed delivery, offline notification queue.

### MEDIUM TIER

| Process | Failure Mode | Fix |
|---------|-------------|-----|
| Story auto-expiry | CronOps job stalls → expired stories stay visible | Job timeout + health check |
| Moderation worker | Single-instance polling, no dead letter queue | BullMQ background queue |
| Google Calendar OAuth | Token refresh fails silently, no retry | Exponential backoff retry |
| Venue search | SQL ILIKE with no index → slow at scale | Full-text search index or Meilisearch |

---

## 4. Security Gap Assessment

### CRITICAL

| Gap | Risk | Mitigation |
|-----|------|------------|
| **No CSRF Protection** | Any website can make authenticated requests (gift sends, DMs, account deletion) on behalf of logged-in users. `sameSite: 'none'` in production removes browser protection. | Add double-submit CSRF tokens or custom header validation |
| **No Helmet** | No security headers: no XSS protection, no clickjacking prevention, no HSTS, no Content-Security-Policy | Install and configure helmet middleware |
| **No Request Body Size Limits** | Attackers can POST 500MB JSON payloads to exhaust server memory | express.json({ limit: '1mb' }) on API routes, higher for uploads |

### HIGH

| Gap | Risk | Mitigation |
|-----|------|------------|
| **Admin Endpoint Exposure** | Only `isAdmin` flag check. No 2FA, no IP allowlist, no session elevation for destructive actions | Add admin audit trail, IP logging, require re-authentication for destructive actions |
| **In-Memory Session Store** | All sessions lost on restart. No session enumeration protection. | PostgreSQL or Redis session store |
| **No Webhook Event Deduplication** | Stripe webhook retries can cause double-fulfillment of purchases | `processed_webhook_events` table with event ID dedup |

### MEDIUM

| Gap | Risk | Mitigation |
|-----|------|------------|
| **No Password Complexity Requirements** | Users can set "123" as password | Enforce minimum 8 chars, mixed case, number |
| **No Login Activity Monitoring** | No detection of suspicious logins from new devices/locations | Log login IP + user-agent, alert on anomalies |
| **sql Template Literal Audit Needed** | Potential SQL injection if user input flows into `sql\`...\`` without parameterization | Audit all `sql` template usages |
| **No Data Encryption at Rest** | User DMs, location data, financial data stored as plaintext | Application-level encryption for sensitive fields |

---

## 5. Infrastructure Redundancy Needs

### Current State: Single Point of Failure Architecture

```
[User] → [Single Express Process] → [Neon PostgreSQL]
                ↓                          ↓
         [In-Memory Cache]         [Supabase Storage]
         [In-Memory Sessions]      [Supabase Realtime]
         [In-Memory Rate Limits]   [Stripe Webhooks]
         [68 CronOps Jobs]
```

### Target State: Redundant Architecture

```
[User] → [Cloudflare CDN/WAF] → [Load Balancer] → [Express Instance 1]
                                                  → [Express Instance 2]
                                                        ↓
                                          [Redis Cluster]          [Neon PostgreSQL]
                                          - Sessions              - Primary + Read Replica
                                          - Rate Limits           - Connection Pooling
                                          - Presence Cache        - pg_advisory_locks
                                          - BullMQ Job Queue
                                                        ↓
                                          [Sentry]     [Supabase]    [Stripe]
                                          - Error       - Storage     - Payments
                                            tracking    - Realtime    - Webhooks
```

### What Needs Redundancy (Priority Order)

1. **Session Store** → PostgreSQL or Redis (prevent logout on deploy)
2. **Rate Limiting** → Redis-backed (persist across restarts)
3. **Wallet Transactions** → Database transactions with row locks
4. **Webhook Processing** → Idempotency table + background queue
5. **CronOps Jobs** → Distributed locks + timeout enforcement
6. **Presence Cache** → Redis (survive restarts)
7. **Media Delivery** → CDN (reduce latency, prevent URL expiry issues)
8. **Error Tracking** → Sentry (replace console.log with structured error capture)

---

## 6. 99% Uptime Financial Model

### Uptime Tiers

| Target | Allowed Downtime/Month | What's Required | Estimated Cost |
|--------|----------------------|-----------------|---------------|
| 99% | 7.3 hours | Basic monitoring, single server, auto-restart | $50-100/mo |
| 99.9% | 43 minutes | Load balancer, health checks, Redis, CDN, monitoring | $275-725/mo |
| 99.99% | 4.3 minutes | Multi-region, DB replicas, dedicated ops team, on-call | $2,000-5,000/mo |

### Current Monthly Infrastructure Cost

| Service | Cost | Notes |
|---------|------|-------|
| Replit Hosting | ~$25-50 | Single instance |
| Neon PostgreSQL | Free tier | Limited connections |
| Supabase | Free tier | 200 realtime connections, 1GB storage |
| Stripe | 2.9% + $0.30/txn | Per transaction |
| **Total** | **~$50-100/mo** | |

### Target: 99.9% Uptime Infrastructure

| Service | Monthly Cost | Purpose |
|---------|-------------|---------|
| Dedicated Hosting (auto-scaling) | $100-300 | Reliable uptime, no cold starts |
| Neon Pro (read replicas) | $69-200 | Database redundancy, read scaling |
| Redis (Upstash/Railway) | $10-50 | Sessions, rate limits, caching, job queue |
| Cloudflare Pro (CDN + WAF) | $20-50 | Content delivery, DDoS protection, security |
| Supabase Pro | $25 | 8GB bandwidth, 500 realtime connections |
| Sentry (error tracking) | $26-50 | Structured error capture, alerting |
| UptimeRobot Pro | $7-14 | External uptime monitoring |
| Firebase (FCM - push) | Free | Guaranteed push notification delivery |
| **Total** | **$275-725/mo** | |

### Revenue Model to Sustain 99.9%

At $5 average revenue per paying user (boost purchases, coin packs, credit packs):
- **Break-even:** 55-145 paying users/month
- **Comfortable margin:** 200+ paying users/month

At $20/month venue subscription:
- **Break-even:** 14-36 venue subscriptions
- **Comfortable margin:** 50+ venue subscriptions

### Per-User Cost Comparison (Annual)

| Platform | Cost/User/Year | Key Cost Drivers |
|----------|---------------|-----------------|
| Instagram | ~$0.50 | CDN, Reels processing, ML recommendations |
| TikTok | ~$1.00 | Video transcoding, recommendation engine |
| Snapchat | ~$2.00 | Ephemeral storage, AR processing, Maps |
| **VenueVue (target)** | **~$0.30-0.80** | Presence tracking, media storage, real-time |

---

## 7. Competitive Technology Gap Analysis

### Technology Comparison Matrix

| Technology | Instagram | TikTok | Snapchat | VenueVue | Gap Level |
|-----------|-----------|--------|----------|----------|-----------|
| **CDN** | Fastly/Akamai | BytePlus (self-built) | Google Cloud CDN | None | CRITICAL |
| **Message Queue** | RabbitMQ/Kafka | Kafka | Google Pub/Sub | None (sync only) | CRITICAL |
| **Real-time** | Custom MQTT (500M+ conn) | Custom WebSocket | Custom protocol (QUIC) | Supabase Realtime (3rd party, 200 conn limit) | HIGH |
| **Search** | Elasticsearch | Elasticsearch | Custom | SQL ILIKE (no fuzzy, no typo tolerance) | HIGH |
| **Recommendation Engine** | ML (PyTorch, collaborative filtering) | Proprietary (most advanced in consumer tech) | ML (contact graph + location) | None (proximity only) | HIGH |
| **Video Processing** | Multi-format pipeline (HLS/DASH, adaptive bitrate) | Custom + CDN (real-time effects) | Custom + AR lens processing | Single ffmpeg call (no transcoding) | HIGH |
| **Geospatial** | PostGIS/H3 hexagonal indexing | Proprietary | Google S2 cells | Haversine SQL (full table scan) | HIGH |
| **Push Notifications** | FCM + APNs (guaranteed delivery) | FCM + APNs + Custom | FCM + APNs | VAPID Web Push only (no iOS <16.4) | MEDIUM |
| **Auth** | OAuth2 + 2FA + Passkeys + Login Activity | Phone + SSO + 2FA + Device Trust | Phone + 2FA + Friend Recovery | Session cookies only | MEDIUM |
| **Caching** | Redis/Memcached clusters | Redis/Taishan (custom) | Memcached | In-memory (lost on restart) | MEDIUM |
| **Observability** | Datadog/Thanos (full-stack) | Grafana/Prometheus | Custom | Console.log + basic HealthGuard | MEDIUM |
| **A/B Testing** | Internal platform (millions of tests) | Internal platform | Internal | Feature flags (manual toggling) | LOW |
| **i18n** | 50+ languages | 40+ languages | 20+ languages | 20 languages (lazy loading, RTL) | LOW |
| **Content Moderation** | AI + human review (thousands of moderators) | AI + human review | AI + human review | Automated + admin queue (pluggable provider) | LOW |

### What VenueVue Does BETTER Than Competitors

| Feature | VenueVue Advantage | Competitor Equivalent |
|---------|-------------------|----------------------|
| **Venue-Specific Social** | Purpose-built for physical venue interaction | None — competitors are general-purpose |
| **Beacon Discovery** | Real-time "who's near me" with proximity scoring | Instagram has no equivalent; Snapchat Snap Map is passive |
| **Check-In Culture** | Rich check-in with status, mood, social tags | Swarm/Foursquare (legacy), Facebook Places (deprecated) |
| **Venue Operations** | Full ops suite: tables, orders, reservations, menus | No competitor offers this |
| **Glass Tablet OS Design** | Unique glassmorphism + neon aesthetic | All competitors use flat design |
| **Youth Safety** | COPPA-compliant with guardian consent, curfews, content gates | Competitors add safety as afterthought |
| **Multi-Mode Beaconing** | Social/Dating/Business/Academic modes | No competitor offers mode-based discovery |

---

## 8. Actionable Gap Closure Roadmap

### Phase 1: Immediate (This Sprint) — Cost: $0

| Action | Impact | Effort |
|--------|--------|--------|
| Add Helmet security headers | Eliminates clickjacking, XSS, MIME sniffing | 1 hour |
| Add CORS whitelist | Prevents cross-origin attacks | 30 min |
| Add body size limits | Prevents memory exhaustion | 30 min |
| Wrap wallet ops in DB transactions | Prevents double-spend | 2 hours |
| Add webhook idempotency table | Prevents duplicate fulfillment | 2 hours |
| Add global crash handlers | Prevents full process death | 1 hour |
| Add CronOps job timeouts | Prevents hung job cascading | 2 hours |
| Add admin audit logging | Creates accountability trail | 2 hours |

### Phase 2: Short-Term (Next 2-4 Weeks) — Cost: $50-100/mo

| Action | Impact | Monthly Cost |
|--------|--------|-------------|
| Add Redis (Upstash) | Sessions persist, rate limits survive restarts, presence cache | $10-30 |
| Add Cloudflare (free → pro) | CDN for media, WAF for security, DDoS protection | $0-20 |
| Add Sentry | Structured error tracking with stack traces | $26 |
| Add FCM | Guaranteed push notifications on all platforms | $0 |
| PostGIS spatial index | Beacon discovery at scale | $0 (Neon supports it) |

### Phase 3: Medium-Term (1-3 Months) — Cost: $100-300/mo

| Action | Impact | Monthly Cost |
|--------|--------|-------------|
| Meilisearch or Algolia | Typo-tolerant, ranked search | $0-50 |
| BullMQ via Redis | Background job processing for webhooks, media, notifications | $0 (uses Redis) |
| Video transcoding pipeline | Adaptive bitrate, multiple resolutions, automated thumbnails | $0 (ffmpeg already available) |
| Database connection pooling | Handle concurrent load without connection exhaustion | $0 (configure PgBouncer on Neon) |
| TOTP-based 2FA | Two-factor authentication for all users | $0 |

### Phase 4: Long-Term (3-6 Months) — Cost: $200-500/mo

| Action | Impact | Monthly Cost |
|--------|--------|-------------|
| Recommendation engine (simple collaborative filtering) | "People you might like" beyond proximity | $0-50 (ML hosting) |
| Multi-instance deployment with load balancer | True horizontal scaling | $100-300 |
| Database read replicas | Read scaling, failover | $69-200 |
| Login activity monitoring + anomaly detection | Suspicious login alerts | $0 |

---

## 9. Mission Statement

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

## 10. Business Invariants (26 Rules That Must Never Break)

These are the non-negotiable rules enforced across all 444 endpoints:

1. Blocked users never appear in beacon discovery
2. Minors cannot access dating mode
3. Romance gifts blocked for minor accounts
4. Gift transactions always debit sender wallet
5. Match creation requires mutual likes
6. Private profiles visible only to matches/followers
7. Story privacy enforced: public/followers/mutuals/private
8. Username uniqueness enforced case-insensitively
9. Check-in creates recently-met records
10. Read receipts are in-thread only (no HUD)
11. Notification preferences respected for notification creation
12. Banned users cannot log in
13. Users under 13 cannot register
14. Minor accounts require guardian consent before using features
15. Minor curfew: beacon/message/story blocked 10PM-6AM
16. Venue chat messages reset at 4AM epoch
17. Only venue owners/managers can modify venue ops (tables, orders, menus)
18. Admin endpoints require isAdmin flag on user
19. Follow requests required when user profile is private
20. Wallet balance cannot go negative on purchase
21. Boost expiry enforced by CronOps job
22. Stories auto-expire after 24 hours
23. Check-in visibility respects user privacy settings (everyone/followers/mutuals/nobody)
24. DM reactions limited to safe emoji set
25. Idempotency keys prevent duplicate purchases
26. Email uniqueness enforced at registration

---

## 11. Function Map Summary

**Full function map:** `docs/qa/function-map.json`

### Module Overview

| Module | Endpoints | Key Functions |
|--------|----------|--------------|
| auth | 11 | Login, register, password reset, session management |
| profile | 8 | Profile CRUD, privacy settings, username validation |
| social | 13 | Follow/unfollow, block/unblock, report, follow requests |
| beacon | 8 | Discovery, presence heartbeats, location updates |
| dating | 4 | Like, match, match threads, match check |
| messaging | 14 | DMs, conversations, message requests, reactions, typing, venue chat |
| notifications | 8 | Notifications CRUD, push subscriptions, preferences |
| stories | 8 | Story CRUD, privacy, reactions, replies |
| gifts | 4 | Gift catalog, send, received, sent |
| store | 8 | Wallet, store items, purchases, boosts |
| venues | 11 | Venue CRUD, check-in, QR codes, venue users |
| venue_ops | 16 | Tables, orders, reservations, menus, bulletins |
| admin | 19 | User management, analytics, CronOps, emergency controls, flags |
| media | 13 | Uploads, profile pictures, venue media, media status |
| map | 6 | Map display, city search, place resolution |
| events | 8 | Events CRUD, RSVPs, event search |
| moderation | 9 | Moderation queue, actions, bulk operations, reports |
| support | 8 | Support tickets, replies, admin management |
| payments | 11 | Stripe checkout, portal, products, prices, pro badges |
| badges | 8 | Badge CRUD, badge case, venue badges |
| venue_boosts | 6 | Boost packages, venue boost management |
| guardian | 3 | Guardian consent request, verification, status |
| interactions | 2 | Wave, say-hi |
| search | 3 | User search, venue search, event search |

**Total: 200+ documented endpoints across 24 modules**

---

## Appendix: Recommended Technology Stack Upgrades {#appendix}

### Immediate (Free)
- **helmet** — Security headers middleware
- **express-rate-limit** + Redis store — Durable rate limiting
- **PostGIS** — Geospatial indexing (already available on Neon)
- **connect-pg-simple** — PostgreSQL session store

### Short-Term ($50-100/mo)
- **Upstash Redis** — Sessions, caching, rate limits, BullMQ
- **Cloudflare** — CDN, WAF, DDoS protection
- **Sentry** — Error tracking and performance monitoring
- **Firebase Cloud Messaging** — Guaranteed push notifications

### Medium-Term ($100-300/mo)
- **Meilisearch** — Full-text search with typo tolerance
- **BullMQ** — Background job processing
- **ffmpeg pipeline** — Multi-resolution video transcoding
- **speakeasy** — TOTP-based 2FA

### Long-Term ($200-500/mo)
- **TensorFlow.js / Python ML service** — Recommendation engine
- **PgBouncer** — Database connection pooling
- **Multi-region deployment** — Geographical redundancy

---

*This document should be reviewed quarterly and updated as infrastructure evolves.*

*Next review date: May 2026*
