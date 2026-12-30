# Aryan Jaiswal name-search visibility

Prepared 31 December 2026 (Asia/Kolkata).

## Verified baseline

- Google Search Console property: `https://asryo.com/`, verified owner access.
- Founder URL: `https://asryo.com/founder`; inspection verdict PASS, Submitted and indexed, indexing allowed, successful mobile crawl on 28 December 2026 at 21:28:39 UTC. Google-selected and declared canonical agree.
- In the signed-in Google browser, the name plus ASRYO query identified the founder; the name-only first results page showed other people. This is a personalized observation, not a universal rank measurement.
- Production Worker baseline: v71 `f4cd0370-c7f9-4cae-b921-aec9b5131db9`; 59 modules, six existing bindings and the existing static asset collection.

## Change

- Founder page uses ProfilePage and Person structured data with the confirmed personal LinkedIn URL, an ASRYO relationship and the same stable person ID used on the homepage.
- Founder copy names Lucknow, describes the existing apparel sourcing/product-development work and links visibly to the personal LinkedIn profile.
- Homepage story and shared footer link the full name to the founder page.
- Sitemap records substantive homepage and founder updates dated 31 December 2026.
- No portrait, employment, qualifications, awards or independent media mentions were invented.

## Validation and publication

- `npm run check:storefront`: 28 passed, zero failed; includes founder identity consistency and visible homepage/footer link checks.
- Syntax checks and `git diff --check` passed.
- Candidate v72: `549d4853-1cde-4c8f-9be0-b12fd1d91196`.
- Four production modules changed: `seo.mjs`, `pages.mjs`, `home.mjs`, `site-frame.mjs`. All other downloaded module bodies were checked against the current baseline before candidate upload.
- The candidate inherits the existing six bindings and keeps the existing asset bundle and runtime settings.
- Rollback target: v71 `f4cd0370-c7f9-4cae-b921-aec9b5131db9`.
- The repository branch also retains the already-live public featured-preview entry from local commit `82b952f53de5db361fca2ac7847c9a3ec3c6a154`; that file is not changed in this production upload.

This file records a prepared release. Live deployment and sitemap submission are recorded in the follow-up verification file after completion. Ranking changes and Google recrawling remain outside the deployer's control.
