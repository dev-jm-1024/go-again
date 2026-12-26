import { useSyncExternalStore } from 'react'

/**
 * 즐겨찾기한 가게의 id를 이 브라우저에 기억한다(localStorage). 서버로 보내지 않는다.
 * 가게 id를 바꾸면 저장한 즐겨찾기가 사라지므로, 공유 링크와 마찬가지로 id는 바꾸지 않는다.
 */

export const FAVORITES_KEY = 'moran:favorites'

/** 즐겨찾기 화면의 주소. 예: …/go-again/?favorites=1 */
export const FAVORITES_PARAM = 'favorites'

/** 저장된 글을 id 목록으로 읽는다. 비었거나 깨졌으면 빈 목록. */
export function parseFavorites(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(value) ? [...new Set(value.filter((v) => typeof v === 'string'))] : []
  } catch {
    return []
  }
}

function load(): string[] {
  try {
    return parseFavorites(localStorage.getItem(FAVORITES_KEY))
  } catch {
    // 저장소를 못 쓰는 브라우저
    return []
  }
}

let favorites = load()
const listeners = new Set<() => void>()

function update(next: string[]) {
  favorites = next
  for (const notify of listeners) notify()
}

/** 저장이 막혀 있어도 화면을 새로 열기 전까지는 기억한다 */
function save(next: string[]) {
  update(next)
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
  } catch {
    // 사생활 보호 모드 등에서 저장이 막히면 무시한다
  }
}

export const addFavorites = (ids: string[]) => save([...new Set([...favorites, ...ids])])

export const removeFavorites = (ids: string[]) => save(favorites.filter((f) => !ids.includes(f)))

/** 없으면 넣고 있으면 뺀다 */
export const toggleFavorite = (id: string) => (favorites.includes(id) ? removeFavorites([id]) : addFavorites([id]))

export const getFavorites = () => favorites

/** 다른 탭에서 바꾼 것도 따라간다. key가 null이면 저장소를 통째로 비운 것이다. */
const onStorage = (e: StorageEvent) => {
  if (e.key === FAVORITES_KEY || e.key === null) update(load())
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

/** 즐겨찾기한 가게의 id. 지금은 목록에 없는 가게의 id도 들어 있을 수 있다. */
export const useFavorites = () => useSyncExternalStore(subscribe, getFavorites)
