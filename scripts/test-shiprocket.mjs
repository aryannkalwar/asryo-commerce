import test from 'node:test';
import assert from 'node:assert/strict';
import { shiprocketReadiness, createShiprocketClient, SHIPROCKET_BASE } from '../shiprocket.mjs';

// Synthetic configuration only. No real account, no real pickup address.
const base = {
  SHIPROCKET_EMAIL: 'synthetic@example.test',
  SHIPROCKET_PASSWORD: 'synthetic-password',
  SHIPROCKET_PICKUP_PINCODE: '110001',
};

function mockFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : undefined, auth: opts.headers?.Authorization });
    const key = `${opts.method || 'GET'} ${url.replace(SHIPROCKET_BASE, '')}`;
    const wild = Object.keys(routes).find(k => k.endsWith('*') && key.startsWith(k.slice(0, -1)));
    const handler = routes[key] || (wild && routes[wild]);
    const out = handler ? handler() : { status: 404, body: {} };
    return { ok: out.status < 400, status: out.status, json: async () => out.body };
  };
  return { fetchImpl, calls };
}

const loginOk = () => ({ status: 200, body: { token: 'synthetic-token' } });

test('everything is off by default and no network is touched', async () => {
  const { fetchImpl, calls } = mockFetch({});
  const client = createShiprocketClient({ env: base, fetchImpl });
  assert.equal(client.readiness.ratesEnabled, false);
  assert.equal(client.readiness.shipmentsEnabled, false);
  await assert.rejects(client.cheapestRate({ deliveryPincode: '400001', weightKg: 0.5, cod: true }), e => e.code === 'disabled');
  await assert.rejects(client.createOrder({}), e => e.code === 'disabled');
  await assert.rejects(client.assignAwb({ shipmentId: 1, courierId: 2 }), e => e.code === 'disabled');
  assert.equal(calls.length, 0, 'no fetch when disabled');
});

test('rates can be enabled without enabling shipment creation', () => {
  const r = shiprocketReadiness({ ...base, SHIPROCKET_RATES_APPROVED: 'true' });
  assert.equal(r.ratesEnabled, true);
  assert.equal(r.shipmentsEnabled, false);
});

test('missing credentials or invalid pickup pincode keep everything disabled', () => {
  assert.equal(shiprocketReadiness({ ...base, SHIPROCKET_PASSWORD: '', SHIPROCKET_RATES_APPROVED: 'true' }).ratesEnabled, false);
  assert.equal(shiprocketReadiness({ ...base, SHIPROCKET_PICKUP_PINCODE: '12', SHIPROCKET_RATES_APPROVED: 'true' }).configured, false);
});

test('cheapest serviceable courier is returned from a mocked serviceability response', async () => {
  const { fetchImpl, calls } = mockFetch({
    'POST /auth/login': loginOk,
    'GET /courier/serviceability/*': () => ({
      status: 200,
      body: { data: { available_courier_companies: [
        { courier_company_id: 9, courier_name: 'Synthetic Express', rate: '142.5', etd: '3 days' },
        { courier_company_id: 4, courier_name: 'Synthetic Economy', rate: '98', etd: '5 days' },
      ] } },
    }),
  });
  const client = createShiprocketClient({ env: { ...base, SHIPROCKET_RATES_APPROVED: 'true' }, fetchImpl });
  const quote = await client.cheapestRate({ deliveryPincode: '400001', weightKg: 0.6, cod: true });
  assert.deepEqual(quote, { courierId: 4, courierName: 'Synthetic Economy', rateRupees: 98, etd: '5 days' });
  const sr = calls.find(c => c.url.includes('serviceability'));
  assert.match(sr.url, /delivery_postcode=400001/);
  assert.match(sr.url, /cod=1/);
  assert.equal(sr.auth, 'Bearer synthetic-token');
});

test('unserviceable pincode returns null so checkout can refuse', async () => {
  const { fetchImpl } = mockFetch({
    'POST /auth/login': loginOk,
    'GET /courier/serviceability/*': () => ({ status: 200, body: { data: { available_courier_companies: [] } } }),
  });
  const client = createShiprocketClient({ env: { ...base, SHIPROCKET_RATES_APPROVED: 'true' }, fetchImpl });
  assert.equal(await client.cheapestRate({ deliveryPincode: '799999', weightKg: 0.5, cod: false }), null);
});

test('invalid pincode and weight are rejected before any network call', async () => {
  const { fetchImpl, calls } = mockFetch({});
  const client = createShiprocketClient({ env: { ...base, SHIPROCKET_RATES_APPROVED: 'true' }, fetchImpl });
  await assert.rejects(client.cheapestRate({ deliveryPincode: '012345', weightKg: 0.5 }), e => e.code === 'validation');
  await assert.rejects(client.cheapestRate({ deliveryPincode: '400001', weightKg: 50 }), e => e.code === 'validation');
  assert.equal(calls.length, 0);
});

test('shipment creation and AWB assignment are blocked unless shipments are approved', async () => {
  const { fetchImpl, calls } = mockFetch({ 'POST /auth/login': loginOk });
  const client = createShiprocketClient({ env: { ...base, SHIPROCKET_RATES_APPROVED: 'true' }, fetchImpl });
  await assert.rejects(client.createOrder({ order_id: 'SYN-1' }), e => e.code === 'disabled');
  await assert.rejects(client.assignAwb({ shipmentId: 1, courierId: 4 }), e => e.code === 'disabled');
  assert.equal(calls.filter(c => c.url.includes('/orders/create') || c.url.includes('/awb')).length, 0);
});

test('with shipments approved and a mock, the order and AWB requests carry the expected payload', async () => {
  const { fetchImpl, calls } = mockFetch({
    'POST /auth/login': loginOk,
    'POST /orders/create/adhoc': () => ({ status: 200, body: { shipment_id: 555, order_id: 777 } }),
    'POST /courier/assign/awb': () => ({ status: 200, body: { awb_code: 'SYN123456789' } }),
  });
  const client = createShiprocketClient({ env: { ...base, SHIPROCKET_RATES_APPROVED: 'true', SHIPROCKET_SHIPMENTS_APPROVED: 'true' }, fetchImpl });
  const created = await client.createOrder({ order_id: 'SYN-1', cod: 1 });
  assert.equal(created.shipment_id, 555);
  const awb = await client.assignAwb({ shipmentId: 555, courierId: 4 });
  assert.equal(awb.awb_code, 'SYN123456789');
  const assign = calls.find(c => c.url.endsWith('/courier/assign/awb'));
  assert.deepEqual(assign.body, { shipment_id: 555, courier_id: 4 });
});

test('a 401 clears the cached token and retries login once', async () => {
  let logins = 0;
  let tracks = 0;
  const { fetchImpl } = mockFetch({
    'POST /auth/login': () => { logins++; return loginOk(); },
    'GET /courier/track/awb/*': () => (++tracks === 1 ? { status: 401, body: {} } : { status: 200, body: { tracking_data: { track_status: 7 } } }),
  });
  const client = createShiprocketClient({ env: { ...base, SHIPROCKET_RATES_APPROVED: 'true' }, fetchImpl });
  const out = await client.track('SYN123456789');
  assert.equal(out.tracking_data.track_status, 7);
  assert.equal(logins, 2);
});

test('tracking rejects malformed AWB values without a network call', async () => {
  const { fetchImpl, calls } = mockFetch({});
  const client = createShiprocketClient({ env: base, fetchImpl });
  await assert.rejects(client.track('../etc'), e => e.code === 'validation');
  assert.equal(calls.length, 0);
});
