# Khairyat launch review

17 December 2026 · Production baseline 6d1ed61 · Release checks and remaining owner work

| ID | Area | Severity | What's wrong | Why it matters | Fix |
|---|---|---|---|---|---|
| SEO1 | Indexing | High | Several signed-in routes inherited public metadata and only /dev was excluded from crawling. | Private app URLs can appear in search results. | Default to noindex and nofollow, add response headers and restrict the sitemap and robots rules. Fixed in the SEO change. |
| SEO2 | Sharing | Medium | Titles and descriptions were short, legal pages inherited home previews and the sitemap lacked dates. | People could see the wrong preview for a shared page. | Give each public page its own metadata, canonical, preview, last modification date and add home structured data. Fixed. |
| SEO3 | Redirects | Low | The edge uses 308 for HTTP, www and trailing slashes, and /en returned 307. | Temporary locale redirects send a weaker signal about the preferred address. | /en now returns 301 in the app. Review domain-level settings for the requested 301. Vercel still emits 308 before app code. |
| SEC1 | Browser policy | High | Production CSP lacked a script policy and COOP was absent. | The browser could execute unapproved inline scripts. | Apply per-response nonces with dynamic rendering, retain frame denial and test OAuth and hydration. |
| SEC2 | Login and logs | Medium | Google sign-in took the callback origin from the request and logged a provider message. | An untrusted origin or provider text should stay out of login decisions and logs. | Pin production callbacks and log a fixed code. Verify the dashboard allowlist. |
| SEC3 | Request limits | Medium | Several endpoints parsed a full body before validation. | Oversized requests can waste memory before rejection. | Cap bytes while reading and bound server action inputs. |
| SEC4 | Personal links | Medium | Reusable eight-character codes persist until rotation. | A forwarded invitation can stay usable longer than intended. | Add expiry, protect lookups and retain manual rotation. |
| PRV1 | Deletion | High | Auth deletion relies on cascades while contact and report references can be set to null. | Personal details may remain after someone deletes their account. | Verify deletion against populated relational fixtures and remove retained personal content. |
| PRV2 | Transparency | High | Policy omitted Inbox, alert email preferences, cookies and some processors. | People cannot tell what the service keeps or shares. | Update the policy using verified behavior and add a private JSON download. |
| A11Y1 | Accessibility | Medium | After accepting a personal invite, axe intermittently found an empty document title on the mobile page. | Screen reader users can lose their place. | Provide an explicit invitation title, avoid unrelated sign-in cookie changes and check the title before and after acceptance. |
| PRV3 | Legacy data | Low | Some older notifications have no source ID, and old detached records may lack an account ID. | A name in a historical message may outlive an account. | Let Inbox retention clear old rows and review detached records privately. Never match deletions on a display name. |
| MAIL1 | Domain | Medium | DMARC monitors without an aggregate reporting address. | Delivery failures and spoofing can go unnoticed. | Add a working reporting mailbox and review alignment before enforcing quarantine. |
| PERF1 | Mobile | Medium | Terms scored 76 on the initial mobile run. | Some mobile visitors may wait for interaction. | Terms scored 97 after security changes and 90 after the final deployment. No redesign or performance patch needed. |

## Launch decision

Hold final sign-off until the account deletion trigger is installed, the provider and DNS settings are verified, and the outstanding security review is complete. The code changes for SEO1, SEC1 and PRV2 deployed. PRV1 depends on the database step below. No critical finding was confirmed. No production accounts were deleted during testing.

The SEO PR was merged while a UX job was still running. That job passed. A separate post-merge run identified the intermittent title problem, fixed in #79. The [combined release CI](https://github.com/builtDifferentCoder/khairyat/actions/runs/49905875688) passed the build, unit, browser, visual, UX and Lighthouse checks before the final code merge.

## Public site measurements

Mobile Lighthouse CLI on the canonical production URLs, fresh headless browser, default simulated throttling. Each cell lists performance / accessibility / SEO out of 100. A single run is sensitive to load. Targets are 85 / 95 / 100.

| Page | Before | After |
|---|---|---|
| / | 85 / 100 / 100 | 95 / 100 / 100 |
| /privacy | 96 / 100 / 100 | 96 / 100 / 100 |
| /terms | 76 / 100 / 100 | 90 / 100 / 100 |

After measurements are from production at d05811c after Vercel confirmed deployment and the new privacy copy was visible. The Terms trace initially missed navigation start, so only that page was rerun. The protected preview was excluded. All three pages met all three targets.

The public inventory is home, Privacy and Terms. FAQ is a section of home. The website spec checks the single H1, H2s, metadata, install icons, manifest, preview and an actual 404. Testing used 390 and 1440 screenshots in both themes. The local public and auth UX pass covered six widths, 72 cases including a successful isolated retry after one keyboard test timed out. No redesign.

Suggested wording for future copy reviews, one phrase at a time where it reads naturally.

| Search phrase | Existing location |
|---|---|
| daily check-in app | Home title |
| daily check-in for people living alone | Hero description |
| check in app if something happens to me | FAQ about what people receive |
| missed check-in alerts | Third step |
| free daily safety check-in | Free section, alongside the emergency disclaimer |
| check in with family once a day | First two steps |
| check-in reminders for night shift workers | Audience section |

## Evidence and limits

- Public DNS showed Vercel nameservers, SPF and MX on send via send.forge.rmta.net, a public DKIM key at resend._domainkey, and DMARC p=none. The apex had no SPF record. Do not add a second SPF policy or overwrite the managed return path. CAA already allows letsencrypt.org, pki.goog and sectigo.com. No extra CAA record is needed.
- In Resend → Domains → khairyat.com, verify the exact DKIM selector, return path and status. Inspect a delivered message for SPF, DKIM and DMARC alignment. DNS publication alone does not establish delivery. See [Resend domain verification](https://resend.com/docs/dashboard/domains/introduction).
- Create a monitored dmarc@khairyat.com mailbox or forwarding alias first. In Vercel → Domains → khairyat.com → DNS Records, edit the existing TXT at _dmarc to `v=DMARC1; p=none; rua=mailto:dmarc@khairyat.com;`. After reports show legitimate senders align, change it to `v=DMARC1; p=quarantine; rua=mailto:dmarc@khairyat.com;`. [DMARC guidance](https://resend.com/docs/dashboard/domains/dmarc).
- In Supabase → Authentication → URL Configuration, set Site URL to https://khairyat.com and allow https://khairyat.com/auth/callback. Remove unused production wildcards after checking other flows. Google Cloud → Google Auth Platform → Clients → web client → Authorized redirect URIs should contain the exact provider callback shown under Supabase → Authentication → Sign In / Providers → Google. [Supabase redirect guidance](https://supabase.com/docs/guides/auth/redirect-urls).
- npm audit returned zero advisories. Dependabot covers npm and Actions weekly. Gitleaks found no matches in the initial non-shallow all-ref Git scan or the existing 57-file static build. Only .env.example appeared in history. No key rotation was indicated by those scans. The local build predates the release. The new CI guard passed on the fresh production-mode build. Production-specific environment contents were not copied into CI.
- The live 404 returned HTTP 404. HTTP and www pointed to the HTTPS apex. The initial HTTPS response set HSTS for two years with subdomains and preload, nosniff, frame denial and strict-origin-when-cross-origin. A header alone does not establish preload enrollment.
- Mozilla Observatory, SecurityHeaders, Semgrep OWASP and a preview ZAP report are unverified. No grade or third-party scan result is assumed.

## Security review and authorization inventory

SEC1–4 changes cover a per-response script nonce, COOP, secure hosted cookies, pinned OAuth return origin, byte caps including streamed bodies, and signed personal invites. An eight-character lookup code alone stops working on 1 January 2027 UTC, as do old UUIDs. New links use an owner-bound HMAC with a 14-day UTC date window and can be rotated sooner. The full new bearer is never stored in invite_links. Reusable sharing is intentional. Email invitations have a stored digest and conditional one-time acceptance. Alert links bind a contact and check-in. Unsubscribe is a durable signed opt-out. Recovery keys use bcrypt and rotate after recovery.

| Entry points | Boundary checked in code |
|---|---|
| accounts, auth and admin-login actions, Google and callback | Sign-up, login and recovery use server-side Supabase Auth and generic credential errors. Password verification and session issuance are delegated to Supabase. Recovery requires the matching digest. Lookup is capped at 80 per network, access at 30 per network and 12 per account per 15 minutes. Access asks for Turnstile after three attempts. Admin login uses a separate bcrypt check and throttle. Sign-out uses the current session. |
| checkin actions, /api/check-in, /api/push/subscriptions | The server session supplies the owner. Store queries filter by owner. Check-in must match today's row. Subscription writes use the authenticated owner. |
| invites, looking-out, alert-email, alerts | Session identifies the viewer or owner for relationship RPCs. Public actions require a signed purpose-specific capability or verified matching address to connect. Starting and dismissing an invite only change a cookie. Link lookups and sharing actions have separate throttles. |
| inbox actions, /api/inbox/read | Filter by authenticated user even for supplied row IDs. |
| club, ghost, /api/club/buddy and /api/club/ghost | Viewer comes from the server. Pair membership, state and request limits are enforced by the database functions. |
| admin and club-admin | Server validates the separate admin session before privileged operations. Target IDs are intentional admin capabilities. |
| /api/cron/tick, /api/resend, /api/push/receipt | Cron secret comparison, signed raw webhook payload, and time-bounded delivery receipt ID respectively. |
| Health, time and icon handlers | Aggregate status, clock and public images only. No account selection. |

Isolated PostgreSQL tests apply the app schema with stubbed platform auth and realtime. For every public table, check RLS, read access and write privileges as anonymous and two separate users. Check cross-account row visibility on browser-readable tables and notification updates, fixed definer paths and browser grants. The realtime membership helper is an intentional exception. Service credentials stay in server code. CI now examines each fresh static bundle for private-key patterns. A scrubber test includes email, username, keys, chat and credential strings.

Ghost Room uses ephemeral P-256 key agreement and AES-GCM with room and sender context. The relay handles public keys and ciphertext. Outcome functions delete room rows. Reporter-submitted transcripts are an explicit exception, cleared by maintenance 30 days after resolution. Buddy chat has separate server storage. This is a source review, not independent cryptographic certification.

The inventory records code checks. It does not prove every deployed ID substitution, immediate revocation of all existing access tokens, provider-side OAuth settings or live migration parity. Verify session revocation and recovery with separate staging accounts before launch. No active probing of deployed endpoints was performed.

## Privacy verification

PRV1 requires the owner to apply [the deletion migration](../supabase/migrations/20261217000100_account_privacy.sql) once. In Supabase → SQL Editor → New query, paste the complete file, confirm the project and run it. The migration installs a trigger and does not run a data reset or delete existing accounts. It applies to future hard deletions. Existing detached records and previously delivered messages without a source ID cannot be reliably attributed retrospectively. Review legacy data separately. The trigger removes linked contacts, reports, source-linked Inbox entries and room statistics before cascades. It redacts linked admin log targets and notes while keeping the operation and outcome.

PRV2 adds Settings → Download my data. The endpoint derives identity from the verified session, ignores supplied IDs, excludes credentials, token URLs, push keys and other people's alert preferences, and sets private no-store. Export is a snapshot of retained user-facing records, not an archive of security logs or provider backups. Policy now explains cookies, processors, transcripts, delivery logs, notification retention and export. No advertising or analytics cookies were found in app code.

Two-account deletion test scans every public table after removing one auth row and checks unrelated records survive. Additional tests check migrated export columns, paging past 1,000 records, scope, query failure, anonymous rejection, download retries and unrelated invitation and check-in IDs. These use local fixtures. Validate the deployed migration and actual PostgREST export on staging with synthetic accounts.

[Supabase password security](https://supabase.com/docs/guides/auth/password-security) and [session lifetime](https://supabase.com/docs/guides/auth/sessions) describe provider behavior. An issued JWT may remain usable until expiry. Ensure the configured lifetime is acceptable. [Vercel domain redirects](https://vercel.com/docs/domains/working-with-domains/deploying-and-redirecting) are managed separately from app redirects. After the SEO merge, /en/privacy returned 301 to /privacy, login returned noindex and nofollow, and www, HTTP and trailing slash still returned permanent 308.

## Rechecks and remaining work

- Confirmed the deployed nonce-based script policy has no unsafe-inline script permission. Inline styles remain allowed. COOP is same-origin. Hosted auth uses HttpOnly, Secure and SameSite=Lax. Admin cookies use Strict. Browser-facing values include the public site and donation URLs, Supabase project URL and anonymous key, Sentry ingest DSN, Turnstile site key and VAPID public key.
- Public HTML checks for home, Privacy and Terms found title lengths 51, 56 and 50 and description lengths 155, 143 and 142. Each has one H1, the expected canonical URL and sharing image. Home includes JSON-LD. Login, signup, recovery and admin sign-in all returned noindex and nofollow.
- After the security deployment, the first home trace failed with NO_NAVSTART. A fresh complete mobile run measured 94 / 100 / 100 for home, 96 / 100 / 100 for Privacy and 97 / 100 / 100 for Terms. Repeated runs vary. The scores alone do not establish a specific speed improvement.
- Gitleaks checked all refs of the full checkout. An additional scan of 273 commit objects and 3,476 unique blobs including printable binary strings had zero findings with explicit file boundaries. A preliminary concatenation joined a blank RESEND_API_KEY at the end of .env.example to the next object's Git ID. Verified the original empty value in blob 89be1962 (history b77dcdc, 9539708, faa7a8a, 6cc45d3). This was a scan artifact. npm audit again reported zero advisories. No package was removed without confirmed disuse.
- The UX suite checks serious and critical axe findings, pointer styles, focus and layout across both themes at 320, 375, 390, 768, 1024 and 1440, with 1280 added for app layouts. Redirect aliases are covered through their destinations. The post-SEO main run caught the invite title regression at light 375 and dark 390. The targeted fix passed 24 local UX cases plus the acceptance flow. [SEO PR](https://github.com/builtDifferentCoder/khairyat/pull/76), [security PR](https://github.com/builtDifferentCoder/khairyat/pull/77), [privacy PR](https://github.com/builtDifferentCoder/khairyat/pull/78), [accessibility PR](https://github.com/builtDifferentCoder/khairyat/pull/79).
- In Vercel → Khairyat → Settings → Environment Variables, confirm ALERT_SIGNING_SECRET, CRON_SECRET, TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY are set for Production. Do not send values to support. In Domains → www.khairyat.com → Edit, check Redirect to khairyat.com. If offered, select 301 and save. Verify the HTTP policy separately with Vercel if 301 is required. No domain or dashboard settings were changed.
- Before launch, have the security reviewer complete the pending independent checks, provider retention review and negative authorization coverage. No outside service grades, zero-risk guarantees or live Supabase permission results are claimed.
