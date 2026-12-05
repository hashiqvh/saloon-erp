# Tenant custom domains

Platform owners manage domains in Websites → select salon → Custom domain. Each salon currently supports one custom hostname; its platform slug URL remains available.

1. Set `APP_URL` to the trusted main platform origin and set a long random `INTERNAL_SECRET` in the deployment environment. Do not set APP_URL to a tenant domain. Vercel's exact deployment and project-production hosts are also recognized from its environment variables.
2. Save the salon's domain. This reserves the unique hostname and generates a TXT challenge; it does not activate routing.
3. Add the displayed `_salon-verify.<hostname>` TXT record in DNS and click Verify ownership. Saving the domain again resets verification and rotates the challenge.
4. Add the exact hostname to the same Vercel project's Domains settings, then apply the A/CNAME records that Vercel displays. For self-hosting, configure DNS, the reverse proxy hostname and HTTPS certificate instead.
5. Open the custom URL after DNS and HTTPS have propagated. The salon must be active and its website published.

The editor verifies DNS ownership only. It does not call hosting-provider APIs or provision certificates. A verified status is not proof of completed hosting or HTTPS setup. Keep the TXT record in place. Remove the domain in the editor before transferring it to a different owner.

The proxy serves only the salon home and its matching public queue API on custom hosts. ERP, login, platform and unrelated API paths are not exposed on those origins. Routing lookups use APP_URL rather than the incoming Host header, require INTERNAL_SECRET, and return only a verified, published salon slug. Missing configuration fails closed.
