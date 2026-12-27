// Explicit opt-in configuration. Never infer delivery readiness from a published contact address.
export const verificationAvailable = env => env?.MAIL_VERIFICATION_ENABLED === 'true'
  && /^[^\s<>@]+@(?:[a-z0-9-]+\.)*asryo\.com$/i.test(env.MAIL_FROM || '')
  && typeof env.RESEND_API_KEY === 'string' && env.RESEND_API_KEY.length > 0;

export async function sendVerification(env, email, verificationToken, withdrawalToken) {
  if (!verificationAvailable(env)) return false;
  const verify = `https://asryo.com/verify-email.html?token=${verificationToken}`;
  const withdraw = `https://asryo.com/unsubscribe.html?token=${withdrawalToken}`;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: {Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type':'application/json', 'Idempotency-Key':`verify-${verificationToken}`},
    body: JSON.stringify({from:env.MAIL_FROM,to:[email],subject:'Confirm your ASRYO launch interest',
      text:`You requested early access to ASRYO Drop 001. Confirm your email within 24 hours:\n${verify}\n\nNothing is charged or reserved. If this wasn't you, ignore this email or withdraw the request:\n${withdraw}\n\nASRYO — Beyond Ordinary\nsupport@asryo.com`}),
  });
  if (!response.ok) throw Error('Email provider unavailable');
  const body = await response.json();
  if (!body.id) throw Error('Email provider did not accept the message');
  return true;
}
