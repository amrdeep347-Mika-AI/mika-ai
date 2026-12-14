# Mika AI — Deployment & Operations Guide

## 1. Hosting Comparison (Cost & Next.js 16 Compatibility)

| Option | Monthly Price (2026) | Next.js 16 + `proxy.ts` Fit | Pros | Tradeoffs / Notes |
| --- | --- | --- | --- | --- |
| **Vercel Hobby** (Free Beta / Non-Commercial Only) | **$0 / mo** | Native 1st-party support (`next build --webpack`, Proxy Middleware, auto SSL) | Zero setup, instant GitHub previews, edge CDN | Strictly **non-commercial** per Vercel terms; hard caps pause app if exceeded |
| **Vercel Pro** *(Recommended Commercial Host)* | **$20 / mo** per seat (+ metered overages above 1 TB egress / 10M edge reqs) | Native 1st-party support | Commercial-compliant, auto HTTPS/DNS, isolated preview deployments, rollback in 1 click | Serverless execution requires shared Redis/Upstash if multi-region rate limiting is needed |
| **Railway** (Hobby / Pro Persistent Node Container) | **$5 / mo** (Hobby, incl. $5 credit) or **$20 / mo** (Pro, incl. $20 credit) | Full `next start` Docker/Nixpacks support | Single persistent container preserves in-memory `rateLimit.ts` & AI telemetry automatically; auto SSL | Less built-in global edge caching for static assets than Vercel |
| **Supabase Free vs Pro** *(Database & Auth)* | **$0 / mo** (Free) vs **$25 / mo** (Pro) | Required backend (Postgres 17 + Auth + PostgREST) | Free includes 500 MB DB / 50k MAU; **Pro** adds 8 GB DB, 100k MAU, 250 GB egress, **daily automated backups**, and **no 7-day inactivity pause** | Free tier auto-pauses after 7 days inactivity — upgrade to **Pro ($25/mo)** before launch |

**Recommendation:** Use **Vercel Pro ($20/mo) + Supabase Pro ($25/mo)** for commercial production (or Railway Hobby `$5/mo` during closed alpha/testing before commercial sales).

---

## 2. Estimated Monthly Operating Costs (With Explicit Assumptions)

*Pricing basis checked 2026-12-13: Gemini 2.5 Flash at **$0.30 / 1M input tokens** and **$2.50 / 1M output tokens**; Supabase Pro **$25/mo**; Vercel Pro **$20/mo**.*

| Launch Stage | Traffic Assumptions | Infra (`Host + DB`) | AI (`Gemini 2.5 Flash`) | Transactional Email / Monitoring | Total Estimate |
| --- | --- | --- | --- | --- | --- |
| **Private Beta / Owner Testing** | ≤ 50 testers, heavy lesson cache reuse | **$0–$5 / mo** (Vercel Hobby non-commercial or Railway $5 + Supabase Free) | **~$1–$3 / mo** (~500 new cached lessons + 2k student chats) | **$0 / mo** (Resend free tier + `/api/health`) | **~$1 – $8 / mo** |
| **Commercial Launch (1,000 MAU)** | ~1,000 active students/mo; ~1,500 cached topic lessons (~1.5k input + ~2.5k output tokens/lesson); ~15,000 follow-up Q&A chats (~600 in / ~250 out tokens) | **$45 / mo** (Vercel Pro $20 + Supabase Pro $25) | **~$24 / mo** (`~$12.50` lessons [90% cache hit after initial buildout drops recurring lesson cost under $3/mo] + `~$12` chats) | **$0 – $20 / mo** (Resend Pro / Sentry free-or-starter) | **~$65 – $90 / mo** |
| **Growth (5,000 MAU)** | ~5,000 MAU; ~95% lesson cache hit rate; ~75,000 Q&A/quiz calls | **$55 – $75 / mo** (Vercel Pro + Supabase Pro + Upstash Redis ~$10–$20 for distributed rate limiting) | **~$60 – $75 / mo** (chat/quiz tokens scale linearly while cached lessons stay reusable at $0 AI cost) | **$20 – $30 / mo** (Custom SMTP + Sentry error alerts) | **~$135 – $180 / mo** |

---

## 3. Environment Variables Required (Production)
Configure via [`.env.example`](file:///d:/mika-ai/.env.example) (never commit `.env.local`):
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase publishable/anon key
- `SUPABASE_SERVICE_ROLE_KEY` — Server-only admin key
- `GEMINI_API_KEY` — Server-only Google Gemini API key
- `DEMO_SESSION_SECRET` — Dedicated 32+ char random secret for HMAC demo session cookies
- `NEXT_PUBLIC_SITE_URL` — Canonical HTTPS URL (e.g. `https://mikaai.in`) for `sitemap.xml` & `robots.txt`
- `BILLING_WEBHOOK_SECRET` — Leave unset until payment gateway is approved

---

## 4. Build, Domain, SSL & Monitoring Checklist
1. **Build Verification:** Run `npm ci && npm run lint && npx tsc --noEmit && npm run build` (`package.json` uses `next build --webpack` for Windows/Linux stability).
2. **Custom Domain & SSL:** Point A/CNAME DNS records on your registrar to your host (`Vercel` / `Railway`); SSL certificates provision automatically via Let's Encrypt.
3. **Database Migrations (Approval-Gated Order):**
   - Already Applied: `20261212` (`20261213170031`), `20261213` (`20261213170300`)
   - Pending Security Hardening: [20261214_phase2_least_privilege_hardening.sql](file:///d:/mika-ai/supabase/migrations/20261214_phase2_least_privilege_hardening.sql)
   - Pending Verified NCERT Classes 1–12 Dataset: [20261216_ncert_classes_1_to_12_curriculum.sql](file:///d:/mika-ai/supabase/seed/20261216_ncert_classes_1_to_12_curriculum.sql)
   - Pending Billing Schema (Only when enabling payments): [20261215_phase3_subscriptions_readiness.sql](file:///d:/mika-ai/supabase/migrations/20261215_phase3_subscriptions_readiness.sql)
   - Rollbacks exist in exact reverse order (never skip steps).
4. **Health & Uptime Monitoring:** Monitor `GET /api/health` every 60 seconds (`200 { status: "ok" }`, `503` if degraded). Connect BetterStack/UptimeRobot + Sentry for client/server exception alerts.
5. **Backups & Recovery:** Enable daily backups + Point-in-Time Recovery (PITR) on Supabase Pro before opening student signups.
6. **Multi-Instance Rate Limiting:** Swap in-memory storage in `src/lib/security/rateLimit.ts` for Redis/Upstash before scaling horizontally across multiple serverless instances.

---

## 5. Final Pre-Launch Go / No-Go Deployment Checklist

1. **Database Stage (Owner-Approved Only):**
   - [ ] Execute `20261214_phase2_least_privilege_hardening.sql` in Supabase SQL Editor and re-check Supabase Security & Performance Advisors (`0` critical `TRUNCATE`/initplan/function findings).
   - [ ] Execute `20261216_ncert_classes_1_to_12_curriculum.sql` and verify post-merge counts (`63 subjects, 689 chapters, 772 topics` across `12 classes`, `42 lessons` unchanged).
2. **Supabase Auth & Email:**
   - [ ] Enable Leaked Password Protection.
   - [ ] Configure Custom SMTP and test signup verification + `/reset-password` email link delivery end-to-end.
   - [ ] Configure production Site URL, Redirect URLs (`/auth/callback`, `/reset-password`), and Google OAuth credentials (then verify OAuth login round-trip).
3. **Host, Secrets & Monitoring:**
   - [ ] Provision production environment variables matching `.env.example` (never reuse dev secrets; generate dedicated `DEMO_SESSION_SECRET`).
   - [ ] Deploy Next.js build (`npm run build`), bind custom HTTPS domain, and verify `GET /api/health` returns `200 { status: "ok" }`.
   - [ ] Connect uptime monitoring + error alerting and verify Supabase Pro daily backups / PITR are active.
4. **Post-Deploy QA Sign-Off:**
   - [ ] Test desktop + physical mobile browser (`375px` & `768px`) across Classes 1, 2, 6, 10, and 12 (including lesson cache hits, Hindi/English toggle, Web Speech, quiz persistence, and logout).
   - [ ] Keep `BILLING_ENABLED=false` until legal counsel signs off on Privacy/Terms/Refund Policy and payment gateway webhook credentials are verified in sandbox.
