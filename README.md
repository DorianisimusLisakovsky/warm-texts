# Warm Texts

An app that sends you warm, iMessage-style texts from someone who cares: a partner, a mom, a best friend, or your future self.
The person is an AI, and the app always says so.

## Status

Steps 1–4: chat, personas, real AI replies with memory, scheduled texts with push notifications.

## Preview

Every push to `main` runs **Actions → Test and deploy preview**, which type-checks the code and publishes the app to
`https://<your-username>.github.io/warm-texts/`. Open that link on your iPhone in Safari, then Share → Add to Home Screen.

## Roadmap

1. ✅ Chat screen and persona settings
2. ✅ Real AI replies (server function, API key never in the app)
3. ✅ Personas: tone, language, writing style
4. ✅ Scheduled good morning texts and push notifications (web push)
5. ✅ Memory ("how did the exam go?")
6. Safety: crisis message with helpline, report button
7. Subscriptions and App Store release (built by GitHub Actions with EAS)

## How it fits together

- `App.tsx`, `src/`: the app (Expo / React Native, also runs on the web)
- `supabase/functions/api`: the server; talks to Claude, keeps memory notes, sends push
- `supabase/migrations`: database tables
- `.github/workflows`:
  - **Test and deploy preview**: type-check, build, publish to GitHub Pages
  - **Deploy server**: database + server function to Supabase
  - **Scheduled texts**: every 15 minutes, sends texts that are due

## Settings in GitHub (Settings → Secrets and variables → Actions)

Secrets: `GEMINI_API_KEY` (free) or `ANTHROPIC_API_KEY` (Claude, used when set), `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `CRON_SECRET`
Variable: `SUPABASE_PROJECT_REF`
