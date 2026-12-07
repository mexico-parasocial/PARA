import {type UriString} from '@atproto/syntax'

import {AtmoEventEmbed} from '#/components/Post/Embed/AtmoEventEmbed'

export function OfficialThreadEvent({uri}: {uri?: UriString}) {
  if (!uri) return null
  return <AtmoEventEmbed view={{uri, title: '', description: ''}} />
}
