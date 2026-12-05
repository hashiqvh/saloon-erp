import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDomain, isVerifiedDomain, platformHosts, websitePublished } from "../src/lib/website-domains";

test("domain names normalize and reject URLs, ports and private hostnames", () => {
  assert.equal(normalizeDomain(" Salon.Example.com. "), "salon.example.com");
  for (const value of ["https://salon.com", "salon.com/a", "salon.com:443", "127.0.0.1", "salon.local", "salon.internal", "a..com", "-bad.com", "foo@bar.com"]) assert.throws(() => normalizeDomain(value));
});
test("saving a hostname does not verify it, or transfer verification to another hostname", () => {
  const websiteDomain = { hostname: "salon.example.com", token: "token", verifiedAt: null as string | null };
  assert.equal(isVerifiedDomain(websiteDomain.hostname, { websiteDomain }), false);
  websiteDomain.verifiedAt = "2026-12-05T12:00:00Z";
  assert.equal(isVerifiedDomain(websiteDomain.hostname, { websiteDomain }), true);
  assert.equal(isVerifiedDomain("other.example.com", { websiteDomain }), false);
  assert.equal(isVerifiedDomain(websiteDomain.hostname, {}), false);
});
test("platform host allowlist uses exact configured hostnames", () => {
  const hosts = platformHosts({ APP_URL: "https://salon.craftpaddle.com", VERCEL_URL: "own.vercel.app" });
  assert.equal(hosts.has("salon.craftpaddle.com"), true);
  assert.equal(hosts.has("own.vercel.app"), true);
  assert.equal(hosts.has("attacker.vercel.app"), false);
  assert.equal(hosts.has("salon.craftpaddle.com.evil.com"), false);
});
test("unpublished website cannot be resolved", () => {
  assert.equal(websitePublished({ website: { published: false } }), false);
  assert.equal(websitePublished({}), true);
});
