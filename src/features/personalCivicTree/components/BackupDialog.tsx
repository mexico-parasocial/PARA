import {useEffect, useState} from 'react'
import {View} from 'react-native'
import {msg} from '@lingui/core/macro'
import {useLingui} from '@lingui/react'
import {Trans} from '@lingui/react/macro'

import {
  type CivicTreeCollection,
  fetchAllCollections,
  isOptimisticCollectionId,
} from '#/state/queries/collections'
import {
  type connectPersonalTree,
  ExistingTreeBackup,
  MissingPersonalSpace,
} from '#/state/queries/personal-space'
import {useAgent} from '#/state/session'
import {readLastActiveAccount} from '#/state/session/util'
import {Text} from '#/view/com/util/text/Text'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'

type Api = ReturnType<typeof connectPersonalTree>
type Page = Awaited<ReturnType<Api['listBackups']>>
type Consent = {authorize(): Promise<Api>; close(): Promise<void>}
type Props = {
  did: string
  prepare: (did: string, active: () => string | undefined) => Promise<Consent>
  download: (preview: CivicTreeCollection) => void | Promise<void>
}

export function BackupDialog(props: Props) {
  const control = Dialog.useDialogControl()
  const [open, setOpen] = useState(false)
  const {_} = useLingui()
  return (
    <>
      <Button
        label={_(msg`Private backups`)}
        variant="outline"
        color="secondary"
        size="small"
        onPress={() => {
          setOpen(true)
          control.open()
        }}>
        <ButtonText>
          <Trans>Private backups</Trans>
        </ButtonText>
      </Button>
      <Dialog.Outer
        control={control}
        onClose={() => setOpen(false)}
        testID="privateTreeBackups">
        <Dialog.Handle />
        {open && <Backups key={props.did} {...props} />}
      </Dialog.Outer>
    </>
  )
}

function Backups({did, prepare, download}: Props) {
  const {_} = useLingui()
  const t = useTheme()
  const agent = useAgent()
  const [consent, setConsent] = useState<Consent>()
  const [api, setApi] = useState<Api>()
  const [missing, setMissing] = useState(false)
  const [page, setPage] = useState<Page>()
  const [trees, setTrees] = useState<CivicTreeCollection[]>([])
  const [preview, setPreview] = useState<CivicTreeCollection>()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let closed = false
    const pending = prepare(did, () => readLastActiveAccount()?.did)
    void pending.then(
      value => {
        if (!closed) setConsent(value)
      },
      () => setNotice(_(msg`Could not start authorization.`)),
    )
    return () => {
      closed = true
      void pending.then(value => value.close()).catch(() => {})
    }
  }, [did, prepare, _])

  async function run(task: () => void | Promise<void>) {
    if (busy) return
    setBusy(true)
    setNotice('')
    try {
      await task()
    } catch (error) {
      if (error instanceof MissingPersonalSpace) {
        setMissing(true)
        setPreview(undefined)
        setPage(undefined)
        setTrees([])
      } else if (error instanceof ExistingTreeBackup)
        setNotice(
          _(msg`This collection already has a backup. It was left unchanged.`),
        )
      else
        setNotice(
          _(
            msg`Could not complete this request. Check your account, Space permissions and server availability.`,
          ),
        )
    } finally {
      setBusy(false)
    }
  }

  async function refresh(client: Api) {
    setPreview(undefined)
    const first = await client.listBackups()
    setMissing(false)
    setPage(first)
    // Fetch the active account's saved data instead of copying optimistic edits.
    const saved = await fetchAllCollections(agent)
    if (readLastActiveAccount()?.did === did)
      setTrees(saved.filter(tree => !isOptimisticCollectionId(tree.id)))
  }
  function action(
    label: string,
    task: () => void | Promise<void>,
    disabled = false,
  ) {
    return (
      <Button
        label={label}
        disabled={busy || disabled}
        variant="outline"
        color="primary"
        size="small"
        onPress={() => void run(task)}>
        <ButtonText>{label}</ButtonText>
      </Button>
    )
  }
  return (
    <Dialog.Inner label={_(msg`Private backups`)}>
      <View style={[a.gap_md]}>
        <Text style={[t.atoms.text, a.text_xl, a.font_bold]}>
          <Trans>Private backups</Trans>
        </Text>
        <Text style={t.atoms.text}>
          <Trans>
            Save one copy per collection on your personal data server. Backups
            cannot be overwritten here. Closing this dialog ends the connection.
          </Trans>
        </Text>
        {!api &&
          action(
            _(msg`Authorize with my server`),
            async () => {
              if (!consent) return
              const client = await consent.authorize()
              setApi(client)
              await refresh(client)
            },
            !consent,
          )}
        {api &&
          missing &&
          action(_(msg`Create my private Space`), async () => {
            await api.provision()
            setMissing(false)
            await refresh(api)
          })}
        {api && !missing && action(_(msg`Refresh backups`), () => refresh(api))}
        {busy && (
          <Text accessibilityLiveRegion="polite" style={t.atoms.text}>
            <Trans>Working…</Trans>
          </Text>
        )}
        {!!notice && (
          <Text accessibilityLiveRegion="polite" style={t.atoms.text}>
            {notice}
          </Text>
        )}
        {api && page && (
          <>
            <Text style={[t.atoms.text, a.font_bold]}>
              <Trans>Saved backups</Trans>
            </Text>
            {!page.records.length && (
              <Text style={t.atoms.text}>
                <Trans>No backups yet.</Trans>
              </Text>
            )}
            {page.records.map(record => {
              const name =
                trees.find(tree => tree.id === record.rkey)?.name ?? record.rkey
              return (
                <View key={record.rkey}>
                  {action(_(msg`Preview ${name}`), async () => {
                    setPreview(undefined)
                    setPreview(await api.restore(record))
                  })}
                </View>
              )
            })}
            {page.cursor &&
              action(_(msg`Load more`), async () => {
                const next = await api.listBackups(page.cursor)
                setPage({...next, records: [...page.records, ...next.records]})
              })}
            {preview && (
              <View style={[a.gap_sm, a.p_md, t.atoms.bg_contrast_25]}>
                <Text style={[t.atoms.text, a.font_bold]}>{preview.name}</Text>
                <Text style={t.atoms.text}>
                  <Trans>
                    {preview.items.length} items · Saved collection dated{' '}
                    {new Date(preview.updatedAt).toLocaleString()}
                  </Trans>
                </Text>
                <Text style={t.atoms.text}>{preview.description}</Text>
                <Text style={t.atoms.text}>
                  <Trans>
                    The downloaded JSON file is unencrypted. Keep it private.
                  </Trans>
                </Text>
                {action(_(msg`Download private copy`), () => {
                  if (readLastActiveAccount()?.did !== did)
                    throw new Error('Account changed')
                  return download(preview)
                })}
              </View>
            )}
            <Text style={[t.atoms.text, a.font_bold]}>
              <Trans>Back up a saved collection</Trans>
            </Text>
            {trees
              .filter(tree => !page.records.some(r => r.rkey === tree.id))
              .map(tree => {
                const name = tree.name
                return (
                  <View key={tree.id}>
                    {action(_(msg`Back up ${name}`), async () => {
                      const receipt = await api.backup(tree)
                      setPage({
                        ...page,
                        records: [
                          ...page.records,
                          {
                            rkey: tree.id,
                            cid: receipt.cid,
                            collection: 'com.para.collection.record',
                          },
                        ],
                      })
                      setNotice(_(msg`Backup saved and verified.`))
                    })}
                  </View>
                )
              })}
          </>
        )}
      </View>
    </Dialog.Inner>
  )
}
