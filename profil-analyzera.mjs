const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');

export async function pairingCode(uid) {
  return 'KD1-' + hex(await crypto.subtle.digest('SHA-256', encoder.encode('KD-profile-v1:' + uid)));
}

export async function matchesProfile(code, entries) {
  const bytes = Uint8Array.from(code.slice(4).match(/../g), octet => parseInt(octet, 16));
  const key = await crypto.subtle.importKey('raw', bytes, {name:'HMAC', hash:'SHA-256'}, false, ['verify']);
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!entry || !['P1', 'P2'].includes(entry.slot) || !/^[0-9a-f]{32}$/.test(entry.nonce) || !/^[0-9a-f]{64}$/.test(entry.proof)) continue;
    const signature = Uint8Array.from(entry.proof.match(/../g), octet => parseInt(octet, 16));
    if (await crypto.subtle.verify('HMAC', key, signature, encoder.encode(entry.slot + ':' + entry.nonce))) return true;
  }
  return false;
}
