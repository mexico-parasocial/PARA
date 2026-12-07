# OTA deployments

Para currently ships native changes through app builds. Its Expo configuration
disables over-the-air updates. The mobile production OTA job runs only in
`bluesky-social/social-app`. Para's web server can serve a published SHA with
[remote statics](../bskyweb/README.md#web-app-statics-embedded-and-remote-modes).

## Upstream production release procedure

1. Confirm the release tag `x.y.z` and the production build numbers. Use the
   successful iOS and Android build summaries on `release-x.y.z`, then confirm
   which builds were submitted if the release was rebuilt. iOS uses the build
   number and Android uses the version code.
2. Branch from `release-x.y.z` as `release-x.y.z-ota-n`. Cherry-pick the fixes
   in the order they landed and verify the package version matches the tag.
3. If translations are needed, run `pnpm intl:release` with a Crowdin token
   and commit the resulting locale changes. Open a pull request into
   `release-x.y.z` and squash-merge after CI passes.
4. Run [Bundle and Deploy EAS Update](https://github.com/bluesky-social/social-app/actions/workflows/bundle-deploy-eas-update.yml)
   from the release branch. Choose `production`, enter the release tag and
   both native build numbers. The workflow checks the native fingerprint
   against the tag, and only the targeted store builds receive the update.
5. For web, run the upstream [Publish Web Statics workflow](https://github.com/bluesky-social/social-app/actions/workflows/publish-web-statics.yml)
   from `main` with the full SHA of the release branch's OTA merge. After the
   publish succeeds, update `BSKY_APP_VERSION` to that SHA in the upstream web
   deployment configuration.
6. Verify the native update on the targeted store builds. Reopen the app
   after it downloads the update and check the commit hash under
   **Settings → About**.
