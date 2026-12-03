import { cache } from "react";
import { headers } from "next/headers";
import { isPlatformHost, lookupDomain, requestHostname } from "./domains";

export const requestDomain = cache(async function requestDomain() {
  const host = requestHostname((await headers()).get("host"));
  if (isPlatformHost(host)) return null;
  const domain = await lookupDomain(host);
  if (!domain)
    throw new Error("This domain is not connected to an active salon.");
  return domain;
});
