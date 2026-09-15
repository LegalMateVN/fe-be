// Decodes a JWT's payload segment (base64url JSON) to read the `exp`
// claim on the client, without verifying the signature — only used to
// avoid rendering a UI that needs login with a token that's already
// expired (the server is still the real place signatures get verified).
export function isTokenExpired(token: string): boolean {
  try {
    const payloadSegment = token.split(".")[1];
    const base64 = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64)) as { exp?: number };

    if (typeof payload.exp !== "number") return false;

    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}
