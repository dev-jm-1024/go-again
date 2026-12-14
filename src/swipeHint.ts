/** 한 번만 보여 줄 안내를 이미 봤는지 기억한다(localStorage) */

export const SHEET_SWIPE_HINT = 'moran:swipe-hint-seen'
export const ROW_SWIPE_HINT = 'moran:row-swipe-hint-seen'

/** 이미 본 안내인지. 저장소를 못 쓰면 본 것으로 친다(매번 뜨지 않게). */
export function hintSeen(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return true
  }
}

export function markHintSeen(key: string) {
  try {
    localStorage.setItem(key, '1')
  } catch {
    // 사생활 보호 모드 등에서 저장이 막히면 무시한다
  }
}

/** 아직 안내를 본 적이 없으면 true를 돌려주고, 본 것으로 기록한다 */
export function takeSwipeHint(key: string = SHEET_SWIPE_HINT): boolean {
  if (hintSeen(key)) return false
  markHintSeen(key)
  return true
}
