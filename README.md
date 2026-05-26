# CreateMyResume

CreateMyResume is a Next.js prototype for an AI-powered CV tailoring and PDF
generator. It implements the core workflow described in BRD-CVGEN-001:

- Upload and replace a persistent PDF/DOCX CV.
- Sign in with Google, Apple, LinkedIn, Facebook, or a verified email/password
  account.
- Store extracted CV content encrypted at rest.
- Submit a public job vacancy URL for scraping and structured fact extraction.
- Compare vacancy requirements against the stored CV and produce a match score.
- Show an actionable mismatch report when the score is below threshold.
- Generate and download an ATS-friendly tailored PDF when the score is high
  enough.
- Record processing events and errors in an internal audit log.

## Getting started

```bash
npm install
npm run dev
```

Open `http://localhost:3000` and upload a CV before submitting a vacancy URL.

## Configuration

| Variable | Description | Default |
| --- | --- | --- |
| `CV_ENCRYPTION_KEY` | Key material used to derive the AES-256-GCM storage key. Set this in production. | Development-only fallback |
| `CV_DATA_DIRECTORY` | Runtime directory for encrypted CVs, generated PDFs, and audit logs. | `.data` |
| `MIN_MATCH_SCORE_THRESHOLD` | Minimum percentage required before a tailored CV PDF is generated. | `60` |
| `RESEND_API_KEY` | Optional API key used to send email verification links. Without it, links are written to `.data/auth/email-outbox.jsonl` for local development. | Not set |
| `AUTH_EMAIL_FROM` | Sender address for verification emails when `RESEND_API_KEY` is configured. | `noreply@createmyresume.local` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth credentials. | Not set |
| `APPLE_CLIENT_ID` / `APPLE_CLIENT_SECRET` | Apple OAuth credentials. | Not set |
| `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET` | LinkedIn OAuth credentials. | Not set |
| `FACEBOOK_CLIENT_ID` / `FACEBOOK_CLIENT_SECRET` | Facebook OAuth credentials. | Not set |

OAuth redirect URLs use this pattern:

```text
https://your-domain.example/api/auth/oauth/{provider}/callback
```

For local email/password development, open `.data/auth/email-outbox.jsonl`
after registration and visit the verification URL written there.

## Scripts

```bash
npm run lint
npm test
npm run build
```

## Notes

This repository currently contains a local prototype implementation. Production
hardening should add authenticated identity provider integration, managed
encrypted blob storage, antivirus scanning, a headless browser scraping fallback,
and a contracted AI provider implementation behind the existing service
boundaries.
