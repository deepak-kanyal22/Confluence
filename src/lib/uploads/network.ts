/**
 * Reject hostnames that should never be reachable from a user-supplied image
 * URL. This is a defence-in-depth check before a server-side fetch, not a
 * substitute for an egress firewall or DNS-rebinding protection.
 */
export function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;

  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal") ||
    host.endsWith(".local")
  ) {
    return true;
  }

  // Accept IPv4-mapped IPv6 forms as their IPv4 address.
  const v4host = host.startsWith("::ffff:") ? host.slice(7) : host;
  const v4 = v4host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true;
  }

  if (host.includes(":")) {
    if (host === "::1" || host === "::") return true;
    if (host.startsWith("fe80:")) return true;
    if (/^f[cd][0-9a-f]{0,2}:/.test(host)) return true;
  }

  return false;
}
