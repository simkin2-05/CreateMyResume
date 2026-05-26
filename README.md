# CreateMyResume

CreateMyResume is a Next.js prototype for an AI-powered CV tailoring and PDF
generator. It implements the core workflow described in BRD-CVGEN-001:

- Upload and replace a persistent PDF/DOCX CV.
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
