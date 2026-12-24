// Read-only health check of a public ASRYO address. Exit code 1 when something needs attention.
//   node scripts/monitor-site.mjs https://asryo.com [--backend https://…workers.dev]
import { connect } from 'node:tls';

export const PAGES = ['/', '/shop', '/cart', '/account', '/wishlist', '/vote', '/experience', '/about.html', '/contact', '/shipping-policy', '/returns', '/privacy', '/terms', '/sitemap.xml', '/robots.txt'];
export async function checkSite(base, { fetchImpl = fetch, certificateDays = certDays, backend = null, slowMs = 4000 } = {}) {
  const problems = [], rows = [];
  for (const path of PAGES) {
    const started = Date.now(); let status = 0, body = '';
    try { const r = await fetchImpl(base + path, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'ASRYO-monitor' } }); status = r.status; body = await r.text(); } catch (error) { body = String(error.message); }
    const ms = Date.now() - started; rows.push({ path, status, ms });
    if (status !== 200) problems.push(`${path} answered ${status || 'nothing: ' + body}`);
    else if (ms > slowMs) problems.push(`${path} took ${ms} ms`);
    if (path === '/' && status === 200 && !/BEYOND/i.test(body)) problems.push('The homepage loaded without its headline');
    if (path === '/' && status === 200 && /(rzp_(live|test)_|sk_live)/.test(body)) problems.push('The homepage contains something that looks like a key');
  }
  try { const days = await certificateDays(new URL(base).hostname); rows.push({ certificateDays: days }); if (days < 14) problems.push(`The security certificate ends in ${days} days`); } catch (error) { problems.push('Certificate check failed: ' + error.message); }
  if (backend) try { const r = await fetchImpl(backend + '/healthz', { signal: AbortSignal.timeout(15000) }); if (r.status !== 200) problems.push(`Backend health answered ${r.status}`); else { const jobs = (await r.json().catch(() => ({}))).jobs; rows.push({ jobs }); if (['late', 'failing'].includes(jobs?.state)) problems.push(`Scheduled jobs are ${jobs.state}; last run ${jobs.lastRunAt}`); } } catch (error) { problems.push('Backend did not answer: ' + error.message); }
  return { base, checkedAt: new Date().toISOString(), ok: !problems.length, problems, rows };
}
function certDays(host) { return new Promise((resolve, reject) => { const s = connect({ host, port: 443, servername: host, timeout: 10000 }, () => { const end = Date.parse(s.getPeerCertificate().valid_to); s.end(); resolve(Math.floor((end - Date.now()) / 86400000)); }); s.on('error', reject); s.on('timeout', () => { s.destroy(); reject(Error('timeout')); }); }); }

if (process.argv[1]?.endsWith('monitor-site.mjs')) {
  const at = process.argv.indexOf('--backend');
  const report = await checkSite((process.argv[2] || 'https://asryo.com').replace(/\/$/, ''), { backend: at > 0 ? process.argv[at + 1] : null });
  console.log(JSON.stringify(report, null, 1)); process.exit(report.ok ? 0 : 1);
}
