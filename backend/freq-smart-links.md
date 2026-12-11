# FREQ Phase 1 — Smart links and analytics

## Use

Open `/freq/#links` and sign in with the existing private-music administrator account. The allowlist is shared with `private_music_admins`; there is no public registration. Sessions stay in memory and refreshing the page requires sign-in again.

Create a release page with a unique slug, title, artist, optional date/description and artwork. Add direct HTTPS music-service URLs. Save as a draft to keep it unavailable publicly, or choose Published and save to activate it. A published release must have at least one valid destination. Edit its destinations at any time; switching back to Draft disables the public page. The slug stays stable after creation.

Supported services: Spotify, Apple Music, Beatport, YouTube, SoundCloud, Bandcamp and TIDAL. Artwork is resized to at most 800 pixels and stored as a JPEG within the release record (600 KB maximum). Audio is not uploaded.

Share links use `/freq/release/?r=your-slug`. Use the campaign builder to append `utm_source`, `utm_medium`, and `utm_campaign`. Use distinct tags for Instagram, newsletters, collaborators, or individual creative variants. The listener page shows the artwork, description and valid music links.

Open Analytics, select a release and reporting window, and refresh to load current totals. The dashboard reports visits, service clicks, visits with a click, click-through rate, UTC daily totals, campaign sources, and service breakdowns. Download a JSON report when needed.

## Metric definitions

A visit is one ephemeral browser-tab session per release within 30 minutes. A session can contribute one click per service. The click-through rate counts visits with at least one click, rather than dividing total clicks by visits (which could exceed 100%). Clicks inherit the visit's source attribution. A session is not a verified person, and outbound clicks are not verified streams.

The listener page discloses tracking. No IP addresses, full referrer URLs, emails, persistent visitor IDs, fingerprint or third-party analytics SDK is stored. Attribution comes from campaign tags, then the referrer hostname, then `direct`. Source fields are limited to 100 characters. Do Not Track, Global Privacy Control and recognizable automated browser visits are excluded client-side. Blocking, automation and spoofed client events can affect totals; this is basic promotional analytics, not audited advertising attribution. Add edge rate limiting and a retention policy before broader commercial rollout.

## Backend and deployment

Apply `backend/migrations/003-freq-smart-links.sql` to the existing Supabase project before deploying the frontend. It is additive and repeatable, reuses the existing admin allowlist, and does not alter private music or its storage. Two RLS-protected tables hold releases and events. Browser roles cannot read tables directly. Public RPCs return only published release details or accept bounded events; management and reporting require authenticated allowlisted admins. Execute grants explicitly revoke Supabase default privileges before regranting the intended functions.

The frontend uses the existing public project configuration in `js/private-config.js`. It never contains a service-role key. There are no new paid services or storage buckets. Supabase free projects can pause after inactivity; the project must be running for shared pages and tracking to work.

Public pages currently use a static query-string route and are marked noindex. Per-release server-rendered SEO/social-preview metadata, custom domains per artist, pre-saves, geographic reporting, fan forms, and publishing integrations are outside this first implementation.

## Checks

```sh
node tests/freq-links-db.cjs
# Start the static site server separately:
python3 -m http.server 4173
node tests/freq-links-browser.cjs
node tests/freq-studio-browser.cjs
```

Database tests run in isolated PGlite. Browser tests mock authentication/API responses and cover admin authoring, publishing, campaign generation, reporting, public pages, event attribution, escaping and mobile layouts. Existing studio export tests confirm Phase 2 work remains usable. Live API checks verify published-page lookup and unauthenticated management/report denial. Live smoke SQL can run a complete save/track/report sequence inside a rolled-back transaction without leaving test releases or events.

## Scheduled database health check

`.github/workflows/supabase-health.yml` performs a read-only database lookup every eight hours (00:17, 08:17 and 16:17 UTC). It also runs manually from GitHub Actions and when its implementation/configuration changes on `main`. The job uses only the existing public publishable key, has read-only repository permissions, retries transient failures, and exits unsuccessfully if the database lookup fails. It does not create releases, visits, clicks, or fake campaign activity, and does not need your Mac to be running. No additional service or subscription is required.

Run locally with `node tools/supabase-health.mjs`. Test failure handling with `node --test tests/supabase-health.test.js`. Review results in the repository's **Actions → Supabase database health** workflow. GitHub's existing notification settings control failure notifications; the workflow does not send email itself.

This helps maintain database activity but does not guarantee that a Free project will never pause. GitHub can delay scheduled runs and automatically disables schedules in public repositories after 60 days without repository activity. While actively developing, normal commits keep the repository active; if development stops, review the Actions schedule before that period elapses. No automatic dummy commits or additional repository write permissions are used. A paid Supabase plan is the supported way to eliminate inactivity pausing.

References: [Supabase project pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [GitHub scheduled workflow behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
