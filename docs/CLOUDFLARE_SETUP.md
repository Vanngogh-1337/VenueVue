# VenueVue — Cloudflare CDN & WAF Setup Guide

**Date:** February 24, 2026  
**Version:** 1.0  
**Audience:** DevOps / Infrastructure Engineers

---

## Prerequisites

- A registered domain name (e.g. `venuevue.app`)
- A Cloudflare account (Free plan works; Pro recommended for production)
- Access to your domain registrar's DNS settings
- VenueVue deployed and accessible at its current origin (e.g. Replit deployment URL)

---

## 1. DNS Configuration

### 1.1 Add Your Domain to Cloudflare

1. Log in to [dash.cloudflare.com](https://dash.cloudflare.com)
2. Click **Add a site** and enter your domain
3. Select a plan (Free or Pro)
4. Cloudflare will scan existing DNS records

### 1.2 Update Nameservers

At your domain registrar, replace the existing nameservers with the two Cloudflare nameservers provided (e.g. `aria.ns.cloudflare.com`, `chad.ns.cloudflare.com`). Propagation takes up to 24 hours.

### 1.3 Create DNS Records

| Type  | Name            | Content                              | Proxy | TTL  |
|-------|-----------------|--------------------------------------|-------|------|
| CNAME | `@`             | `<your-replit-deployment>.replit.app` | ☁️ Proxied | Auto |
| CNAME | `www`           | `<your-replit-deployment>.replit.app` | ☁️ Proxied | Auto |

> **Important:** The orange cloud (Proxied) must be enabled for CDN and WAF to take effect. If the cloud is grey (DNS Only), traffic bypasses Cloudflare entirely.

---

## 2. SSL/TLS Configuration

Navigate to **SSL/TLS** in the Cloudflare dashboard.

### 2.1 SSL Mode

Set SSL mode to **Full (Strict)**.

| Mode | Description | Recommended |
|------|-------------|-------------|
| Off | No encryption | Never |
| Flexible | Cloudflare → Origin is HTTP | No (insecure) |
| Full | Encrypts, but doesn't validate origin cert | No |
| **Full (Strict)** | Encrypts and validates origin cert | **Yes** |

Replit deployments serve HTTPS with valid certificates, so Full (Strict) works out of the box.

### 2.2 Additional SSL Settings

| Setting | Value | Why |
|---------|-------|-----|
| Always Use HTTPS | On | Redirects all HTTP requests to HTTPS |
| Minimum TLS Version | TLS 1.2 | Drops insecure TLS 1.0/1.1 connections |
| HSTS | Enable with `max-age=31536000`, `includeSubDomains` | Tells browsers to always use HTTPS |
| Automatic HTTPS Rewrites | On | Fixes mixed-content issues in served HTML |

---

## 3. Caching Rules

### 3.1 Default Caching Behavior

Cloudflare caches static assets by file extension automatically (`.js`, `.css`, `.png`, `.jpg`, `.woff2`, etc.). API responses (`/api/*`) are **not cached** by default because they return `application/json`.

### 3.2 Cache Rules (Cloudflare Dashboard → Caching → Cache Rules)

Create the following rules in order:

#### Rule 1: Bypass Cache for API Routes

| Field | Value |
|-------|-------|
| Name | Bypass API cache |
| When | URI Path starts with `/api/` |
| Then | Bypass cache |

This ensures all API endpoints always hit the origin server.

#### Rule 2: Bypass Cache for Auth/Session Routes

| Field | Value |
|-------|-------|
| Name | Bypass auth cache |
| When | URI Path starts with `/api/auth/` OR Cookie contains `connect.sid` AND URI Path starts with `/api/` |
| Then | Bypass cache |

#### Rule 3: Cache Media/Uploads Aggressively

| Field | Value |
|-------|-------|
| Name | Cache media assets |
| When | URI Path starts with `/uploads/` OR URI Path starts with `/images/` OR URI Path starts with `/venue-photos/` |
| Then | Cache, Edge TTL = 1 month (2592000s), Browser TTL = 1 week (604800s) |

#### Rule 4: Cache Static Frontend Assets

| Field | Value |
|-------|-------|
| Name | Cache frontend assets |
| When | URI Path starts with `/assets/` |
| Then | Cache, Edge TTL = 1 year (31536000s), Browser TTL = 1 year |

Vite fingerprints built assets with content hashes, so long TTLs are safe.

### 3.3 Browser Cache TTL Recommendations

| Asset Type | Browser TTL | Edge TTL | Rationale |
|-----------|-------------|----------|-----------|
| `/assets/*` (JS/CSS bundles) | 1 year | 1 year | Content-hashed filenames |
| `/uploads/*` (user media) | 1 week | 1 month | Rarely changes after upload |
| `/images/*`, `/venue-photos/*` | 1 week | 1 month | Static venue imagery |
| `/api/*` | No cache | No cache | Dynamic data |
| HTML pages (index.html) | No cache | 4 hours | Must serve latest SPA shell |

---

## 4. Page Rules (Legacy) / Redirect Rules

If using Page Rules instead of the newer Cache Rules:

| Priority | URL Pattern | Setting |
|----------|------------|---------|
| 1 | `*venuevue.app/api/*` | Cache Level: Bypass |
| 2 | `*venuevue.app/uploads/*` | Cache Level: Cache Everything, Edge TTL: 1 month |
| 3 | `*venuevue.app/assets/*` | Cache Level: Cache Everything, Edge TTL: 1 year |

---

## 5. Security Settings

### 5.1 WAF (Web Application Firewall)

Navigate to **Security → WAF**.

| Setting | Value | Why |
|---------|-------|-----|
| Security Level | Medium | Blocks clearly malicious traffic without false positives |
| Challenge Passage | 30 minutes | Users who pass a challenge aren't re-challenged for 30 min |
| Browser Integrity Check | On | Blocks requests with missing or unusual user-agents |

### 5.2 Managed Rulesets

Enable the following managed rulesets:

- **Cloudflare Managed Ruleset** — Broad protection against OWASP Top 10
- **Cloudflare OWASP Core Ruleset** — Additional SQL injection, XSS, and RCE rules

### 5.3 Rate Limiting Rules

Create rate limiting rules to complement the application-level rate limiter:

| Rule Name | Expression | Rate | Action |
|-----------|-----------|------|--------|
| Login brute force | URI Path eq `/api/auth/login` AND Method eq `POST` | 10 requests / minute per IP | Block for 10 minutes |
| Registration spam | URI Path eq `/api/auth/register` AND Method eq `POST` | 5 requests / minute per IP | Block for 30 minutes |
| API global limit | URI Path starts with `/api/` | 300 requests / minute per IP | Challenge |

### 5.4 Bot Management

| Setting | Value |
|---------|-------|
| Bot Fight Mode | On |
| Super Bot Fight Mode (Pro) | Likely automated → Challenge, Verified bots → Allow |

### 5.5 DDoS Protection

Cloudflare's L3/L4 DDoS protection is always on. For L7:

| Setting | Value |
|---------|-------|
| HTTP DDoS Attack Protection | On (default) |
| Sensitivity | Medium |

---

## 6. Performance Settings

### 6.1 Speed Optimizations

Navigate to **Speed → Optimization**.

| Setting | Value | Notes |
|---------|-------|-------|
| Auto Minify (JS/CSS/HTML) | Off | Vite already minifies; double-minification can break source maps |
| Brotli Compression | On | Better compression than gzip for text assets |
| Early Hints | On | Sends `103 Early Hints` for faster resource loading |
| HTTP/2 | On (default) | Multiplexed connections |
| HTTP/3 (QUIC) | On | Faster connection establishment on mobile |

### 6.2 Image Optimization (Pro Plan)

| Setting | Value |
|---------|-------|
| Polish | Lossless or Lossy (choose based on quality needs) |
| WebP Conversion | On |
| Mirage | On (optimizes image loading on mobile) |

---

## 7. Origin Server Configuration

### 7.1 Cloudflare IP Detection (Already Implemented)

The VenueVue backend already reads the `CF-Connecting-IP` header to detect real client IPs behind Cloudflare. This is implemented in `server/routes.ts`:

```typescript
app.set('trust proxy', 1);

app.use((req, _res, next) => {
  const cfIp = req.headers['cf-connecting-ip'];
  if (cfIp && typeof cfIp === 'string') {
    (req as any)._realIp = cfIp;
  }
  next();
});
```

No additional code changes are required.

### 7.2 Verify Cloudflare Integration

After enabling Cloudflare, verify the setup:

```bash
# Check that Cloudflare headers are present
curl -I https://venuevue.app/

# Look for these headers in the response:
# cf-ray: <hex>-<colo>
# cf-cache-status: HIT/MISS/DYNAMIC
# server: cloudflare
```

### 7.3 Restrict Origin to Cloudflare IPs Only (Recommended)

To prevent attackers from bypassing Cloudflare by hitting the origin directly, restrict inbound traffic to Cloudflare's IP ranges. Cloudflare publishes its IP ranges at:

- IPv4: https://www.cloudflare.com/ips-v4
- IPv6: https://www.cloudflare.com/ips-v6

If deploying on infrastructure with firewall rules (not Replit), add these as the only allowed source IPs for ports 80/443.

---

## 8. Monitoring & Analytics

### 8.1 Cloudflare Analytics

Navigate to **Analytics & Logs** to monitor:

- **Requests:** Total, cached vs uncached, by country
- **Bandwidth:** Total served, bandwidth saved by cache
- **Threats:** Blocked attacks, challenged visitors
- **Performance:** Average response time, cache hit ratio

### 8.2 Cache Hit Ratio Target

Aim for **>80% cache hit ratio** on static assets. If below 60%, review cache rules and ensure media paths are covered.

### 8.3 Useful Diagnostic Headers

When debugging caching issues, check these response headers:

| Header | Values | Meaning |
|--------|--------|---------|
| `cf-cache-status` | `HIT` | Served from Cloudflare edge cache |
| `cf-cache-status` | `MISS` | Fetched from origin, now cached |
| `cf-cache-status` | `DYNAMIC` | Not cacheable (API responses) |
| `cf-cache-status` | `BYPASS` | Cache rule explicitly bypassed |
| `cf-ray` | `<hex>-<colo>` | Unique request ID and edge datacenter |
| `age` | `<seconds>` | How long the asset has been cached |

---

## 9. Recommended Cloudflare Plan

| Feature | Free | Pro ($20/mo) | Business ($200/mo) |
|---------|------|-------------|-------------------|
| CDN & DDoS | ✅ | ✅ | ✅ |
| WAF Managed Rules | ❌ | ✅ | ✅ |
| Image Optimization | ❌ | ✅ | ✅ |
| Rate Limiting Rules | 1 rule | 10 rules | 50 rules |
| Bot Management | Basic | Super Bot Fight | Advanced |
| Custom Cache Rules | 10 | 25 | 50 |
| Analytics Retention | 24 hours | 72 hours | 30 days |

**Recommendation:** Start with **Free** for development/staging. Use **Pro** ($20/month) for production — the WAF managed rulesets and image optimization justify the cost.

---

## 10. Go-Live Checklist

- [ ] Domain added to Cloudflare
- [ ] Nameservers updated at registrar
- [ ] DNS records created with orange cloud (Proxied)
- [ ] SSL mode set to Full (Strict)
- [ ] Always Use HTTPS enabled
- [ ] HSTS enabled
- [ ] Cache rules configured (API bypass, media cache, static asset cache)
- [ ] WAF managed rulesets enabled (Pro plan)
- [ ] Rate limiting rules created for login/register
- [ ] Bot Fight Mode enabled
- [ ] Brotli compression enabled
- [ ] HTTP/3 enabled
- [ ] Verified `cf-ray` header appears in responses
- [ ] Verified `cf-cache-status: HIT` on static assets
- [ ] Verified API routes return `cf-cache-status: DYNAMIC` or `BYPASS`
- [ ] Application logs show real client IPs via `CF-Connecting-IP`
