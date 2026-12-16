import {File} from 'expo-file-system'

export async function getUriSize(uri: string): Promise<number> {
  const file = new File(uri.startsWith('/') ? `file://${uri}` : uri)
  if (!file.exists) throw new Error('Failed to read image size')
  return file.size
}
