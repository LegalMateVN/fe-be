// How many reverse proxies stand in front of the API (TRUST_PROXY; 1 behind
// the Caddy of deploy.md). Express then reads req.ip from X-Forwarded-For, so
// the rate limits (AppThrottlerGuard) count each visitor instead of lumping
// everyone under the proxy's address. Unset when the API is reached
// directly, as in local dev: no proxy is trusted, so a client can't pick its
// own IP by sending that header.
export function trustProxyHops(
  value = process.env.TRUST_PROXY,
): number | undefined {
  const hops = Number(value);
  return Number.isInteger(hops) && hops > 0 ? hops : undefined;
}
