import {withOwner} from './owner.mjs';
import base from './release-entry.mjs';
import {withAccess} from './access.mjs';
// Featured product previews are public; owner and other access controls remain active.
export default withOwner(withAccess(base, []));
