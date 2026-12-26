import { describe, expect, test } from 'vitest'
import { places } from './data/places'
import { displayName } from './listOrder'
import { matchesName, mayBecomeName, searchByName } from './search'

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

describe('천지인 자판', () => {
  test('치는 동안의 모든 단계에서 결과가 비지 않는다', () => {
    const typing = {
      부대찌개: ['ㅂ', '브', '부', '붇', '부디', '부다', '부대', '부댖', '부댗', '부대ㅉ', '부대찌', '부대찍', '부대찌기', '부대찌가', '부대찌개'],
      서울삼겹살: ['ㅅ', 'ㅅㆍ', '서', '성', '서으', '서우', '서운', '서울', '서욼', '서울시', '서울사', '서울상', '서울삼'],
      소질: ['ㅅ', 'ㅅㆍ', '소', '솢', '소지', '소진', '소질'],
      모젤온더테이블: ['ㅇ', 'ㅁ', 'ㅁㆍ', '모', '몾', '모ㅈㆍ', '모저', '모제', '모젠', '모젤'],
    }
    for (const [target, steps] of Object.entries(typing)) {
      for (const step of steps) {
        const p = places.find((x) => x.name.includes(target))!
        expect(names(step), `${target}: ${step}`).not.toEqual([])
        // 정확히 맞는 다른 가게가 없으면 치려던 가게가 나온다
        if (!places.some((x) => matchesName(x.name, step))) expect(names(step), `${target}: ${step}`).toContain(displayName(p))
      }
      expect(names(steps.at(-1)!)).toContain(displayName(places.find((x) => x.name.includes(target))!))
    }
  })

  test('아래아(ㆍ)는 자판마다 다른 글자로 들어온다', () => {
    for (const dot of ['ㆍ', '\u119e']) expect(names(`ㅅ${dot}`), dot).toContain('소질')
    expect(mayBecomeName('여기는', 'ㅇ\u11a2')).toBe(true)
    expect(mayBecomeName('소질', 'ㅅ\u11a2')).toBe(false)
  })

  test('정확히 맞는 곳이 있으면 치는 중간의 후보는 섞지 않는다', () => {
    // '키'는 '카'로 이어질 수 있지만 '키모'가 있으므로 칸도카레는 나오지 않는다
    expect(mayBecomeName('칸도카레', '키')).toBe(true)
    expect(names('키')).not.toContain('칸도카레')
  })

  test('다른 글자로 이어질 수 없으면 찾지 않는다', () => {
    for (const q of ['돈까스', '없는가게', '부디찌개', '키레']) expect(names(q), q).toEqual([])
  })
})
