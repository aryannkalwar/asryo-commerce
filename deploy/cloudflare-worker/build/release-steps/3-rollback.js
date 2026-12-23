async () => {
  // Step 3 (only if needed). Instant return to v53.
  const d=(await cloudflare.request({method:'POST',path:`/accounts/${accountId}/workers/scripts/asryo-public-storefront/deployments`,body:{strategy:'percentage',versions:[{version_id:'003f4ac9-53bc-4018-92e7-ca8e27af9999',percentage:100}],annotations:{'workers/message':'Rollback to v53'}}})).result;
  return {deployment:d.id, versions:d.versions};
}
