# Mika AI - Current Build Update

This package is a cleaned and connected build of the current Mika AI project.

## Main improvements

- Homepage navigation now has real destinations.
- Added responsive mobile navigation.
- Homepage Watch Demo now scrolls to the classroom preview.
- Feature cards now open feature detail pages.
- Added `/features` and `/features/[slug]`.
- Added `/onboarding` for board, class and teaching-language selection.
- First-time login now routes to onboarding; returning users go to the dashboard.
- Homepage curriculum cards now open `/boards`.
- Dashboard links no longer point to the deleted `/classes` route.
- Dashboard logout now signs out through Supabase and clears local learning preferences.
- CBSE class selection clearly marks Class 6 as available and other classes as coming soon instead of sending students to broken routes.
- Non-CBSE board selections now show a coming-soon message instead of silently logging to the console.
- Replaced dead `href="#"` footer links with real routes.
- Added simple About, Contact, Help, Privacy, Terms and Pricing pages.
- Removed the obsolete `import-curriculum` package script because the old importer files/data were deleted from the project.

## Current product flow

Homepage
-> Login / Signup
-> Onboarding
-> Dashboard or Class 6 curriculum
-> Subject
-> Chapter
-> Topic
-> Mika classroom

The 3D Mika avatar remains replaceable so the model being created by the external 3D work can be plugged into the existing avatar/classroom architecture later.

## Before committing to GitHub

Run:

```powershell
npm install
npm run build
git status
git add .
git commit -m "Connect Mika AI learning flow and clean project"
git push origin main
```

Do not commit `.env.local` or other secrets.
