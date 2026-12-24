// Files the backend serves itself on Cloudflare. "raw:" imports are inlined by build-backend-worker.mjs.
import dashboard from 'raw:../public/admin-dashboard.html';
import dashboardJs from 'raw:../public/admin-dashboard.js';
import operations from 'raw:../public/operations-admin.html';
import operationsJs from 'raw:../public/operations-admin.js';
import commerce from 'raw:../public/commerce-admin.html';
import commerceJs from 'raw:../public/commerce-admin.js';
import storeCss from 'raw:../public/store.css';
import store from 'raw:../public/store.html';
import storeJs from 'raw:../public/store.js';

const HTML = 'text/html; charset=utf-8', JS = 'text/javascript; charset=utf-8';
export const PAGES = {
  '/admin-dashboard': [HTML, dashboard], '/admin-dashboard.js': [JS, dashboardJs],
  '/operations-admin': [HTML, operations], '/operations-admin.js': [JS, operationsJs],
  '/commerce-admin': [HTML, commerce], '/commerce-admin.js': [JS, commerceJs],
  '/store.css': ['text/css; charset=utf-8', storeCss], '/store.js': [JS, storeJs], '/store.html': [HTML, store],
};
