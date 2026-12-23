async () => {
  // Step 2 of 3. Replace NEW_VERSION_ID with the id from step 1.
  const NEW='NEW_VERSION_ID';
  if(!/^[0-9a-f-]{36}$/.test(NEW))throw new Error('set NEW');
  const d=(await cloudflare.request({method:'POST',path:`/accounts/${accountId}/workers/scripts/asryo-public-storefront/deployments`,body:{strategy:'percentage',versions:[{version_id:NEW,percentage:100}],annotations:{'workers/message':'Release cf-integration-20261224 (owner approved)'}}})).result;
  return {deployment:d.id, versions:d.versions, rollbackTo:'003f4ac9-53bc-4018-92e7-ca8e27af9999'};
}
