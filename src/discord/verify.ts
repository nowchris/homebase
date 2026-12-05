/*
  how i'd build this: discord signs every request it sends with its
  private key. the signature covers the timestamp header plus the raw
  body, and the app's public key (from the developer portal) checks it.
  if it doesn't check out, the request didn't come from discord, so the
  route answers 401. discord also tests this on purpose with bad
  signatures before it lets you save the endpoint url.

  from scratch it's the same: workers ship ed25519 in the standard web
  crypto api, so there's no package (most tutorials use tweetnacl).
*/

const fromHex = (hex: string) => new Uint8Array(hex.match(/.{2}/g)!.map((b) => parseInt(b, 16)));

export async function isFromDiscord(request: Request, body: string, publicKey: string): Promise<boolean> {
  const signature = request.headers.get('x-signature-ed25519');
  const timestamp = request.headers.get('x-signature-timestamp');
  if (!signature || !timestamp || !/^[0-9a-f]{128}$/i.test(signature)) return false;

  try {
    const key = await crypto.subtle.importKey('raw', fromHex(publicKey), { name: 'Ed25519' }, false, ['verify']);
    return await crypto.subtle.verify('Ed25519', key, fromHex(signature), new TextEncoder().encode(timestamp + body));
  } catch {
    return false;
  }
}
