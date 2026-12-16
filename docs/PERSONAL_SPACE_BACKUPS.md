# Private civic tree backups in local web development

This experiment uses the default WatZappa development network. The PLC directory, PDS and AppView use localhost ports 2582, 2583 and 2584 respectively. Keep the same web port between sessions because the OAuth client ID includes the redirect URL. Changing ports will fail the existing Space's client allowlist check.

1. In WatZappa, start the development network with `PDS_SPACES_ENABLED=1 make run-dev-env`. The flag defaults to off.
2. In PARA, run `pnpm web`. Open the printed HTTP port using 127.0.0.1 as the hostname. OAuth loopback redirects require an IP address. Sign in to a local account on this origin.
3. Open the personal civic tree and select **Private backups**. Allow the popup and authorize the same account. If the server explicitly reports a missing Space, select **Create my private Space**.
4. Choose a saved collection. The app backs up the copy fetched from the AppView when the list was refreshed. Refresh after editing elsewhere. Unsynced edits are excluded.
5. Preview the backup and download a JSON copy if desired. Store this unencrypted file securely. Viewing a backup leaves the original collection untouched. Closing the dialog requests revocation of the separate OAuth session.

There is one create-only snapshot per collection ID. Existing backups, shared Spaces and unexpected app allowlists must never be replaced automatically. The live collection still uses the original AppView storage. This feature does not migrate or remove it.

## Verification

Run `node scripts/check-personal-space.cjs` in a built WatZappa checkout alongside PARA for the in-process SQLite test. It substitutes the OAuth grant and HTTP transport. A browser run is still required to verify the popup, consent and callback. Test switching accounts while the popup is open and confirm no backup is sent.

To regenerate the local browser SDK after building the sibling WatZappa OAuth packages, run `node scripts/build-spaces-oauth.cjs` in PARA. Keep the corresponding declarations in `assets/spaces/oauth.d.ts` aligned with the SDK.

## Native authorization on iOS and Android

Native builds register `social.para:/space-auth`. Rebuild the native app after changing the Expo scheme. Expo Go and OTA updates alone cannot register the callback. PARA uses Expo WebBrowser for the system authorization session and Expo Crypto for secure randomness. WatZappa's OAuth client handles PKCE, issuer discovery, token exchange and DPoP. Its session and signing key live in memory for this dialog only. If the process exits during consent, reopen the dialog and start again.

The native client ID is [the public registration](https://para.social/oauth/private-spaces.json). The root domain route in WatZappa's production Caddyfile must serve the exact contents of `assets/spaces/native-metadata.json` over HTTPS to the authorization server. The PDS needs Spaces enabled and the authenticated-subject binding for `authority=self`. Keep the same client ID across devices. An existing Space limited to the loopback web client will refuse native access. The app does not silently widen an existing allowlist.

### Verification

- Run `node scripts/check-native-spaces.cjs` in PARA with WatZappa's OAuth and PDS packages built. It drives the actual adapter and OAuth code with a simulated network, browser response and random byte source. It checks nonce retry, proof signatures, PKCE, cancellation, incorrect state and issuer, account switching, provisioning and revocation.
- Run `node scripts/check-personal-space.cjs` in WatZappa for native and web SQLite round trips.
- In an installed build, open Personal civic tree → Private backups. Cancel once and verify that the main account stays signed in. Authorize the same account, explicitly create the Space if requested, save a collection and close the sheet. Reopen, authorize again and preview the original copy. Verify that another account cannot access that backup. Download opens the OS share sheet with a temporary unencrypted JSON file. Destinations may retain copies.
