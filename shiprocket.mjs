// Shiprocket shipping adapter.
// Off by default. Network calls happen only when every gate below is explicitly enabled
// by the operator. Tests inject a mock fetch and never reach Shiprocket.
// Endpoint paths follow Shiprocket's public external API; verify against the
// authorised account before any live use.

export const SHIPROCKET_BASE = 'https://apiv2.shiprocket.in/v1/external';

const PINCODE = /^[1-9][0-9]{5}$/;

// Gates: rates need SHIPROCKET_RATES_APPROVED; creating orders, AWBs or shipments needs
// SHIPROCKET_SHIPMENTS_APPROVED. Both are separate so rate checks can run without
// ever creating a shipment.
export function shiprocketReadiness(env = process.env) {
  const configured = Boolean(
    env.SHIPROCKET_EMAIL && env.SHIPROCKET_PASSWORD && PINCODE.test(env.SHIPROCKET_PICKUP_PINCODE || '')
  );
  return {
    configured,
    ratesEnabled: configured && env.SHIPROCKET_RATES_APPROVED === 'true',
    shipmentsEnabled: configured && env.SHIPROCKET_SHIPMENTS_APPROVED === 'true',
  };
}

export function createShiprocketClient({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const readiness = shiprocketReadiness(env);
  let token = null;

  async function call(path, { method = 'GET', body, auth = true } = {}) {
    if (auth && !token) await login();
    const res = await fetchImpl(`${SHIPROCKET_BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(auth ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 401 && auth) {
      token = null;
      return call(path, { method, body, auth });
    }
    if (!res.ok) throw Object.assign(new Error(`Shiprocket ${res.status}`), { status: res.status });
    return res.json();
  }

  async function login() {
    const data = await call('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email: env.SHIPROCKET_EMAIL, password: env.SHIPROCKET_PASSWORD },
    });
    if (!data?.token) throw new Error('Shiprocket login returned no token');
    token = data.token;
    return token;
  }

  function requireRates() {
    if (!readiness.ratesEnabled) throw Object.assign(new Error('Shiprocket rates are not enabled'), { code: 'disabled' });
  }
  function requireShipments() {
    if (!readiness.shipmentsEnabled) throw Object.assign(new Error('Shiprocket shipments are not enabled'), { code: 'disabled' });
  }

  // Cheapest serviceable courier for a delivery pincode. Read-only.
  async function cheapestRate({ deliveryPincode, weightKg, cod }) {
    requireRates();
    if (!PINCODE.test(deliveryPincode || '')) throw Object.assign(new Error('Invalid pincode'), { code: 'validation' });
    if (!(weightKg > 0 && weightKg <= 30)) throw Object.assign(new Error('Weight must be 0-30 kg'), { code: 'validation' });
    const q = new URLSearchParams({
      pickup_postcode: env.SHIPROCKET_PICKUP_PINCODE,
      delivery_postcode: deliveryPincode,
      weight: String(weightKg),
      cod: cod ? '1' : '0',
    });
    const data = await call(`/courier/serviceability/?${q}`);
    const couriers = (data?.data?.available_courier_companies || [])
      .filter(c => Number.isFinite(Number(c.rate)))
      .sort((a, b) => Number(a.rate) - Number(b.rate));
    if (!couriers.length) return null; // not serviceable: checkout must refuse
    const c = couriers[0];
    return { courierId: c.courier_company_id, courierName: c.courier_name, rateRupees: Number(c.rate), etd: c.etd || null };
  }

  // Creates the Shiprocket order record. Requires shipment approval.
  async function createOrder(order) {
    requireShipments();
    return call('/orders/create/adhoc', { method: 'POST', body: order });
  }

  async function assignAwb({ shipmentId, courierId }) {
    requireShipments();
    return call('/courier/assign/awb', { method: 'POST', body: { shipment_id: shipmentId, courier_id: courierId } });
  }

  async function track(awb) {
    if (!/^[A-Za-z0-9]{6,30}$/.test(awb || '')) throw Object.assign(new Error('Invalid AWB'), { code: 'validation' });
    return call(`/courier/track/awb/${awb}`);
  }

  return { readiness, login, cheapestRate, createOrder, assignAwb, track };
}
