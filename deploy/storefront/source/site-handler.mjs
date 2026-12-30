// Release layer over the v53 storefront. In order: commerce requests (only with the backend bound),
// information pages, the homepage (home.mjs), archive images and the typeface from KV, then the v53
// pages with the shared header, footer and theme. Unknown markup is served as it is.
import { renderPolicy, pageShell } from './policy-pages.mjs';
import { interestAPI } from './interest-api.mjs';
import { INTEREST_FORM, INTEREST_STYLE, INTEREST_SCRIPT, withdrawalPage, verificationPage } from './interest-ui.mjs';
import { commerce } from './commerce-gate.mjs';
import { FRAMED_PATHS, frameHtml } from './store-frame.mjs';
import { HOME } from './home.mjs';
import { isPage, framePage, hideInterestForm } from './page-frame.mjs';
import { ownPage, calmVote, calmPolicies } from './pages.mjs';
import { redrawFirstTen } from './first-ten.mjs';
import { plainWording, reword } from './wording.mjs';
import { optimiseHead, sitemapResponse } from './seo.mjs';

export const RELEASE_ID = 'mobile-shopping-20261229';

const VERCEL = 'https://asryo-vercel-storefront.vercel.app';
const ARCHIVE_IMAGE = /^\/assets\/(asryo-(?:archive-[a-z0-9-]+|ten-[a-z-]+|rail-[a-z0-9-]+|raven-hoodie-concept|raven-lace-hoodie-concept)\.webp|archivo-wdth-v1\.woff2)$/;
export const localImages = text => text
  .replaceAll(`<link rel="preconnect" href="${VERCEL}">`, '')
  .replaceAll(`${VERCEL}/assets/`, '/assets/');

async function archiveImage(req, env, path) {
  const name = env?.ARCHIVE_IMAGES && path.match(ARCHIVE_IMAGE)?.[1];
  if (!name) return null;
  const body = await env.ARCHIVE_IMAGES.get(name, 'stream');
  return body && new Response(req.method === 'HEAD' ? null : body, { headers: {
    'content-type': name.endsWith('.woff2') ? 'font/woff2' : 'image/webp', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
}

const html = (page, req) => new Response(req.method === 'HEAD' ? null : page, { headers: {
  'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache, must-revalidate',
  'x-asryo-release': RELEASE_ID,
  'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'SAMEORIGIN' } });

export function makeHandler(inner) {
  return {
    async fetch(req, env, ctx) {
      const u = new URL(req.url);
      if (u.hostname === 'asryo.com') { const interest = await interestAPI(req, env); if (interest) return interest; }
      if (u.hostname === 'asryo.com' && ['GET', 'HEAD'].includes(req.method)) {
        const path = u.pathname.replace(/\/$/, '') || '/';
        if (path === '/assets/aryan-jaiswal-founder-v1.jpg') return new Response(null, { status: 410, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
        if (path === '/sitemap.xml') return sitemapResponse(req);
        if (path === '/verify-email.html') { const response = html(verificationPage(pageShell), req); response.headers.set('referrer-policy', 'no-referrer'); response.headers.set('x-robots-tag', 'noindex, nofollow'); return response; }
        if (path === '/unsubscribe.html') { const response = html(withdrawalPage(pageShell), req); response.headers.set('referrer-policy', 'no-referrer'); response.headers.set('x-robots-tag', 'noindex, nofollow'); return response; }
        if (path === '/preorders.html') return html(pageShell(path, {title:'Early access',h1:'Drop 001 starts here.',description:'Register non-binding ASRYO launch interest.',head:`<style>${INTEREST_STYLE}</style>`}, INTEREST_FORM + `<script>${INTEREST_SCRIPT}</script>`), req);
        const own = ownPage(u.pathname.replace(/\/$/, '') || '/', env);
        if (own) {
          const response = html(optimiseHead(own, path), req);
          if (['/wishlist','/cart','/checkout'].includes(path)) {
            response.headers.set('x-robots-tag', 'noindex, nofollow');
            response.headers.set('cache-control', 'no-store');
          }
          return response;
        }
      }
      if (u.hostname === 'asryo.com') { const res = await commerce(req, env); if (res) return reword(res); }
      if (u.hostname === 'asryo.com' && ['GET', 'HEAD'].includes(req.method)) {
        const at = u.pathname.replace(/\/$/, '') || '/';
        const page = at === '/' ? HOME : renderPolicy(at);
        if (page) return html(optimiseHead(page, at), req);
      }
      const path = u.pathname.replace(/\/$/, '') || '/';
      if (u.hostname === 'asryo.com' && ['GET', 'HEAD'].includes(req.method)) {
        const image = await archiveImage(req, env, path);
        if (image) return image;
      }
      const res = await inner.fetch(req, env, ctx);
      const type = res.headers.get('content-type') ?? '';
      const isHtml = type.includes('text/html');
      // The public canonical archive is explicitly indexable; leave every other legacy response untouched.
      const publicArchive = u.hostname === 'asryo.com' && u.pathname === '/design-archive.html' && res.status === 200 && isHtml;
      if (publicArchive && req.method === 'HEAD') {
        const headers = new Headers(res.headers);
        headers.set('x-robots-tag', 'index, follow, max-image-preview:large');
        return new Response(null, { status: res.status, statusText: res.statusText, headers });
      }
      if (u.hostname !== 'asryo.com' || req.method !== 'GET' || !res.ok || !(isHtml || type.includes('javascript'))) return res;
      const steps = [];
      if (isHtml && FRAMED_PATHS.has(path)) steps.push(html => frameHtml(html, path));
      else if (isHtml && isPage(path)) steps.push(html => framePage(html, path));
      if (path === '/vote') steps.push(calmVote);
      if (path === '/policies.html') steps.push(text => calmPolicies(text, !!env?.COMMERCE));
      if (!env?.COMMERCE) steps.push(text => hideInterestForm(text, path));
      if (env?.ARCHIVE_IMAGES) steps.push(localImages);
      if (env?.ARCHIVE_IMAGES && path === '/design-archive.html') steps.push(redrawFirstTen);
      steps.push(plainWording);
      if (publicArchive || (isHtml && path === '/vote')) steps.push(text => optimiseHead(text, path));
      const text = await res.text();
      const headers = new Headers(res.headers);
      if (publicArchive) headers.set('x-robots-tag', 'index, follow, max-image-preview:large');
      for (const k of ['content-length', 'content-encoding', 'etag', 'last-modified']) headers.delete(k);
      return new Response(steps.reduce((t, step) => step(t), text), { status: res.status, statusText: res.statusText, headers });
    },
  };
}



