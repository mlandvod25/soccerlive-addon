# MLA LIVE SPORTS
Stremio add-on: ESPN fixtures → matched to your IPTV playlist (broadcaster dictionary → EPG → event-named channels → fuzzy), English-first ranking.
## Deploy
1. Push to GitHub, import in Vercel. 2. Set `CONFIG_SECRET` (required). Optional: `KV_REST_API_URL`/`KV_REST_API_TOKEN` (Upstash), `CRICAPI_KEY`.
3. Open the site root, fill the config, install the generated URL.
## Notes
- Token = deflate + AES-256-GCM. Changing CONFIG_SECRET invalidates installs.
- Catalog type is `tv`. Fixtures use ESPN's unofficial API. Cricket needs CRICAPI_KEY.
- Big playlists are cached in memory per instance; Upstash may reject very large values (falls back to memory).
