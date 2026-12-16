// Apply an existing team's development identifiers after Expo prebuild.
// Run from PARA with PARA_BUNDLE_ID set to the provisioned app identifier.
import {readFileSync, writeFileSync} from 'node:fs'

const id = process.env.PARA_BUNDLE_ID
if (!id || !/^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(id) || id === 'com.para.app') {
  throw new Error('Set PARA_BUNDLE_ID to a development bundle identifier')
}

const project = 'ios/PARA.xcodeproj/project.pbxproj'
const targets = new Map([
  ['PARA', ''],
  ['Share-with-Bluesky', '.Share-with-Bluesky'],
  ['BlueskyNSE', '.BlueskyNSE'],
])
const files = new Set()
const updated = readFileSync(project, 'utf8').replace(
  /\/\* Debug \*\/ = \{[^]*?name = Debug;/g,
  block => {
    const name = block.match(/CODE_SIGN_ENTITLEMENTS = "?([\w-]+)\//)?.[1]
    if (!targets.has(name)) return block
    if (!block.includes('PRODUCT_BUNDLE_IDENTIFIER = ')) {
      throw new Error('Missing bundle identifier for ' + name)
    }
    const path = name + '/' + name + '.debug.entitlements'
    // Pods generated before the SDK download can omit the Rust archive.
    if (name === 'PARA' && !block.includes('OTHER_LDFLAGS[sdk=iphoneos*]')) {
      const pods = readFileSync('ios/Pods/Target Support Files/Pods-PARA/Pods-PARA.debug.xcconfig', 'utf8')
      if (!pods.includes('matrix_sdk_ffi')) {
        const archive = '$(SRCROOT)/../node_modules/@unomed/react-native-matrix-sdk/build/RnMatrixRustSdk.xcframework/ios-arm64/libmatrix_sdk_ffi.a'
        block = block.replace('PRODUCT_BUNDLE_IDENTIFIER = ',
          '"OTHER_LDFLAGS[sdk=iphoneos*]" = ("$(inherited)", "-ObjC", "-lc++", "' + archive + '");\n\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = ')
      }
    }
    files.add(path)
    return block
      .replace(/CODE_SIGN_ENTITLEMENTS = [^;]+;/, 'CODE_SIGN_ENTITLEMENTS = "' + path + '";')
      .replace(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/, 'PRODUCT_BUNDLE_IDENTIFIER = "' + id + targets.get(name) + '";')
  },
)
if (files.size !== targets.size) throw new Error('Expected PARA and both extensions')
for (const path of files) {
  writeFileSync('ios/' + path, `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0">
<dict>
  <key>com.apple.security.application-groups</key>
  <array><string>group.${id}</string></array>
</dict>
</plist>
`)
}
writeFileSync(project, updated)
