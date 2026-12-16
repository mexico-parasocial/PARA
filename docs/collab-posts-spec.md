# Colaboraciones: co-authored posts

> Status: **phases 0–1 built and tested locally, uncommitted (2026-11-17).**
> AppView in the WatZappa worktree `WatZappa-collab`, branch `feat/collab-posts`;
> client in the PARA worktree `PARA-collab`, branch `feat/collab-posts`. Not
> deployed. The migration is applied to no shared database. Nothing has been
> seen rendered in the app. vlpds needs no code change (see 5.6).

## Build status

Phase 0–1 decisions, taken from the proposals in section 10: 5 collaborators,
the 24 h rule for late acceptances, `following` as the default invite setting,
and a re-added collaborator keeps their earlier acceptance.

| Area | Done | Differs from this spec / not yet |
| --- | --- | --- |
| Lexicons | `collab`, `collabAcceptance`, `collabDeclaration`, `defs`, `getPostCollaborators`, `getCollabInvites`, `declineCollabInvite`; `collab` on `app.bsky.feed.defs#postView` | Undo is `declineCollabInvite` with `undo: true`, not a second procedure. No `reasonCollab`. |
| Indexing | Invites, acceptances, declarations; join from either side; eligibility (CP5); cap (CP3); replies refused (CP4); notifications `collab-invite`, `collab-accept` | A post edit is a delete + insert, so deleting a post keeps its invite rows; they are harmless and `getCollabInvites` skips posts that no longer exist. |
| Feeds | `collab` feed items; `getTimeline` and `getAuthorFeed` drop them under an author-collaborator block (CP6) and de-duplicate (CP11); `getParaTimeline` and `getParaAuthorFeed` include collab posts | `com.para.feed.*` lightweight post views carry no collaborators, so FlairFeed and party/community feeds show the author only. |
| Views | `collab` on every hydrated post view, v1 notifications hydrate the collab records | Quoted (embedded) posts are not looked up. |
| Not started | — | Threadgate exemption for collaborators (CP8), engagement fan-out, push copy, Ozone panel, PDS rate limit, everything client-side beyond phase 1. |
| Client | Header byline ("and luis", "and 3 more") in `PostMeta`; collaborator avatar on the feed avatar; standalone byline on the thread anchor; Colaboradores sheet with Follow buttons and the author's pending list | Quote embeds, notification items, composer, invite inbox and settings are later phases. |

Evidence: `packages/bsky/tests/para-collab.test.ts` (11 cases) passes. In the
timeline, author-feed, blocks, notifications and reposts suites, the same 30
tests fail on the clean base commit as with this change; none are new.

## 1. What it is

A **collab post** is one post with more than one author. The original author
invites up to N accounts as collaborators. Each invitee accepts or declines. Once
someone accepts:

- the post's header names both accounts ("ana y 3 más"), and tapping it opens a
  **Colaboradores** sheet with a Follow button for each account
- the post appears on each collaborator's profile
- the post reaches each collaborator's followers in the Following timeline
- there is **one** post: likes, replies, quotes, highlights and votes are shared
  because they all point at the same URI

This matches Instagram's collab posts. Rules taken from Instagram's help page
(help.instagram.com/291200585956732) and the two reference screenshots:

| Instagram behaviour | Adopted? |
| --- | --- |
| The original author invites, the invitee accepts or declines | Yes |
| The author can add or remove collaborators at any time, including after posting | Yes |
| The collaborator can leave at any time | Yes |
| A block in either direction ends the collaboration | Yes |
| The post stays on the author's profile when a collaboration ends | Yes |
| The author owns the post: deleting it removes it everywhere | Yes |
| The author's settings govern the post (visibility, replies) | Yes. PARA has no private accounts, so this means threadgate and postgate |
| Author deactivates: the post disappears everywhere, and comes back on reactivation | Yes |
| Header shows "a y N más", stacked avatars, a sheet listing collaborators | Yes |

### 1.1 PARA constraints that shape the design

- **No reposts.** vlpds refuses `app.bsky.feed.repost` (`vlpds/src/para.rs`), and
  `agents.md` says any upstream sync must keep reposts absent. A collab is
  different from a repost because it requires the author's invitation plus the
  collaborator's consent, and it names both people as authors. The design must
  not give users a way to push someone else's post to their followers on their
  own. That is why the author's invite is required, not just the collaborator's
  acceptance.
- **Consent spans two repos.** The invite is in the author's repo and the
  acceptance is in the collaborator's, so the AppView checks both when it reads
  the post. PARA used this offer → acceptance shape for community moderators
  (`roleOffer` / `roleAcceptance`, commit `32c24afc0`) before communities became
  accounts on 2026-11-11. For personal accounts, which each write their own
  repo, the shape still fits.
- **Both post collections exist.** The composer writes `app.bsky.feed.post` by
  default and `com.para.post` for policy, meme and community posts
  (`src/lib/api/index.ts`). Collabs must work for both.

## 2. Rules

| #   | Rule |
| --- | ---- |
| CP1 | **Only the author invites.** Collaborators are listed in a record in the author's repo. A record in any other repo cannot add anyone. |
| CP2 | **Nobody is a collaborator without accepting.** A collaborator is valid only when the author's invite names them **and** their own acceptance record names the post. Both are checked when the post is read, never trusted from one side. |
| CP3 | **At most 5 collaborators** (Instagram's current limit). Enforced by `maxLength` in the lexicon and again by the AppView, which ignores invitees past the 5th. |
| CP4 | **Root posts only.** Replies cannot have collaborators. The first post of a thread can; the rest of the thread stays the author's. Quote posts can. |
| CP5 | **Invitation settings decide eligibility.** Each account chooses who can invite them: everyone, people they follow (default), or nobody. Invites that break the setting are ignored when indexed. They raise no notification and never become valid. |
| CP6 | **A block in either direction ends the collab**, between the author and that collaborator only. It is checked at read time, so unblocking restores it if both records still exist. |
| CP7 | **Removal is not deletion.** Author removes a collaborator: the invite is edited. A collaborator leaves: their acceptance is deleted. In both cases the post stays on the author's profile. |
| CP8 | **The author owns the post.** Only the author can edit the invite list, delete the post, or set the threadgate/postgate. Collaborators can always reply, whatever the threadgate says. |
| CP9 | **Declining is private.** A decline is stored by the AppView, not in a public repo record, so nobody can list who refused whom. |
| CP10 | **Adding or removing collaborators never changes the post's CID.** Collaborators live in a separate record, so existing likes, replies and quotes (which strong-ref the CID) stay valid. |
| CP11 | **One post per timeline.** If a viewer follows the author and two collaborators, the post appears once. |

## 3. Data model (lexicons)

Three new records and some view and endpoint lexicons. NSIDs sit under
`com.para.feed` alongside `getTimeline` and the rest.

### 3.1 `com.para.feed.collab`: the author's invite list

Lives in the **author's** repo. Its rkey is the **post's rkey**, the same
convention as `app.bsky.feed.threadgate` and `postgate`, so the post URI gives the
collab URI without a lookup.

```json
{
  "lexicon": 1,
  "id": "com.para.feed.collab",
  "defs": {
    "main": {
      "type": "record",
      "key": "tid",
      "description": "Accounts the author invites to co-author a post. Record key must match the post's. A collaborator is valid only once they publish a com.para.feed.collabAcceptance naming this post.",
      "record": {
        "type": "object",
        "required": ["post", "invitees", "createdAt"],
        "properties": {
          "post": { "type": "string", "format": "at-uri" },
          "invitees": {
            "type": "array",
            "maxLength": 5,
            "items": { "type": "ref", "ref": "#invitee" }
          },
          "createdAt": { "type": "string", "format": "datetime" }
        }
      }
    },
    "invitee": {
      "type": "object",
      "required": ["did", "invitedAt"],
      "properties": {
        "did": { "type": "string", "format": "did" },
        "invitedAt": { "type": "string", "format": "datetime" }
      }
    }
  }
}
```

- Created in the **same `applyWrites`** as the post, the way the threadgate is
  today, so the post and its invites land atomically.
- Adding or removing people later uses `putRecord`. Deleting the record removes
  every collaborator.
- The array order is the display order in the header and the sheet.

### 3.2 `com.para.feed.collabAcceptance`: a collaborator's yes

Lives in the **collaborator's** repo.

```json
{
  "lexicon": 1,
  "id": "com.para.feed.collabAcceptance",
  "defs": {
    "main": {
      "type": "record",
      "key": "tid",
      "description": "A collaborator's acceptance of an invitation to co-author a post. It counts only while the author's com.para.feed.collab for that post lists this account.",
      "record": {
        "type": "object",
        "required": ["subject", "createdAt"],
        "properties": {
          "subject": { "type": "ref", "ref": "com.atproto.repo.strongRef", "description": "The post being co-authored." },
          "createdAt": { "type": "string", "format": "datetime" }
        }
      }
    }
  }
}
```

- "Leave this collaboration" deletes the record.
- It strong-refs the **post**, not the invite. The invite list is mutable, and an
  acceptance should survive the author adding a third person.
- An acceptance that arrives before the invite (the firehose carries two repos,
  so order is not guaranteed) is still indexed. It becomes valid when the invite
  shows up (5.2).

### 3.3 `com.para.feed.collabDeclaration`: who can invite me

Lives in each account's repo with rkey `self`. Same pattern as
`chat.bsky.actor.declaration`'s `allowIncoming`.

```json
{ "allowInvites": { "type": "string", "knownValues": ["all", "following", "none"] } }
```

When the record is missing, the default is `following`: only people you follow
can invite you. That stops strangers from spamming invites.

### 3.4 Views and endpoints

| NSID | Kind | Purpose |
| --- | --- | --- |
| `com.para.feed.defs#collabView` | def | `{ author: profileViewBasic, collaborators: profileViewBasic[], pendingCount? , viewer?: { state: 'invited' \| 'accepted', acceptance?: at-uri } }`. `pendingCount` is returned only to the author. |
| `com.para.feed.getPostCollaborators` | query | Full list for the Colaboradores sheet. Includes pending invitees, each with `state`, but only when the caller is the author. |
| `com.para.feed.getCollabInvites` | query | The caller's pending invites with hydrated post views, paginated. Feeds the invites inbox. |
| `com.para.feed.declineCollabInvite` | procedure | Private decline (CP9). Takes the post URI. Idempotent. |
| `com.para.feed.undeclineCollabInvite` | procedure | Undo a decline, while the invite still exists. |

**Attaching collaborators to posts.** Every `postView` the AppView returns gets an
optional `collab` field (`#collabView`). That includes timelines, author feeds,
threads, `getPosts`, quote embeds and notifications. `app.bsky.feed.defs#postView`
is an upstream lexicon, so the field is added through WatZappa's
`lexicons-overrides/` (the mechanism already used for other app.bsky overrides),
and PARA's `com.para.feed.getAuthorFeed#postView` gets the same field. Clients
that don't know the field ignore it.

## 4. Lifecycle

```
Author                      AppView                         Collaborator
──────                      ───────                         ────────────
applyWrites[post, collab] ─► index invite (CP5 check)
                            notif collab-invite ──────────► sees invite (notif + inbox)
                                                             accept: create collabAcceptance
                            index acceptance ◄──────────────┘
                            valid? (CP2, CP6)
                            ├─ feed_item for collaborator
                            └─ notif collab-accept ─► author
                                                             decline: declineCollabInvite (private)
putRecord collab (−did) ──► invalidate, drop feed_item
                                                             leave: delete collabAcceptance
                            invalidate, drop feed_item ◄─────┘
delete post ──────────────► cascade: invites, acceptances' feed_items, notifs
```

**States for one (post, invitee) pair**

| Invite lists did | Acceptance exists | Declined | Block either way | Shown as |
| --- | --- | --- | --- | --- |
| yes | no | no | no | *pending* (author's sheet + invitee's inbox) |
| yes | no | yes | no | hidden everywhere (the author still sees "pending", so nothing leaks) |
| yes | yes | n/a | no | **collaborator** |
| yes | yes | n/a | yes | hidden. Unblocking restores it |
| no | yes | n/a | n/a | orphan acceptance: ignored. The collaborator's own "Remove me" can still clean it up |

## 5. Backend: AppView (WatZappa `packages/bsky`)

### 5.1 Migration

New migration in `src/data-plane/server/db/migrations/` plus table types in
`db/tables/`:

```
post_collab_invite
  postUri      text  ┐ PK
  subjectDid   text  ┘
  authorDid    text
  collabUri    text            -- the com.para.feed.collab record
  position     int             -- display order
  invitedAt    text
  eligible     boolean         -- passed CP5 when indexed
  indexedAt    text
  index (subjectDid, invitedAt desc)   -- invites inbox
  index (collabUri)                     -- edits/deletes of the collab record

post_collab_acceptance
  uri          text PK
  creator      text            -- collaborator
  postUri      text
  postCid      text
  createdAt    text
  indexedAt    text
  unique (creator, postUri)    -- one acceptance counts per pair; keep the earliest
  index (postUri)

post_collab_decline            -- private, not from any repo
  actorDid     text  ┐ PK
  postUri      text  ┘
  createdAt    text

collab_declaration
  creator      text PK
  allowInvites text
```

`feed_item.type` gets a third value, `'collab'`, next to `'post'` and `'repost'`
(the repost value stays in the schema but nothing writes it in PARA).

### 5.2 Indexing plugins

New files in `src/data-plane/server/indexing/plugins/`, registered next to
`thread-gate.ts` and `post-gate.ts`:

- **`para-collab.ts`** (`com.para.feed.collab`)
  - Rejects the record if its rkey ≠ the post's rkey, if the post's DID ≠ the
    repo, or if the post is a reply (CP1, CP4).
  - Diffs the new invitee list against `post_collab_invite` for that `collabUri`.
    Inserts added invitees, deletes removed ones, and updates `position`.
  - Computes `eligible` for each new invitee from `collab_declaration` and
    `follow` (CP5), and caps the list at 5 (CP3).
  - For each **newly eligible** invitee: if an acceptance already exists, it calls
    `activate()`. Otherwise it emits a `collab-invite` notification.
  - For each **removed** invitee: calls `deactivate()`.
  - On delete: deactivates everyone and deletes all invite rows.
- **`para-collab-acceptance.ts`** (`com.para.feed.collabAcceptance`)
  - Insert: stores the row. If a matching eligible invite exists, calls
    `activate()` and notifies the author with `collab-accept`. Also clears any
    `post_collab_decline` row for the pair.
  - Delete: calls `deactivate()`.
- **`para-collab-declaration.ts`**: upserts `collab_declaration`. Turning invites
  **off** does not end existing collabs; it only affects future invites.

`activate(postUri, did)` inserts a `feed_item` row:
`{ type: 'collab', uri: <acceptance uri>, postUri, originatorDid: did, sortAt: post.sortAt }`.
`deactivate()` deletes it.

> **Decision needed: `sortAt` for late acceptances.** Using the post's time keeps
> the timeline honest, but an invite accepted three days later lands deep in
> followers' feeds and nobody sees it. Instagram appears to surface it as new.
> Proposal: `sortAt = post.sortAt` if accepted within 24 h, otherwise the
> acceptance's `indexedAt`.

**Cascades**, added to existing plugins:

- `post.ts` / `para-post.ts` `deleteFn`: delete `post_collab_invite`, the
  `feed_item` rows with `postUri`, and `collab-*` notifications for the post.
  Acceptance rows stay (they belong to other repos) but become orphans.
- `block.ts`: nothing is written. Blocks are evaluated at read time (CP6), and
  `feed_item` rows are filtered in the timeline query (5.3).
- Account deletion and takedown: the existing actor-status handling already hides
  the author's posts. Collab rows for a deleted DID are purged in the same job
  that purges its other records.

### 5.3 Feeds

| Endpoint | Change |
| --- | --- |
| `getTimeline` (`routes/feeds.ts`, uses `feed_item`) | `'collab'` items arrive through `originatorDid`, which needs no query change. **Dedupe by `postUri`** before pagination trims (CP11): keep the earliest `sortAt`, and prefer the author's own item. Drop `'collab'` items when the author and collaborator block each other. |
| `getParaTimeline` (queries `para_post` joined to `follow` on `creator`) | Add a third branch next to `followQb` and `selfQb`: `para_post ⋈ post_collab_acceptance ⋈ post_collab_invite(eligible) ⋈ follow(subjectDid = acceptance.creator)`. Merge the branches and dedupe by `uri`. The party, community, flair and postType filters apply to all three. |
| `getAuthorFeed` | Collab items have `originatorDid = collaborator`, so they show on the collaborator's profile automatically. Add filter `posts_with_collabs` (default for the Posts tab), and keep `posts_no_replies` behaving as before so existing callers see no change. |
| `getParaAuthorFeed` | Same union as `getParaTimeline`, keyed on `actorDid`. |
| Custom feeds and Discover | They return post URIs, and the `collab` field is hydrated like any other. Nothing else changes. |
| `searchPosts` | Optional, phase 2: `from:handle` also matches posts where the handle is an accepted collaborator. |

### 5.4 Hydration and views

- **`hydration/feed.ts`**: new `getPostCollabs(postUris)` batch. One dataplane
  call returns invites and acceptances for all the URIs in the page. It joins into
  `HydrationState.postCollabs`.
- Add the author and every candidate collaborator to the profile set, so the
  existing block and mute hydration covers them in the same round trip.
- **`views/index.ts` `post()`**: builds `collab` from accepted pairs that pass
  CP6. Only when the viewer is the author does it also include `pendingCount`, and
  it sets `viewer.state` when the viewer is an invitee or collaborator.
- **Viewer moderation:** if the viewer blocks or mutes a collaborator, that
  collaborator is left out of the header for that viewer and the post still shows,
  since the author owns it. If the viewer blocks the **author**, the post is hidden
  as today, even when it arrives through a collaborator's feed item.
- **`feedViewPost()`**: `'collab'` items get no `reason`, because Instagram shows
  none: the header already names everyone. Add `reasonCollab { by }` to the lexicon
  anyway, but don't render it, so debugging and analytics can tell why an item
  showed up.

### 5.5 Notifications

New reasons in `api/app/bsky/notification/constants.ts`, `listNotifications`
`knownValues`, and the dataplane enum:

| Reason | To | Subject | When |
| --- | --- | --- | --- |
| `collab-invite` | invitee | post | Invite becomes eligible |
| `collab-accept` | author | post | Acceptance validates |
| `collab-removed` | collaborator | post | Optional: author removed you. Silent by default, which is what Instagram does |

**Engagement fan-out:** in `like.ts`, `post.ts` (replies, quotes, mentions) and
the PARA vote and highlight plugins, `notifsForInsert` also notifies **accepted**
collaborators, not only the post's author. It skips the actor themselves and
respects each recipient's notification preferences and activity-subscription
filters. Grouping (`multi-post-like` etc.) works as it already does.

**Push:** new reasons need copy and deep links in the push service. Invite pushes
open the invite card. Accept pushes open the post.

**Preferences:** add `collab` to `app.bsky.notification.getPreferences` /
`putPreferencesV2` so users can mute invite or accept pushes. Invites stay
**in-app on** by default, otherwise nobody would ever accept.

### 5.6 PDS (vlpds) and relay

- vlpds stores any valid record, and `para::check` only gates reposts, frozen
  civic collections and ballots. The new NSIDs pass with **no code change**.
  Verify that the lexicons are registered wherever vlpds validates `com.para.*`
  schemas, so records aren't stored unvalidated.
- **Spam limit:** add a per-DID write rate for `com.para.feed.collab` creates
  (e.g. 50/day) in vlpds' rate limiter. The AppView's CP5 eligibility check is the
  real defence, and this limit is defence in depth.
- Relay: nothing to change.

### 5.7 Moderation (Ozone)

- A report on the post targets the author's post as today. The subject panel
  lists collaborators (read from `getPostCollaborators`) so moderators see who else
  is attached.
- A **takedown of the post** hides it for everyone, collaborators included.
- A **takedown of a collaborator's account** removes them from every header and
  drops their `feed_item` rows from reads. Other authors' posts are unaffected.
- Reporting a collab invite as spam: the invite card's "…" menu has "Report",
  which reports the post with reason `spam` and also declines the invite.

### 5.8 Threadgate and postgate (CP8)

- `views.userReplyDisabled()`: accepted collaborators are always allowed to
  reply, the way the author always is.
- The postgate's quote and embedding rules stay the author's. Collaborators
  cannot detach quotes.
- Hidden replies remain the author's control. A collaborator can hide replies
  only on their own posts.

## 6. Frontend: PARA app

### 6.1 Composer: invite collaborators

- **Entry point:** a "Colaboradores" row in the post-settings sheet next to the
  threadgate/postgate controls (`view/com/composer/threadgate/`), and a person+
  icon in the keyboard accessory. Disabled for replies and for posts after the
  first in a thread (CP4).
- **Picker dialog** (`#/components/Dialog`), new under
  `src/view/com/composer/collab/`:
  - Search uses the existing actor typeahead (the hook behind mention
    autocomplete).
  - Each result shows an eligibility state, using the profile's
    `associated.collab.allowInvites` plus the viewer's follow state:
    *Invitable*, *Solo acepta invitaciones de quienes sigue*, *No acepta
    invitaciones*, or *Bloqueado*. Ineligible rows are disabled with that reason.
  - Selected accounts appear as chips (max 5, with a counter "2/5"). Chips can be
    reordered, which sets the display order. Communities appear too (6.8).
- **Draft state:** add `collaborators: {did, handle, avatar}[]` to the composer
  state reducer (`view/com/composer/state/`) and to saved drafts
  (`view/com/composer/drafts/`).
- **Preview:** the composer header shows the stacked avatars and
  "tú y ana" while editing, so the author sees what followers will see.
- **Write:** in `createThread()` (`src/lib/api/index.ts`), when
  `thread.collaborators.length > 0`, push a `com.para.feed.collab` create with the
  first post's rkey into the same `writes` array as the threadgate. This works for
  both `app.bsky.feed.post` and `com.para.post`.

### 6.2 Post header: "a y N más"

`src/view/com/util/PostMeta.tsx` and the thread-anchor header:

- With 0 collaborators, unchanged.
- With 1: `<Author> y <Collaborator>`, both names tappable to their profiles.
- With 2 or more: `<Author> y {count} más`, matching the reference screenshot.
  Tapping it opens the sheet.
- **Avatar:** two overlapping circles, author in front and the first collaborator
  behind, offset about 40%. New `UserAvatarStack` component in
  `src/components/`, sized like the existing post avatar.
- Truncation: the author's name never truncates before " y N más" does.
- Accessibility label: "Publicado por ana, con luis, eva y 1 más. Ver
  colaboradores."
- Apply the same header to quote embeds (compact: "ana +2"), notification
  previews, the post thread anchor, the video feed overlay, search results, and the
  web embed and OG card (`bskyembed/`, `bskyogcard/`).

### 6.3 Colaboradores sheet

New `src/components/dialogs/CollaboratorsDialog.tsx`, a bottom sheet on native
and a modal on web:

- Title "Colaboradores". Rows show avatar, handle, display name and a
  Follow/Siguiendo button, using the existing follow mutation and profile shadow
  so the state stays in sync everywhere. The author is listed first.
- Data comes from `getPostCollaborators`, with the `collab` field already on the
  post as `placeholderData`, so the sheet opens instantly.
- **Author's view** adds pending invitees with a "Pendiente" tag, a "Quitar"
  action on each row, and "Invitar colaborador" at the bottom while there are
  fewer than 5.
- **A collaborator's own row** gets "Quitarme de esta publicación".

### 6.4 Accepting invites

- **Notification item** (`view/com/notifications/NotificationFeedItem.tsx`) for
  `collab-invite`: "**ana** te invitó a colaborar", a compact post preview, and
  inline **Aceptar** / **Rechazar** buttons. After acting, the buttons collapse to
  "Aceptaste" / "Rechazaste · Deshacer".
- **Invites inbox:** a "Invitaciones de colaboración" row at the top of
  Notifications whenever `getCollabInvites` is non-empty. It opens a list screen
  (`src/screens/CollabInvites/`) for invites that scrolled away.
- **Before accepting**, a confirmation explains: "Esta publicación aparecerá en
  tu perfil y la verán tus seguidores. Puedes quitarte cuando quieras."
- **Accept** creates `collabAcceptance` with a strongRef to the post's
  `uri` + `cid`, optimistically through the post shadow.
- **Decline** calls `declineCollabInvite`. The notification stays, marked as
  declined.
- `collab-accept` notification for the author: "**luis** aceptó colaborar en tu
  publicación."

### 6.5 Managing after posting

Post "…" menu (`PostMenu`):

| Viewer | Items |
| --- | --- |
| Author | "Administrar colaboradores", which opens the sheet in edit mode and writes `putRecord` on `com.para.feed.collab`. Removing the last collaborator deletes the record. |
| Collaborator | "Quitarme de esta publicación", which deletes the acceptance after confirming. |
| Pending invitee | "Aceptar invitación" / "Rechazar invitación" |

### 6.6 Profile

- The Posts tab uses `filter: posts_with_collabs`. Collab posts show the shared
  header, so the profile owner's posts and collabs are distinguishable.
- Optional: a "Colaboraciones" chip filter in the profile feed header.
- Pinning: a collaborator can pin a collab post. Check that the pinned-post
  validation (`viewerPinned`) accepts a post whose author ≠ profile owner when the
  owner is an accepted collaborator.
- Profile post counts (`para-profile-stats`) count only posts the user authored.

### 6.7 Settings

Settings → Privacidad y seguridad → **Colaboraciones**:

- "¿Quién puede invitarte a colaborar?": Todos / Personas que sigues /
  Nadie. This writes `com.para.feed.collabDeclaration`.
- "Invitaciones pendientes" opens the inbox.
- Notification settings get a "Colaboraciones" section with in-app and push
  toggles for invites and acceptances.

### 6.8 State, caching, plumbing

- **Post shadow** (`src/state/cache/post-shadow.ts`): add `collabViewerState` and
  `collaborators` so accept, leave and remove update every rendered copy without a
  refetch.
- **Queries** go in `src/state/queries/collab.ts`: `usePostCollaboratorsQuery`,
  `useCollabInvitesQuery`, `useAcceptCollabMutation`,
  `useDeclineCollabMutation`, `useLeaveCollabMutation`,
  `useUpdateCollaboratorsMutation`. On success, invalidate the author feed of the
  viewer and of the author, the notifications list, and `getPostCollaborators`.
- **Lexicon typings:** in WatZappa, run `make codegen` and register the new
  routes with `server.add` from the generated schemas (`pnpm lex:install` in
  `packages/bsky`), not with hand-written `LexiconDoc`s. In PARA, copy the
  lexicons into `lexicons/com/para/feed/`, run `pnpm lexicons:generate`, and add
  the NSIDs to `src/lib/api/para-lexicons.ts`.
- **Repost guard:** extend `src/lib/__tests__/no-reposts.test.ts` so it still
  passes. Collab code must not import `RepostButton` or write
  `app.bsky.feed.repost`.
- **Feature gate:** wrap the composer entry and the settings screen in a feature
  flag (`src/analytics/features/`). Rendering received collab headers is
  **not** gated, so posts look right for everyone from day one.
- **Analytics:** `collab:invite_sent`, `collab:invite_accepted`,
  `collab:invite_declined`, `collab:left`, `collab:removed`,
  `collab:sheet_opened`.
- **i18n:** all copy through Lingui. Add plurals for "y {count} más".
- **testIDs** on the picker, chips, header, sheet rows and invite buttons, for the
  Maestro/E2E flows.

### 6.9 PARA-specific extensions (phase 2)

- **Community accounts as collaborators.** A community co-signs a post. Since
  2026-11-11 communities are accounts and every community write goes through
  `communityAct` (`lib/api/community-act.ts`), where the host PDS decides on the
  spot whether the actor may act. Accepting or leaving a collab therefore needs
  two new `communityAct` actions (`collabAccept`, `collabLeave`) that a moderator
  or owner may perform. The PDS writes the `collabAcceptance` into the
  community's repo. Inviting a community follows the community's own
  `collabDeclaration`.
- **Co-sponsored policies.** For `com.para.post` with `postType: 'policy'`, show
  collaborators as "Coautores" on the policy card and in Data → Policies, like
  co-sponsors of a bill.

## 7. Edge cases checklist

| Case | Behaviour |
| --- | --- |
| Acceptance indexed before the invite | Stored; activates when the invite arrives |
| Invitee accepts, then the author removes and re-adds them | The old acceptance still names the post, so they are a collaborator again without re-accepting. **Decision needed:** require re-acceptance? Proposal: no, the consent is per post |
| The author edits the post (`putRecord`) and the CID changes | The acceptance strong-refs the old CID. It is still valid (match on URI), but the sheet shows "editada después de aceptar" to the collaborator |
| The invitee changes their setting to "nadie" after accepting | Existing collab stays (CP5 applies to new invites only) |
| The invitee unfollows the author while the invite is pending | Eligibility is fixed when indexed. The pending invite stays |
| Blocks between collaborators (not involving the author) | Irrelevant. Each pair is author ↔ collaborator |
| The viewer follows the author and collaborators | One timeline item (CP11) |
| A collaborator deactivates | Hidden from headers and the sheet. The post stays. Restored on reactivation |
| The author deactivates | Post hidden everywhere. Restored on reactivation |
| The author deletes the post | All collaborator feed items vanish. Orphan acceptances are harmless; client "…" menus can offer cleanup |
| Labels on the post | Apply everywhere as today. Self-labels come from the author's record |
| Self-invite or duplicate DIDs | Ignored when indexed |
| More than 5 invitees written by a third-party client | First 5 eligible ones kept |
| Third-party atproto clients | They see a normal post by the author. Collaborators who use other clients see invites only if that client supports them |

## 8. Testing

**AppView (WatZappa, vitest/jest with the dev-env PDS):**
- Indexing in every order: invite then accept, accept then invite, invite edited,
  collab deleted, post deleted, acceptance deleted.
- Eligibility matrix for CP5: all / following / none × follows / doesn't.
- Blocks both ways, then unblock (CP6).
- Timeline dedupe with author plus 2 collaborators followed (CP11), for both
  `getTimeline` and `getParaTimeline`, including the party, community and flair
  filters.
- Author feed: a collab appears on the collaborator's profile only after
  acceptance.
- Notification fan-out: a like on a collab post notifies the author and each
  accepted collaborator once, never the liker.
- `collab` field hydration: viewer as author, invitee, collaborator, stranger, and
  someone who blocks a collaborator.
- Threadgate: a collaborator can reply under a "nobody" threadgate.

**PARA client (jest, colocated):**
- Composer reducer handles collaborators; drafts round-trip them.
- `createThread()` emits exactly one `com.para.feed.collab` write with the first
  post's rkey, and none for replies.
- `PostMeta` header strings for 0, 1, 2 and 5 collaborators, plus truncation.
- Post shadow updates on accept and leave.

**E2E (Maestro / TesterArmy, see `docs/TESTERARMY_E2E.md`):**
two accounts. A invites B; B accepts from the notification; the post appears on
B's profile and in C's timeline (C follows only B); B leaves; the post disappears
from B's profile and C's timeline and stays on A's profile.

## 9. Rollout

| Phase | Scope |
| --- | --- |
| 0 | Lexicons agreed and synced into WatZappa and PARA. Migration written. |
| 1 | AppView: indexing, hydration, `collab` field, endpoints, notification reasons. Clients render collab headers and the sheet (read-only). Deployable before anyone can create collabs. |
| 2 | Client: accept and decline (notification + inbox), leave, settings. |
| 3 | Client: composer picker and "Administrar colaboradores", behind a feature flag. Internal accounts first. |
| 4 | Engagement notification fan-out, push copy, Ozone panel, rate limit. Flag on for everyone. |
| 5 | Community collaborators, policy co-sponsors, `searchPosts` by collaborator. |

Phase 1 ships before phase 3 so that by the time anyone can create a collab,
every client in use can display it.

## 10. Decisions needed before building

1. **Collaborator limit:** 5 (Instagram) or fewer for civic posts?
2. **`sortAt` for late acceptances** (5.2): post time, acceptance time, or the
   proposed 24 h rule?
3. **Default invite setting:** `following` (proposed, anti-spam) or `all`?
4. **Re-adding a removed collaborator:** reuse the old acceptance (proposed) or
   require a fresh one?
5. **Engagement notifications to collaborators:** on by default (Instagram) or
   opt-in?
6. **Communities as collaborators** in v1 or phase 5?

## 11. Phase 2 plan: answering invitations

Goal: an invitee can accept, decline (and undo), and later leave; the author
hears about acceptances; anyone can choose who may invite them. Creating
collabs (composer picker, "Administrar colaboradores") stays in phase 3.

### 11.1 Gaps phase 1 left that phase 2 depends on

- **Grouped notifications drop collab reasons.** PARA's Notifications screen
  reads `app.bsky.notification.getGroupedNotifications`. Its `kind` union is
  upstream's, and the AppView returns nothing for a reason it does not know
  (`views.notificationGroup` default, `grouping.ts` availability). Collab
  notifications only show in the v1 `listNotifications` today.
- **Removed invitees keep their notification.** It points at the author's
  collab record, which still exists. It must be hidden when read.
- **Profiles do not say who accepts invitations.** Not needed for phase 2: the
  settings screen reads the viewer's own record. Phase 3's picker needs it.

### 11.2 Backend (WatZappa `feat/collab-posts`)

| # | Work | Where |
| --- | --- | --- |
| B1 | Override `app.bsky.notification.getGroupedNotifications` with two kinds: `collabInviteNotification {actor, post}` (never grouped) and `collabAcceptGroup {post, items: actor[]}` (several acceptances of one post group together) | `lexicons-overrides/app/bsky/notification/getGroupedNotifications.json`, then `pnpm lex:update-local` |
| B2 | Parse both reasons as reasons with a subject, group accepts by post, build the kinds | `api/app/bsky/notification/grouping/grouping.ts`, `getGroupedNotifications.ts`, `views/index.ts` `notificationGroup` |
| B3 | Hydrate the subject posts for both reasons | `hydration/hydrator.ts` `hydrateGroupedNotifications` |
| B4 | Availability: an invite notification shows only while the post exists and the author's invite still lists the recipient; an accept only while the acceptance exists. Apply the same rule to v1 `listNotifications` | grouping availability, `listNotifications.ts` filter |
| B5 | Tests: grouped notifications for invite and accept, grouping of two acceptances, invite hidden after removal | `tests/para-collab.test.ts` |

### 11.3 Client (PARA `feat/collab-posts`)

| # | Work | Where |
| --- | --- | --- |
| C1 | Copy the B1 override into `lexicons/`, `pnpm lexicons:generate` | `lexicons/app/bsky/notification/` |
| C2 | Mutations: accept (create `collabAcceptance` with the post's `uri` + `cid`), decline and undo (`declineCollabInvite`), leave (delete the acceptance named by `collab.viewer.acceptance`). On success invalidate `getCollabInvites`, `post-collaborators` and the viewer's author feed | new `src/state/queries/collab.ts` |
| C3 | Optimistic state: add `collabViewer` to `PostShadow` and merge it into `post.collab.viewer`, so every copy of the post updates before the firehose catches up | `src/state/cache/post-shadow.ts` |
| C4 | Notification kinds: hydrate the two new kinds, add them to the view types and the `NotificationItem` switch (it ends in `satisfies never`, so the compiler lists every place) | `state/queries/notifications/grouped/hydrate.ts`, `types.ts`, `screens/Notifications/components/NotificationItem/` |
| C5 | Invite item: "**ana** invited you to collaborate", compact post preview, inline **Accept** / **Decline**. After acting: "You accepted" / "You declined · Undo". Accept item: "**luis** accepted your invitation" / "**luis** and 2 others accepted" | new `kinds/collab.tsx` |
| C6 | Confirmation before accepting: "This post will appear on your profile and your followers will see it. You can remove yourself at any time." | `#/components/Prompt` |
| C7 | Invitations inbox: route `CollabInvites` (`/notifications/collab-invites`) listing `getCollabInvites` with the same row as C5; an "Invitations to collaborate · N" row at the top of Notifications when N > 0 | `src/screens/CollabInvites/`, `Navigation.tsx`, `routes.ts`, `lib/routes/types.ts`, `screens/Notifications/index.tsx` |
| C8 | Post menu: a pending invitee gets "Accept invitation" / "Decline invitation"; a collaborator gets "Remove me from this post" (with a confirmation) | `components/PostControls/PostMenu/PostMenuItems.tsx` |
| C9 | Colaboradores sheet: the viewer's own row gets "Remove me from this post" | `components/Post/Collab/CollaboratorsDialog.tsx` |
| C10 | Settings → Privacy and security → **Collaborations**: Everyone / People you follow / No one, writing `collabDeclaration/self`; a missing record reads as "People you follow". Link to the inbox. Model on `ActivityPrivacySettings.tsx` | new `screens/Settings/CollabPrivacySettings.tsx`, route, link in `PrivacyAndSecuritySettings.tsx` |
| C11 | Analytics `collab:invite_accepted`, `collab:invite_declined`, `collab:left`; testIDs on every button; Lingui strings | `src/analytics/features/` |
| C12 | Tests: mutation optimistic and rollback paths, grouped-hydrate fixtures for both kinds, `NotificationItem` rendering of C5 states | colocated `*.test.ts(x)`, `grouped/__fixtures__` |

### 11.4 Order

1. Before starting: see phase 1 rendered in the app and commit both branches, so
   phase 2 diffs stay reviewable.
2. B1–B5, then C1 (the client cannot type the new kinds before the lexicon).
3. C2–C3, then C4–C6 (accept and decline from notifications is the core loop).
4. C7–C9, then C10–C12.
5. Verify end to end with two accounts on the local stack: invite (raw record
   until phase 3), accept from the notification, see the post on the
   collaborator's profile and a follower's timeline, leave, decline and undo.

### 11.5 Decisions needed

1. Confirm before every acceptance, or only the first time?
2. Should invitations expire (for example after 30 days) or stay until answered?
3. Should "Remove me from this post" notify the author (`collab-removed`, off in
   the spec), or stay silent like Instagram?
4. Until the composer exists (phase 3), are invites made by script acceptable
   for testing, or should a minimal "Invite collaborators" entry come forward
   into phase 2?
