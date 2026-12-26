# Deployment status — 27 December 2026

Owner approved publishing PR #36 in this conversation. Approval remains valid; it is not the blocker.

Status: blocked before production deployment. The live Worker remains version 55 (`485e3e99-5085-4a23-a4e5-74edb8895d1a`) at 100% traffic. No D1 migration was applied, no customer record was created or altered, and the PR was not merged.

The latest uploaded, undeployed version 56 lacks `ASRYO_HD_ASSETS`. Cloudflare rejects creation of a release with the required assets binding (HTTP 400, error 10305: `Cannot use an assets binding without assets.`). Both the legacy `keep_assets` upload and the version-specific binding-inheritance API were checked. Binding inheritance alone does not retain the asset bundle; specifying the old routing configuration does not resolve it.

Required input: the complete original static-assets directory or the original asset-upload manifest for version 55. It must include all original paths, hashes and sizes; do not reconstruct a partial manifest from visible pages or delete version 56 to make version 55 latest. Neither the repository branches nor the searched saved files yielded the manifest.

Once supplied, submit that full manifest to the assets-upload-session endpoint, upload any missing original bytes, and attach the completion token to a new non-deployed version. Then verify all bindings/assets, apply the tested additive schema, switch traffic and run the live checks. Keep version 55 available for rollback. No further production approval is required for the already approved changes.

Tested code: PR head `70223b60ffc6769aacd4d7124b664063cca0c3a4`. Visual preview: https://asryo-review-20261227.aryanjaiswal7379.workers.dev/ (signup intentionally disabled there).
