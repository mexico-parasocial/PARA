export async function isAvailable(): Promise<boolean> {
  return false
}

export async function share(_appId: string, _imageUri: string): Promise<void> {
  throw new Error('Instagram Stories sharing is unavailable')
}
