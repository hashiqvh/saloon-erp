/** Pure domain helpers shared by routing, settings and tests. */
export function normalizeDomain(value: string): string {
  const domain = value.trim().toLowerCase().replace(/\.$/, "");
  if (
    domain.length > 253 ||
    !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(
      domain,
    )
  ) {
    throw new Error(
      "Enter a hostname such as salon.example.com, without https://, paths or ports.",
    );
  }
  if (
    domain === "localhost" ||
    domain.endsWith(".localhost") ||
    domain.endsWith(".local") ||
    domain.endsWith(".internal")
  )
    throw new Error("Use a public domain.");
  return domain;
}
export function settingsObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
export type WebsiteDomain = {
  hostname: string;
  token: string;
  verifiedAt: string | null;
};
export function getWebsiteDomain(settings: unknown): WebsiteDomain | null {
  const value = settingsObject(settingsObject(settings).websiteDomain);
  if (typeof value.hostname !== "string" || typeof value.token !== "string")
    return null;
  return {
    hostname: value.hostname,
    token: value.token,
    verifiedAt: typeof value.verifiedAt === "string" ? value.verifiedAt : null,
  };
}
export function isVerifiedDomain(domain: string, settings: unknown): boolean {
  const record = getWebsiteDomain(settings);
  return (
    record?.hostname === domain &&
    !!record.verifiedAt &&
    Number.isFinite(Date.parse(record.verifiedAt))
  );
}
export function websitePublished(settings: unknown): boolean {
  return settingsObject(settingsObject(settings).website).published !== false;
}
export function platformHosts(
  env: Record<string, string | undefined>,
): Set<string> {
  const hosts = new Set(["localhost", "127.0.0.1"]);
  for (const value of [
    env.APP_URL,
    env.VERCEL_URL,
    env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    if (!value) continue;
    try {
      hosts.add(
        new URL(
          value.includes("://") ? value : `https://${value}`,
        ).hostname.toLowerCase(),
      );
    } catch {
      /* Invalid deployment configuration is not trusted. */
    }
  }
  return hosts;
}
