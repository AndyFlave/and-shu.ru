type MusicState = 'enabled' | 'waiting' | 'disabled'

export function useSiteMusic() {
  return useState<MusicState>('site-music', () => 'enabled')
}
