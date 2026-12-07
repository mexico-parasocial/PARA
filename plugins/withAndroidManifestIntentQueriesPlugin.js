const {withAndroidManifest} = require('expo/config-plugins')
const {getNativeQueries} = require('../src/components/ShareDialog/catalog.ts')

const withProcessTextQuery = config =>
  // eslint-disable-next-line no-shadow
  withAndroidManifest(config, config => {
    const manifest = config.modResults.manifest

    // Ensure <queries> stub exists
    if (!manifest.queries) manifest.queries = [{}]
    const queries = manifest.queries[0]

    queries.intent = queries.intent || []

    const exists = queries.intent.some(
      i =>
        i.action?.[0]?.$?.['android:name'] ===
        'android.intent.action.PROCESS_TEXT',
    )

    if (!exists) {
      queries.intent.push({
        action: [{$: {'android:name': 'android.intent.action.PROCESS_TEXT'}}],
        data: [{$: {'android:mimeType': 'text/plain'}}],
      })
    }

    const {androidPackages, androidSchemes} = getNativeQueries()
    queries.package ??= []
    for (const name of androidPackages) {
      if (!queries.package.some(pkg => pkg.$?.['android:name'] === name)) {
        queries.package.push({$: {'android:name': name}})
      }
    }
    for (const scheme of androidSchemes) {
      if (
        queries.intent.some(
          intent => intent.data?.[0]?.$?.['android:scheme'] === scheme,
        )
      )
        continue
      queries.intent.push({
        action: [{$: {'android:name': 'android.intent.action.VIEW'}}],
        data: [{$: {'android:scheme': scheme}}],
      })
    }

    return config
  })

module.exports = withProcessTextQuery
