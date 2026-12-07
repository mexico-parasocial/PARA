# Lexicons

Published schemas are recorded by URI and CID in `lexicons.json`.
`pnpm lexicons:update` refreshes those schemas and `pnpm lexicons:verify`
checks the installed files against the manifest.

## Local Atmosphere schemas

The `app.bsky.unspecced` namespace is unpublished. Keep the Atmosphere
schemas under `lexicons/app/bsky/unspecced/` outside the resolver manifest.
`pnpm lexicons:generate` still builds them with the published schemas.

The Explore schema comes from
[atproto revision `293d6494ed90`](https://github.com/bluesky-social/bsky/blob/293d6494ed9058e28a04b97133d16ab8abe7ef5e/lexicons/app/bsky/unspecced/getAtmosphereExploreTab.json).
