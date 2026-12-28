import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";

const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 12000;
const USER_AGENT = "Mozilla/5.0 (compatible; EZSignNow-HTML-to-PDF/1.0)";

// Loopback, private, link-local, shared, benchmarking, documentation,
// multicast and reserved ranges. BlockList also matches IPv4-mapped IPv6
// addresses (e.g. ::ffff:7f00:1) against the IPv4 rules.
const blocked = new net.BlockList();
for (const [addr, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
]) blocked.addSubnet(addr, prefix, "ipv4");
for (const [addr, prefix] of [
  ["::", 128], ["::1", 128], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["100::", 64], ["2001:db8::", 32],
  ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8],
]) blocked.addSubnet(addr, prefix, "ipv6");

/** True for loopback, private, link-local and other non-public addresses. */
export function isPrivateAddress(ip) {
  const family = net.isIP(ip);
  if (!family) return true;
  return blocked.check(ip, family === 6 ? "ipv6" : "ipv4");
}

function blockedError() {
  return Object.assign(new Error("That address isn't allowed"), { code: "EADDRBLOCKED" });
}

/**
 * DNS lookup used for the connection itself. It rejects private answers, and
 * because the socket connects to the address checked here (no second lookup),
 * a name that changes its answer between check and fetch can't get through.
 */
function publicOnlyLookup(hostname, options, callback) {
  if (typeof options === "function") {
    callback = options;
    options = {};
  }
  dns.lookup(hostname, { family: options.family || 0, hints: options.hints, all: true }, (err, addrs) => {
    if (err) return callback(err);
    if (!addrs?.length || addrs.some((a) => isPrivateAddress(a.address))) return callback(blockedError());
    if (options.all) return callback(null, addrs);
    return callback(null, addrs[0].address, addrs[0].family);
  });
}

function checkUrl(url) {
  if (!/^https?:$/.test(url.protocol)) throw new Error("Only http and https addresses are allowed");
  if (url.port && !["80", "443"].includes(url.port)) throw new Error("Only standard web ports are allowed");
  // IP literals skip DNS, so check them here.
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && isPrivateAddress(host)) throw blockedError();
}

/** One GET with no redirect following, connecting only to public addresses. */
function getOnce(url) {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === "https:" ? https : http;
    const req = mod.request(
      url,
      {
        method: "GET",
        lookup: publicOnlyLookup,
        agent: false,
        timeout: TIMEOUT_MS,
        headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml" },
      },
      (res) => {
        const status = res.statusCode || 0;
        const location = res.headers.location;
        if (status >= 300 && status < 400 && location) {
          res.resume();
          return resolve({ redirect: new URL(location, url) });
        }
        if (status < 200 || status >= 300) {
          res.resume();
          return reject(new Error(`The site answered ${status}`));
        }
        const type = String(res.headers["content-type"] || "");
        if (!/html|xml|text\/plain/i.test(type)) {
          res.resume();
          return reject(new Error("That address isn't a web page"));
        }
        const chunks = [];
        let size = 0;
        res.on("data", (chunk) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            res.destroy();
            return reject(new Error("The page is too large"));
          }
          chunks.push(chunk);
        });
        res.on("end", () => resolve({ html: Buffer.concat(chunks).toString("utf8") }));
        res.on("error", reject);
      },
    );
    // Overall deadline, so a slow page can't hold the request open.
    const timer = setTimeout(() => req.destroy(new Error("The site took too long to answer")), TIMEOUT_MS);
    req.on("close", () => clearTimeout(timer));
    req.on("timeout", () => req.destroy(new Error("The site took too long to answer")));
    req.on("error", (err) => reject(err.code === "EADDRBLOCKED" ? blockedError() : err));
    req.end();
  });
}

/** Fetches a public web page's HTML, following up to 3 redirects. */
export async function fetchPublicHtml(raw) {
  let url = new URL(raw);
  for (let hop = 0; hop < 4; hop++) {
    checkUrl(url);
    const result = await getOnce(url);
    if (result.redirect) {
      url = result.redirect;
      continue;
    }
    return { html: result.html, finalUrl: url.toString() };
  }
  throw new Error("Too many redirects");
}
