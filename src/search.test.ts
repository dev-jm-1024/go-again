import { describe, expect, test } from 'vitest'
import { places } from './data/places'
import { displayName } from './listOrder'
import { matchesName, searchByName } from './search'

const names = (query: string) => searchByName(places, query).map(displayName).sort()

describe('matchesName', () => {
  test('이름의 앞·가운데·끝 어디든 맞는다', () => {
    expect(matchesName('킹콩부대찌개 성남모란점', '킹콩')).toBe(true)
    expect(matchesName('킹콩부대찌개 성남모란점', '부대')).toBe(true)
    expect(matchesName('킹콩부대찌개 성남모란점', '모란점')).toBe(true)
    expect(matchesName('킹콩부대찌개 성남모란점', '의정부')).toBe(false)
  })

  test('띄어쓰기와 대소문자를 구별하지 않는다', () => {
    expect(matchesName('여기는 이가네 부대찌개', '이가네부대찌개')).toBe(true)
    expect(matchesName('역전국밥 모란점', ' 역전 국밥 ')).toBe(true)
    expect(matchesName('Cafe Moran', 'cafem')).toBe(true)
  })

  test('치는 동안의 모든 단계가 맞는다(결과가 깜빡이며 사라지지 않게)', () => {
    for (const step of ['ㅂ', '부', '붇', '부대', '부대ㅉ', '부대찌', '부대찍', '부대찌개']) {
      expect(matchesName('킹콩부대찌개', step), step).toBe(true)
    }
    // 겹받침·겹모음: 달 → 닭 → 달가, 고 → 과
    for (const step of ['달', '닭', '달가']) expect(matchesName('달가게', step), step).toBe(true)
    for (const step of ['고', '과']) expect(matchesName('과일가게', step), step).toBe(true)
  })

  test('글자 중간(받침)부터는 맞지 않는다', () => {
    expect(matchesName('국밥', 'ㅜㄱ')).toBe(false)
    expect(matchesName('칼국수', '악')).toBe(false)
  })

  test('자음만 치면 초성으로 찾는다', () => {
    expect(matchesName('킹콩부대찌개', 'ㅂㄷㅉㄱ')).toBe(true)
    // 자판에 따라 ㄱ+ㅅ이 ㄳ으로 합쳐진다
    expect(matchesName('밀국수', 'ㄳ')).toBe(true)
    expect(matchesName('밀국수', 'ㅂㄷ')).toBe(false)
  })

  test('조합이 풀린 한글(NFD)도 찾는다', () => {
    expect(matchesName('소질', '소질'.normalize('NFD'))).toBe(true)
  })
})

describe('searchByName', () => {
  test('탭·종류와 상관없이 전체에서 찾는다', () => {
    expect(names('부대찌개')).toEqual(['의정부집부대찌개', '이가네 부대찌개', '킹콩부대찌개'])
    const kinds = new Set(searchByName(places, '모란').map((p) => p.kind))
    expect(kinds).toEqual(new Set(['식당', '카페']))
  })

  test('음식 종류·메모·자리로는 찾지 않는다', () => {
    // 핏제리아 살바의 종류는 "피자", 이가네 부대찌개의 메모에는 "김치찌개"가 있다
    expect(names('피자')).toEqual([])
    expect(names('김치찌개')).toEqual([])
    expect(names('단체석')).toEqual([])
  })

  test('비어 있거나 띄어쓰기뿐이면 모두', () => {
    expect(names('')).toHaveLength(places.length)
    expect(names('  ')).toHaveLength(places.length)
  })

  test('모든 가게를 자기 이름으로 찾을 수 있다', () => {
    for (const p of places) {
      expect(searchByName(places, p.name)).toContain(p)
      expect(searchByName(places, displayName(p))).toContain(p)
    }
  })
})
