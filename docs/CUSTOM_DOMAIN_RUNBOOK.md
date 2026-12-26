# Moving the site to https://hrgroups.dev

Status when written: **domain ownership, DNS and Cloudflare configuration were NOT verified** (no access to the
registrar or the Cloudflare dashboard from the build environment). Nothing below has been done in Cloudflare yet.

## Already prepared in the repository (safe, additive; the old URL keeps working)
- API CORS and the CSRF origin check accept `https://hrgroups.dev` and `https://www.hrgroups.dev` (`workers/api/src/lib/origins.ts`).
- `www.hrgroups.dev` -> `https://hrgroups.dev` permanent redirect, path and query preserved (`apps/web/lib/api/middleware.ts`).
- Optional old-address redirect `hrgroups.pages.dev` -> `hrgroups.dev`, **off by default** (`NEXT_PUBLIC_REDIRECT_OLD_HOST`).
- `sitemap.xml`, `robots.txt` and canonical metadata are generated from `NEXT_PUBLIC_SITE_URL` (`apps/web/lib/site.ts`).
- Cookies are host-only, so login works on any host without cookie-domain changes. API calls go through the site's own `/api/v1` proxy.

## Owner steps (Cloudflare dashboard; nothing here can be automated without your login)
1. **Confirm you own hrgroups.dev** (registrar account). If it is not registered yet, buy it first. Cloudflare Registrar sells `.dev`.
2. **Add the domain to Cloudflare**: Websites > Add a site > `hrgroups.dev`. Cloudflare shows the two nameservers to set at the registrar
   (skip if you registered through Cloudflare). Wait for status **Active**. Do not delete existing DNS records.
3. **Attach to the Pages project**: Workers & Pages > `hrgroups` > Custom domains > Set up a custom domain > `hrgroups.dev`.
   Repeat for `www.hrgroups.dev`. Cloudflare creates the DNS records and the SSL certificate itself; wait until both show **Active**.
4. Tell me it is Active. I will verify HTTPS, www redirect, the pages, login and the API on the new domain.
5. **Only after that**, switch the canonical URL. In `.github/workflows/deploy.yml` set
   `NEXT_PUBLIC_SITE_URL: https://hrgroups.dev`, merge, and confirm the deploy.
6. Last, when you are happy: add `NEXT_PUBLIC_REDIRECT_OLD_HOST: 'true'` to the same step to redirect the old address.

## Not changed on purpose
- Worker API URL (`hrgroups-api...workers.dev`), D1 database, R2 bucket, Pages project name, mobile app ids.
- QR codes already printed point at `hrgroups.pages.dev/dairy/cows/<id>`; they keep working while the old address stays up
  (and through the redirect once enabled).
- `workers/api/wrangler.toml` `SITE_URL` still names the unused `reddivaripalli.com` host; update it after cut-over.
