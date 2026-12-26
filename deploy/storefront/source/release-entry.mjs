// Keep the original legacy chain; all unchanged modules are verified by baseline-v55.json.
import base from './signature-gallery-entry.mjs';
import { makeHandler } from './site-handler.mjs';
export { makeHandler, localImages, RELEASE_ID } from './site-handler.mjs';
export default makeHandler(base);
