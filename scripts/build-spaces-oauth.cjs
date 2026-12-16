// Regenerate from the built WatZappa workspace, without loading remote scripts.
const path = require('node:path')
const {buildSync} = require('esbuild')
const sdk = path.resolve(
  __dirname,
  '../../WatZappa/packages/oauth/oauth-client-browser',
)
buildSync({
  stdin: {
    resolveDir: sdk,
    contents: `
      import 'core-js/es/symbol/async-dispose.js'
      import 'core-js/es/symbol/dispose.js'
      export {BrowserOAuthClient} from './dist/browser-oauth-client.js'
      export {buildAtprotoLoopbackClientMetadata} from '@atproto/oauth-types'
    `,
  },
  bundle: true,
  platform: 'browser',
  format: 'esm',
  minify: true,
  target: 'es2022',
  legalComments: 'eof',
  outfile: path.resolve(__dirname, '../assets/spaces/oauth.js'),
})

buildSync({
  entryPoints: [path.resolve(__dirname, '../assets/spaces/native-client.mjs')],
  alias: {
    '@atproto/oauth-client': path.resolve(sdk, '../oauth-client/dist/index.js'),
  },
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  minify: true,
  target: 'es2020',
  legalComments: 'eof',
  outfile: path.resolve(__dirname, '../assets/spaces/oauth-native.js'),
})
