# Mika AI — Supabase Authentication & Configuration Guide

No production Supabase Auth settings were changed automatically. Use this checklist when configuring the Supabase Dashboard for launch.

## 1. Redirect URLs (`Authentication → URL Configuration`)
- **Site URL:** `https://<your-production-domain>`
- **Additional Redirect URLs:**
  - `https://<your-production-domain>/auth/callback`
  - `https://<your-production-domain>/reset-password`
  - `http://localhost:3000/auth/callback` (local development)
  - `http://localhost:3000/reset-password` (local development)

## 2. Email Authentication, Verification & Password Recovery
- Application routes implemented and verified:
  - Signup/Login/Password Reset request: [LoginCard.tsx](file:///d:/mika-ai/src/components/auth/LoginCard.tsx)
  - PKCE Code Exchange Callback: [app/auth/callback/route.ts](file:///d:/mika-ai/app/auth/callback/route.ts)
  - Password Recovery Update UI: [app/reset-password/page.tsx](file:///d:/mika-ai/app/reset-password/page.tsx)
- Confirm in `Authentication → Providers → Email`:
  - `Confirm email`: Enabled for production (prevents fake account registration).
  - Password Reset email template preserves `{{ .ConfirmationURL }}` pointing cleanly through `/auth/callback?next=/reset-password`.

## 3. Leaked Password Protection (`Authentication → Password Security`)
- Enable **Prevent use of leaked passwords (HaveIBeenPwned)** to clear the Supabase Security Advisor `auth_leaked_password_protection` warning.
- Keep minimum password length >= `8` (matching Zod validation in `LoginCard.tsx` and `/reset-password`).

## 4. Google OAuth (`Authentication → Providers → Google`)
1. Create an OAuth 2.0 Client ID in Google Cloud Console (`Web application`).
2. Add Authorized JavaScript Origin: `https://<your-production-domain>` (plus `http://localhost:3000` if testing locally).
3. Add Authorized Redirect URI: `https://ppytyvmaswvvhsxtpwqd.supabase.co/auth/v1/callback`.
4. Copy Client ID & Client Secret into Supabase `Authentication → Providers → Google` and toggle **Enable Sign in with Google**.
5. **Post-Setup Verification:** Click **Continue with Google** on `/login` in a fresh browser incognito window and confirm redirect returns cleanly to `/auth/callback` → `/dashboard` (creating a `student_profiles` row automatically).

## 5. Custom SMTP (`Authentication → SMTP Settings`)
Default Supabase shared email has strict hourly rate limits (~2–4 emails/hr). Before launch:
1. Configure a transactional SMTP provider (Resend, AWS SES, or Postmark) with SPF/DKIM/DMARC verified on your custom domain.
2. Enable **Custom SMTP** in Supabase Auth Settings using your provider's host, port (`587` or `465`), sender email (`no-reply@yourdomain.com`), and API key.
3. **Post-Setup Verification:** Trigger **Forgot Password** on `/login`, click the link from your inbox to confirm PKCE exchange lands on `/reset-password`, update password, and sign in with the new password.

## 6. Chrome 375px / 768px Physical Browser Check (When Ready)
If Google Chrome remote debugging is closed during automation:
1. Open Chrome and visit `chrome://inspect/#remote-debugging`, then enable **Discover USB / Remote debugging** (or launch Chrome with `--remote-debugging-port`).
2. Run `npm run start` locally and inspect `/`, `/features`, `/pricing`, `/login`, `/try-mika`, and `/boards/cbse/classes/1/subjects/mathematics/chapters/shapes-and-space` at `375x812` and `768x1024` in Chrome DevTools Device Toolbar (`scrollWidth <= innerWidth`, clickable mobile nav, classroom quiz controls).
