# Live verification checklist (to run by someone with access)

This session cannot reach asryo.com or the Railway hosts (network proxy returns 403). Nothing below has been verified against the live site.

## Access
- [ ] asryo.com loads over HTTPS with a valid certificate.
- [ ] `https://asryo-web-production.up.railway.app/` serves the same build as `main`.
- [ ] `/api/health` (or equivalent) responds.
- [ ] Vercel proxy: `/api/*` reaches Railway; nothing else is served by Vercel unexpectedly.

## Pages
- [ ] Homepage: hero, featured concepts, no prices shown while ordering is closed.
- [ ] `/shop`, `/product` pages, `/policies.html`, `/about.html`: load and show "not yet open" status where expected.
- [ ] `/design-archive.html`: concept-only disclosure visible.
- [ ] `robots.txt` and `sitemap.xml` return 200 and reference `https://asryo.com`.

## Security headers
- [ ] HSTS, X-Content-Type-Options, frame protections and CSP present on HTML responses.
- [ ] Admin routes return 401/redirect when unauthenticated.

## Commerce gates (must remain closed)
- [ ] `STORE_READY` is unset or false.
- [ ] No product is purchasable.
- [ ] Razorpay and Shiprocket live endpoints refuse action without approval flags.

## Email
- [ ] Early-access confirmation and unsubscribe flows work only with `RESEND_API_KEY` and `MAIL_FROM` set, using a test mailbox.

## Performance and SEO (after access)
- [ ] Measure homepage LCP and total transfer on mobile.
- [ ] Confirm canonical URLs point at the production origin.
