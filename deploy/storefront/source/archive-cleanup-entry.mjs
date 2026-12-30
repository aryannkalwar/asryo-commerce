// Bypass the retired Punah archive extension, including its sitemap injection.
// Retain the existing owner controls and all scheduled work.
import live from './gated-entry.mjs';
import { withArchiveRetirement } from './archive-retirement.mjs';
export default withArchiveRetirement(live);
