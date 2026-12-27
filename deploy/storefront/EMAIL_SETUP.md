# Early-access confirmation setup

The Worker supports Resend transactional confirmation emails. Delivery is disabled unless all three are configured on **asryo-public-storefront**:

- `RESEND_API_KEY`: a sending key, stored as a Cloudflare Worker secret. Never put it in Git or chat.
- `MAIL_FROM`: a plain email address on asryo.com or its verified sending subdomain. Verify that domain with Resend first.
- `MAIL_VERIFICATION_ENABLED`: set to `true` only after sender setup and an owner-controlled inbox delivery test.

Use the provider's existing approved account/plan. Do not subscribe to a paid plan without the owner's approval. Current Cloudflare email limits allow verified destinations only; the account has no sending domains configured. Neither checked Railway environment has an existing Resend key.

The public status endpoint reports configuration readiness, not proof of inbox delivery. A provider error never produces “check your inbox” success. With no provider configured, the interest form continues saving pending records and explicitly says verification is unavailable.

Only fresh visitor submissions request mail. Existing pending records are not emailed automatically. Tokens are random, stored only as hashes, expire in 24 hours, and require an explicit POST confirmation (GET does not confirm). Requests are limited to one email per address per five minutes and ten signup attempts per daily connection hash. Withdrawal removes confirmation records too. Any future launch campaign must select unexpired rows joined to storefront_verified_interest; the legacy parent status remains pending_verification for compatibility.

Local tests mock provider delivery. Real inbox delivery remains unverified until a sender is configured; no email was sent during this release.
