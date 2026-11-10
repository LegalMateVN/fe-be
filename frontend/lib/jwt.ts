// Decodes a JWT's payload segment (base64url JSON) to read the `exp`
// claim on the client, without verifying the signature — only used to
// refresh an access token before it runs out (the server is still the real
// place signatures get verified). `marginMs` counts a token about to expire
// as expired already, so a request never leaves with one that dies on the
// way.
export function isTokenExpired(token: string, marginMs = 0): boolean {
  try {
    const payloadSegment = token.split(".")[1];
    const base64 = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64)) as { exp?: number };

    if (typeof payload.exp !== "number") return false;

    return payload.exp * 1000 - marginMs <= Date.now();
  } catch {
    return true;
  }
}
