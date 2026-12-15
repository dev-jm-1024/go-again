import { describe, expect, test, vi } from 'vitest'
import { toSeoulTime, type SeoulTime } from './openStatus'
import type { Place } from './types'

/*
 * 추천 고르기(화이트박스). 실제 가게 데이터 대신 아래 고정 목록으로 검사한다.
 * 가게를 추가·수정해도 이 테스트는 흔들리지 않는다.
 */

const open = (h: string) => [h, h, h, h, h, h, h] as const
const lo = (t: string) => [t, t, t, t, t, t, t] as const
const make = (p: Partial<Place> & Pick<Place, 'id' | 'kind' | 'category' | 'where'>): Place => ({
  name: p.id,
  hoursSummary: '',
  audience: 'solo',
  address: '',
  hours: '',
  ...p,
})

const FIXTURE: Place[] = [
  // 식당(혼자)
  make({ id: 'soup', kind: '식당', category: '설렁탕', where: '모란역 2번 출구 도보 2분', openHours: open('09:00-21:00') }),
  make({ id: 'noodle', kind: '식당', category: '쌀국수', where: '모란역 2번 출구 도보 7분', openHours: open('11:00-21:00'), lastOrder: lo('20:00') }),
  make({ id: 'curry', kind: '식당', category: '카레', where: '모란역 4번 출구 도보 5분', openHours: open('11:00-22:00') }),
  make({ id: 'rice', kind: '식당', category: '한식', where: '모란역 2번 출구 도보 6분', openHours: open('11:00-19:00') }),
  // 식당(친구)
  make({ id: 'meat', kind: '식당', category: '삼겹살', audience: 'friends', where: '모란역 4번 출구 도보 3분', openHours: open('12:00-23:00') }),
  make({ id: 'galbi', kind: '식당', category: '갈비', audience: 'friends', where: '태평역 6번 출구 도보 1분', openHours: open('17:00-22:00') }),
  // 카페
  make({ id: 'near-coffee', kind: '카페', category: '커피', audience: 'both', where: '모란역 3번 출구 도보 3분', seat: '바 좌석', openHours: open('10:00-22:00') }),
  make({ id: 'mid-coffee', kind: '카페', category: '커피', audience: 'both', where: '모란역 5번 출구 도보 8분', seat: '4인 테이블석', openHours: open('10:00-22:00') }),
  make({ id: 'near-dessert', kind: '카페', category: '디저트', audience: 'both', where: '모란역 5번 출구 도보 4분', openHours: open('10:00-20:00') }),
  make({ id: 'far-dessert', kind: '카페', category: '디저트', audience: 'both', where: '모란역 2번 출구 도보 16분', openHours: open('11:00-25:00') }),
]

vi.mock('./data/places', () => ({ places: FIXTURE }))

const { QUESTIONS, pickPlace, reactionFor, reasonsFor, remainingQuestions, toFixedTab, walkMin } = await import('./recommend')
type Answer = import('./recommend').Answer
type Kind = Place['kind']
type FixedTab = import('./recommend').FixedTab

/** 서울 시각 'YYYY-MM-DD HH:MM'. 2026-12-14는 월요일 */
const seoul = (s: string): SeoulTime => toSeoulTime(new Date(`${s.replace(' ', 'T')}:00+09:00`))

/** 화면처럼 차례로 답한다. 답마다 그때의 반응 문구를 돌려준다. */
function chat(kind: Kind, optionIds: string[], now: SeoulTime, fixedTab: FixedTab = null) {
  const answers: Answer[] = []
  const reactions: (string | null)[] = []
  for (const id of optionIds) {
    const question = remainingQuestions(kind, answers, fixedTab)[0]
    const option = question.options(answers, fixedTab ?? 'solo').find((o) => o.id === id)
    if (!option) throw new Error(`'${question.id}' 질문에 '${id}' 선택지가 없어요`)
    const draft = { question, option, reaction: null }
    const reaction = reactionFor(kind, [...answers, draft], option, now, fixedTab)
    answers.push({ ...draft, reaction })
    reactions.push(reaction)
  }
  return { answers, reactions }
}

describe('reactionFor: 반응 문구', () => {
  test('조건을 더할수록 "그중"으로 좁혀 간다', () => {
    const { reactions } = chat('식당', ['solo', 'soup'], seoul('2026-12-14 12:00'))
    expect(reactions).toEqual(['지금 연 혼자 가기 좋은 식당은 4곳이에요.', '그중 지금 연 국물 요리는 1곳이에요.'])
  })

  test('조사: 받침 있는 말(식당은) / 없는 말(카페는)', () => {
    const { reactions } = chat('카페', ['alone'], seoul('2026-12-14 12:00'))
    expect(reactions[0]).toBe('지금 연 혼자 앉기 좋은 카페는 1곳이에요.')
  })

  test('문구에 나오지 않는 조건(잠깐 들르기의 거리)으로 개수를 줄이지 않는다', () => {
    // 월 23:30: 연 카페는 멀리 있는 디저트 카페 하나뿐
    const { reactions, answers } = chat('카페', ['quick', 'sweet'], seoul('2026-12-14 23:30'))
    expect(reactions).toEqual(['모란역에서 가까운 곳 위주로 볼게요.', '지금 연 디저트 카페는 1곳이에요.'])
    expect(pickPlace('카페', answers, seoul('2026-12-14 23:30'), null)?.place.id).toBe('far-dessert')
  })

  test('앞 조건에서 0곳이었으면 "그중"을 쓰지 않고 이번 조건만 센다', () => {
    const { reactions } = chat('카페', ['alone', 'sweet'], seoul('2026-12-14 23:30'))
    expect(reactions).toEqual([
      '지금 연 혼자 앉기 좋은 카페는 없어요. 비슷한 곳으로 찾아볼게요.',
      '지금 연 디저트 카페는 1곳이에요.',
    ])
  })

  test('모두 닫았으면 처음 한 번만 그렇게 말한다', () => {
    const { reactions } = chat('식당', ['friends', 'meat'], seoul('2026-12-14 04:00'))
    expect(reactions).toEqual(['여럿이 가기 좋은 식당은 2곳 있는데, 지금은 주문할 수 있는 곳이 없어요.', '그중 고깃집은 2곳이에요.'])
  })
})

describe('pickPlace: 고르기', () => {
  test('맞는 조건이 많은 곳을 먼저 고른다', () => {
    const { answers } = chat('식당', ['solo', 'noodle', 'any'], seoul('2026-12-14 12:00'))
    expect(pickPlace('식당', answers, seoul('2026-12-14 12:00'), null)?.place.id).toBe('noodle')
  })

  test('지금 주문할 수 있는 곳 중에서만 고른다', () => {
    const { answers } = chat('식당', ['solo', 'rice', 'any'], seoul('2026-12-14 20:00'))
    const pick = pickPlace('식당', answers, seoul('2026-12-14 20:00'), null)!
    expect(pick.fromOpen).toBe(true)
    expect(pick.place.id).not.toBe('rice') // 19:00에 닫음
  })

  test('"다른 곳 보기"를 누르면 겹치지 않고 모두 돈 뒤 처음부터, 방금 본 곳은 바로 다시 안 나온다', () => {
    const now = seoul('2026-12-14 12:00')
    const { answers } = chat('식당', ['solo', 'soup', 'any'], now)
    const shown: string[] = []
    let pick = pickPlace('식당', answers, now, null)!
    shown.push(pick.place.id)
    while (pick.seen.length < pick.total) {
      pick = pickPlace('식당', answers, now, null, pick.seen)!
      shown.push(pick.place.id)
    }
    expect(new Set(shown).size).toBe(pick.total)
    const again = pickPlace('식당', answers, now, null, pick.seen)!
    expect(again.restarted).toBe(true)
    expect(again.place.id).not.toBe(shown.at(-1))
  })

  test('보는 사이 후보에서 빠진 곳은 "본 곳"으로 세지 않는다', () => {
    // 일 19:50에 쌀국수를 봤고, 20:00 라스트오더가 지나 후보에서 빠졌다
    const { answers } = chat('식당', ['solo', 'noodle', 'any'], seoul('2026-12-20 19:50'))
    const first = pickPlace('식당', answers, seoul('2026-12-20 19:50'), null)!
    expect(first.place.id).toBe('noodle')
    const next = pickPlace('식당', answers, seoul('2026-12-20 20:05'), null, first.seen)!
    expect(next.total).toBe(2) // 설렁탕, 카레
    expect(next.seen).toEqual([next.place.id])
    expect(next.restarted).toBe(false)
  })
})

describe('질문 흐름', () => {
  test('잠깐 들르기를 고르면 거리 질문을 건너뛴다', () => {
    const { answers } = chat('카페', ['quick'], seoul('2026-12-14 12:00'))
    expect(remainingQuestions('카페', answers, null).map((q) => q.id)).toEqual(['taste'])
  })
  test('목록 탭에서 왔으면 "누구랑"을 묻지 않고 그 탭의 가게만 본다', () => {
    expect(remainingQuestions('식당', [], 'friends').map((q) => q.id)).toEqual(['food', 'walk'])
    const { answers } = chat('식당', ['meat', 'any'], seoul('2026-12-14 18:00'), 'friends')
    expect(pickPlace('식당', answers, seoul('2026-12-14 18:00'), 'friends')?.place.audience).toBe('friends')
  })
  test('음식 선택지는 "누구랑" 답을 따른다', () => {
    const food = QUESTIONS.식당.find((q) => q.id === 'food')!
    const { answers } = chat('식당', ['friends'], seoul('2026-12-14 12:00'))
    expect(food.options(answers, 'solo').map((o) => o.id)).toEqual(['meat', 'stew', 'light'])
  })
})

describe('toFixedTab', () => {
  test.each([
    ['solo', 'solo'],
    ['friends', 'friends'],
    [null, null],
    ['', null],
    ['foo', null],
  ])('%s → %s', (value, expected) => {
    expect(toFixedTab(value)).toBe(expected)
  })
})

describe('거리와 이유', () => {
  const p = (id: string) => FIXTURE.find((x) => x.id === id)!
  test('모란역 기준 도보 시간', () => {
    expect(walkMin(p('soup'))).toBe(2)
    expect(walkMin(p('galbi'))).toBeNull()
  })
  test('다른 역 가게는 그 역 근처라고 말한다', () => {
    const { answers } = chat('식당', ['friends', 'meat', 'near'], seoul('2026-12-14 18:00'))
    expect(reasonsFor(p('galbi'), answers)).toContainEqual({ ok: false, text: '모란역이 아니라 태평역 근처예요' })
  })
})
