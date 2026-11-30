/**
 * URL helpers for capture. Why this exists: two different links to the
 * same page should share one preview (urlKey), and the server should
 * never fetch somewhere it shouldn't (assertFetchable).
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/** Query params that only track the click, never change the page. */
const TRACKING = /^(utm_\w+|fbclid|gclid|mc_cid|mc_eid|ref|ref_src|igshid|si|s)$/i;

/**
 * The cache key for a URL: https, lowercase host, no "www.", no
 * tracking params or hash, no trailing slash. Two pastes of the same
 * Substack post from different newsletters land on the same key.
 */
export function urlKey(raw: string): string {
  const u = new URL(raw);
  u.protocol = "https:";
  u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
  u.hash = "";
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  let s = u.toString();
  if (u.pathname !== "/" && s.endsWith("/")) s = s.slice(0, -1);
  return s.replace(/\/$/, "");
}

function isPrivateAddress(ip: string): boolean {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    return v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:");
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 || a === 127 || a === 0 ||
    (a === 169 && b === 254) || // cloud metadata lives here
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

/**
 * Throws unless the URL is plain http(s) to a public address. Pasted
 * links are user input; without this, "http://169.254.169.254/" would
 * make our server read its own cloud credentials.
 */
export async function assertFetchable(raw: string | URL): Promise<URL> {
  const u = new URL(raw);
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("not a web link");
  if (u.username || u.password) throw new Error("links with logins aren't supported");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("that address isn't public");
  }
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((r) => r.address);
  if (ips.some(isPrivateAddress)) throw new Error("that address isn't public");
  return u;
}

/**
 * fetch() for user-supplied URLs: checks every redirect hop with
 * assertFetchable, so a public link can't bounce us to a private one.
 */
export async function safeFetch(raw: string | URL, init: RequestInit = {}, hops = 4): Promise<Response> {
  let url = await assertFetchable(raw);
  for (let i = 0; i <= hops; i++) {
    const res = await fetch(url, { ...init, redirect: "manual" });
    const next = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (!next) return res;
    url = await assertFetchable(new URL(next, url));
  }
  throw new Error("too many redirects");
}
