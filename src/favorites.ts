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
/** 저장에 실패한 뒤로는 저장소가 화면보다 옛날 것이므로 다시 읽지 않는다 */
let saveFailed = false
const listeners = new Set<() => void>()

function update(next: string[]) {
  favorites = next
  for (const notify of listeners) notify()
}

/** 저장소를 다시 읽는다. 듣지 않는 동안(추천 화면, 뒤로 가기로 되살아난 페이지) 다른 탭이 바꾼 것을 놓치지 않게 한다. */
function refresh() {
  if (saveFailed) return
  const stored = load()
  if (stored.join() !== favorites.join()) update(stored)
}

/** 저장이 막혀 있어도 화면을 새로 열기 전까지는 기억한다 */
function save(next: string[]) {
  update(next)
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
    saveFailed = false
  } catch {
    // 사생활 보호 모드 등에서 저장이 막히면 무시한다
    saveFailed = true
  }
}

/** 넣고 뺄 때는 늘 저장소의 지금 값에서 시작한다. 다른 탭이 저장한 것을 옛 목록으로 덮어쓰지 않게 한다. */
export function addFavorites(ids: string[]) {
  refresh()
  save([...new Set([...favorites, ...ids])])
}

export function removeFavorites(ids: string[]) {
  refresh()
  save(favorites.filter((f) => !ids.includes(f)))
}

/** 없으면 넣고 있으면 뺀다. 넣을지 뺄지는 화면에 보이던 별을 따른다. */
export const toggleFavorite = (id: string) => (favorites.includes(id) ? removeFavorites([id]) : addFavorites([id]))

export const getFavorites = () => favorites

/** 다른 탭에서 바꾼 것도 따라간다. key가 null이면 저장소를 통째로 비운 것이다. */
const onStorage = (e: StorageEvent) => {
  if (e.key === FAVORITES_KEY || e.key === null) update(load())
}

/** 뒤로 가기로 되살아난 페이지는 멈춰 있는 동안의 storage 이벤트를 받지 못한다 */
const onPageShow = (e: PageTransitionEvent) => {
  if (e.persisted) refresh()
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    window.addEventListener('storage', onStorage)
    window.addEventListener('pageshow', onPageShow)
    refresh()
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('pageshow', onPageShow)
  }
}

/** 즐겨찾기한 가게의 id. 지금은 목록에 없는 가게의 id도 들어 있을 수 있다. */
export const useFavorites = () => useSyncExternalStore(subscribe, getFavorites)
