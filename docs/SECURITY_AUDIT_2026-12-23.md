# Repository security and confidentiality audit (23 Dec 2026)

Scope: all branches and full history of `aryannkalwar/asryo-commerce` (main plus 30+ remote branches), current tree, and deploy snapshots. Method: path search across history, pattern scans for keys and tokens, email/phone/GSTIN/PAN scans, large-blob search, and manual review of supplier-related documents.

## Findings

| # | Finding | Where | Severity | Status |
|---|---|---|---|---|
| 1 | Named third-party garment suppliers, listing URLs and advertised per-piece prices in an internal sourcing document | `docs/sourcing-research-and-sample-gates-2026-11-09.md` (current main, public repo) | High for confidentiality | Open. Needs a decision: move out of the repo or make the repo private (see visibility plan). Not removed in this pass. |
| 2 | Shree Vasstram (an external competitor catalogue) referenced in README and catalogue descriptions across many historical commits | README and `data/catalog.json` history | Medium | Current tree cleaned (catalogue wording removed on staging). History still contains it. Rewriting history needs approval. |
| 3 | Internal deploy snapshots list Vercel source file names and content hashes | `deploy/snapshots/*.json`, `deploy/vercel-studio-route.json` | Low | Open. Not secrets, but internal infrastructure detail. |
| 4 | Cost and finance defaults are illustrative and labelled as examples | `public/finance.js`, `public/finance.html` | Low | Acceptable: labelled "examples for modelling". |
| 5 | Feature branches with unmerged work, some with descriptive names about sourcing or migration | remote branches (e.g. `migration/render-hosting`, `cloudflare-free-hosting-migration`) | Low | Review before making the repo private. |

## Checked and clear

- No committed `.env`, private keys, AWS keys, Razorpay live keys, Resend keys or OpenAI keys in any commit. Pattern matches were synthetic test values such as `rzp_test_synthetic`.
- `.gitignore` excludes `.env`, `.env.*` (except the example), SQLite files and logs.
- Email addresses in tracked files all use reserved `example.test` or `example.invalid` domains.
- Phone-like numbers in `deploy/snapshots` are git object hashes, not phone numbers.
- No GSTIN or PAN patterns in tracked files or history.
- No real customer, order or payment data files in the repository. Customer records live in the SQLite volume outside the repo.
- Largest historical blobs are `deploy/feedback/worker.mjs` revisions (about 1 MB, bundled code), not binary business records.

## Actions taken in this pass
- None that change history or visibility. Catalogue wording was cleaned earlier on `staging`.

## Recommended before any visibility change
1. Decide whether finding 1 moves out of the repo or stays under a private repo.
2. Decide whether history rewrite (findings 2 and 3) is acceptable. This is destructive and needs your approval.
3. Confirm no deployment depends on public GitHub access. See `docs/REPOSITORY_PRIVATISATION_PLAN.md`.
