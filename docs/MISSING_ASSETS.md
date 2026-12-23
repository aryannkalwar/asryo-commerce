# Missing design images: recovery investigation (23 Dec 2026)

29 image files referenced by `design-archive.html` and `raven-collection.html` are not in this repository or in any commit on any branch. Source paths and their origin are recorded below. No design record was deleted, and no unrelated image was substituted.

## Investigated
1. **Local disk:** searched the whole filesystem for `asryo-archive-*` and `asryo-raven-*-concept*`. No copies found.
2. **Git history:** searched all fetched branches and all commits. No commit contains these files.
3. **Vercel production deployment `dpl_DrTbm8nQWG7rmUrLvAzYEDDSoKUj` (project `asryo-vercel-storefront`):** the file list contains all 29 files under `src/assets/`, with file IDs. This is the only place in connected systems where they exist.
   - Downloading through the Vercel file-contents tool returned only about 2 KB per file (truncated), so the files cannot be reconstructed from it.
   - Fetching the public URL through the Vercel URL-fetch tool returned the bytes as text, which corrupted binary content (about 71,000 replacement characters for an approximately 172 KB file). The original bytes cannot be recovered that way.
4. **Railway:** no tool in this session reads Railway storage. Not checked.
5. **Storage backups:** the offsite backup code is in the repo, but no backup bucket is accessible from this session. Not checked.

## Status
- **Unrecoverable from this session.** The bytes exist on the Vercel deployment, but no connected tool returns them intact.

## How to recover
- Download each file from the Vercel dashboard for deployment `dpl_DrTbm8nQWG7rmUrLvAzYEDDSoKUj` under `src/assets/`, or use `vercel` CLI with the project's credentials.
- Or send the original design files from the designer's source folder.
- Then commit them under `public/assets/` with their original names. Reference paths are already correct.

## Files affected (29)
abstract-streetwear, additional-ten-concepts, beyond-ordinary-lookbook, beyond-ordinary-showcase, blue-gold-splash, cap-collection, cosmic-streetwear, gym-001, h01-front-back, hoodie-ten-concepts, lionheart, monochrome-hoodie, performance-gloves, performance, raven-board, raven-lace-board, raven-lace-showcase, ravenwing, shadowbound-samurai, sky-blue-abstract, speed-division, streetwear-studies, tee-lookbook-001, ten-print-concepts, ten-style-fashion, tracksuit-core, tracksuit-manufacturing (all `asryo-archive-*.webp`), plus `asryo-raven-hoodie-concept.webp` and `asryo-raven-lace-hoodie-concept.webp`.
