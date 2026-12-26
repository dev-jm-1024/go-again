import type { Place } from './types'

/** 검색 화면을 여는 주소. 예: …/go-again/?search=1. 뒤로 가기로 검색을 닫을 수 있게 주소에 둔다. */
export const SEARCH_PARAM = 'search'

const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ']
const JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ']
const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']
/** 자판을 두 번 눌러 만드는 낱자 */
const COMPOUND: Record<string, string> = {
  ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ',
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
}

/** 한 글자를 자판에서 누르는 순서대로 푼다. 예: '닭' → 'ㄷㅏㄹㄱ'. 한글이 아니면 그대로. */
const strokes = (char: string): string => {
  const c = char.charCodeAt(0) - 0xac00
  const jamo = c >= 0 && c < 11172 ? [CHO[Math.floor(c / 588)], JUNG[Math.floor((c % 588) / 28)], JONG[c % 28]] : [char]
  return jamo.map((j) => COMPOUND[j] ?? j).join('')
}

/** 띄어쓰기와 대소문자는 구별하지 않는다. 조합이 풀린 한글(NFD)은 합친다. */
const chars = (text: string) => [...text.normalize('NFC').toLowerCase().replace(/\s/g, '')]

/**
 * 상호명에 검색어가 들어 있는지. 검색어가 비면 모두 맞는다.
 * - 글자를 치는 중에도 결과가 끊기지 않게 누른 순서로 비교한다. '부대'를 치는 동안의 '붇'도 '부대찌개'에 맞는다.
 * - 자음만 치면 초성으로 찾는다. 예: 'ㅂㄷㅉㄱ' → '부대찌개'
 */
export function matchesName(name: string, query: string): boolean {
  const q = chars(query).map(strokes).join('')
  const syllables = chars(name).map(strokes)
  if (/^[ㄱ-ㅎ]+$/.test(q)) return syllables.map((s) => s[0]).join('').includes(q)
  // 글자 중간(받침)부터 맞는 것은 빼려고 글자가 시작하는 곳에서만 비교한다
  return syllables.some((_, i) => syllables.slice(i).join('').startsWith(q)) || q === ''
}

/** 상호명 검색. 탭과 종류는 보지 않는다. 목록용 짧은 이름이 아니라 전체 상호명에서 찾는다. */
export const searchByName = (list: Place[], query: string): Place[] => list.filter((p) => matchesName(p.name, query))
