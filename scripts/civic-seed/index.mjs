#!/usr/bin/env node
import {
  clientForSession,
  createParaAccountSession,
  loginParaSession,
} from '../lib/para-client.mjs'

import {
  applySeedOperations,
  buildActorInputs,
  buildSeedOperations,
  loadCredentials,
  loadManifest,
  resetSeedOperations,
  resolveCliConfig,
  summarizeOperations,
  syncAppViewFromIntrospection,
  toResetOperations,
} from './lib.mjs'
import {seedDemoContent} from './demo-content.mjs'

async function main() {
  const config = resolveCliConfig(process.argv.slice(2))
  const manifest = await loadManifest(config.manifestPath)
  const credentials = await loadCredentials(config.credentialsPath)
  const service = credentials?.service || config.service

  const actorInputs = buildActorInputs(manifest, credentials)
  const actorsByAlias = {}
  const clientsByAlias = {}

  console.log(`Civic seed command: ${config.command}`)
  console.log(`Service: ${service}`)
  console.log(`Manifest: ${config.manifestPath}`)
  if (config.credentialsPath) {
    console.log(`Credentials: ${config.credentialsPath}`)
  }
  if (config.introspectUrl) {
    console.log(`Introspection: ${config.introspectUrl}`)
  }
  if (config.dryRun) {
    console.log('Mode: dry-run')
  }

  if (config.dryRun) {
    for (const actor of actorInputs) {
      actorsByAlias[actor.alias] = {
        did: fakeDidFromAlias(actor.alias),
        handle: actor.handle,
        displayName: actor.displayName || actor.handle,
      }
    }
  } else {
    for (const actor of actorInputs) {
      const session = await ensureActorSession({
        service,
        actor,
        createAccounts: config.createAccounts,
        verbose: config.verbose,
      })
      actorsByAlias[actor.alias] = {
        did: session.did,
        handle: session.handle || actor.handle,
        displayName: actor.displayName || session.handle,
      }
      clientsByAlias[actor.alias] = session
    }
  }

  const operations = buildSeedOperations({manifest, actorsByAlias})
  const summary = summarizeOperations(operations)

  console.log(`Planned operations: ${summary.total}`)
  for (const [collection, count] of Object.entries(summary.byCollection)) {
    console.log(`  ${collection}: ${count}`)
  }

  const writer = {
    async putRecord(op) {
      const client = clientsByAlias[op.actorAlias]
      if (!client) {
        throw new Error(`No client for actor alias "${op.actorAlias}"`)
      }
      return callRepoXrpc({
        service,
        accessJwt: client.accessJwt,
        nsid: 'com.atproto.repo.putRecord',
        body: {
          repo: client.did,
          collection: op.collection,
          rkey: op.rkey,
          record: op.record,
        },
      })
    },
    async deleteRecord(op) {
      const client = clientsByAlias[op.actorAlias]
      if (!client) {
        throw new Error(`No client for actor alias "${op.actorAlias}"`)
      }
      await callRepoXrpc({
        service,
        accessJwt: client.accessJwt,
        nsid: 'com.atproto.repo.deleteRecord',
        body: {
          repo: client.did,
          collection: op.collection,
          rkey: op.rkey,
        },
      })
    },
  }

  if (config.command === 'apply') {
    const result = await applySeedOperations(operations, writer, config)
    console.log(
      `Apply done. attempted=${result.attempted} written=${result.written} failed=${result.failed}`,
    )
    if (!config.dryRun && config.introspectUrl && result.failed === 0) {
      const sync = await syncAppViewFromIntrospection(
        config.introspectUrl,
        manifest.actors.map(actor => actor.handle),
      )
      console.log(
        `AppView sync done. before_cursor=${sync.before?.runnerCursor ?? 'null'} after_cursor=${sync.after?.runnerCursor ?? 'null'} last_seq=${sync.after?.lastSeq ?? sync.before?.lastSeq ?? 'null'}`,
      )
    }
    // Memes with comments and reactions, a personal civic tree and two
    // community trees, written as the dev-env demo accounts. It does not
    // depend on the manifest writes above, so it runs even when some of those
    // are refused.
    if (config.demoContent) {
      await seedDemoContent({
        service,
        introspectUrl: config.introspectUrl,
        includeAgora: true,
        dryRun: config.dryRun,
        verbose: config.verbose,
      })
    }
  } else {
    const resetOps = toResetOperations(operations)
    const result = await resetSeedOperations(resetOps, writer, config)
    console.log(
      `Reset done. attempted=${result.attempted} deleted=${result.deleted} missing=${result.missing} failed=${result.failed}`,
    )
  }
}

async function callRepoXrpc({service, accessJwt, nsid, body}) {
  const response = await fetch(`${service}/xrpc/${nsid}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${accessJwt}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  const payloadText = await response.text()
  const payload = payloadText ? safeJsonParse(payloadText) : null

  if (!response.ok) {
    const errorMessage =
      payload?.message ||
      payload?.error ||
      payloadText ||
      `HTTP ${response.status}`
    throw new Error(errorMessage)
  }

  return payload
}

function safeJsonParse(value) {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

async function ensureActorSession({service, actor, createAccounts, verbose}) {
  const identifier = actor.identifier || actor.handle

  let session = null
  try {
    session = await loginParaSession({
      service,
      identifier,
      password: actor.password,
    })
    if (verbose) {
      console.log(`login ok: ${actor.alias} (${session.did})`)
    }
    return toSessionHandle(session)
  } catch (loginErr) {
    if (!createAccounts || actor.createAccount === false) {
      throw new Error(
        `Failed login for "${actor.alias}" (${identifier}) and account creation disabled: ${
          loginErr?.message || loginErr
        }`,
      )
    }
  }

  if (!actor.handle || !actor.email) {
    throw new Error(
      `Actor "${actor.alias}" cannot be auto-created without handle and email.`,
    )
  }

  try {
    session = await createParaAccountSession({
      service,
      handle: actor.handle,
      email: actor.email,
      password: actor.password,
      inviteCode: actor.inviteCode,
    })
    if (verbose) {
      console.log(`account created: ${actor.alias} (${actor.handle})`)
    }
  } catch (createErr) {
    const msg = String(createErr?.message || createErr || '')
    const alreadyExists =
      msg.includes('Handle already taken') ||
      msg.includes('already exists') ||
      msg.includes('InvalidHandle')
    if (!alreadyExists) {
      throw new Error(
        `Failed to create account for "${actor.alias}" (${actor.handle}): ${msg}`,
      )
    }
    if (verbose) {
      console.log(`account exists: ${actor.alias} (${actor.handle})`)
    }
  }

  if (!session) {
    // The account already existed (or creation did not yield a session):
    // log in with the credentials instead.
    session = await loginParaSession({
      service,
      identifier,
      password: actor.password,
    })
  }
  if (verbose) {
    console.log(`login after create ok: ${actor.alias} (${session.did})`)
  }
  return toSessionHandle(session)
}

function toSessionHandle(session) {
  return {
    client: clientForSession(session),
    did: session.did,
    handle: session.handle,
    accessJwt: session.session.accessJwt,
  }
}

main().catch(err => {
  console.error(err)
  process.exitCode = 1
})

function fakeDidFromAlias(alias) {
  const slug = alias
    .replace(/[^a-z0-9]+/gi, '')
    .slice(0, 20)
    .toLowerCase()
  return `did:plc:${slug || 'seedactor'}`
}
