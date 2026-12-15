import { describe, expect, test } from 'vitest'
import { toNaverMapHref } from '../naverMap'
import { QUESTIONS } from '../recommend'
import { stationOf } from '../station'
import { places } from './places'

/**
 * places.ts 맨 위 주석과 types.ts에 적힌 데이터 규칙을 검사한다.
 * 가게를 추가하거나 고칠 때 오타를 잡는 것이 목적이다.
 * 영업시간 형식은 openStatus.ts의 해석에 기대지 않고 여기서 따로 엄격하게 본다
 * (해석기가 너그러우면 틀린 값도 조용히 "모름"이나 엉뚱한 시각이 되므로).
 */

const DAY = 24 * 60
const HM = /^([0-4]\d):([0-5]\d)$/
const toMin = (hm: string) => {
  const m = HM.exec(hm)
  if (!m) throw new Error(`시각 형식이 아니에요: '${hm}'`)
  return Number(m[1]) * 60 + Number(m[2])
}

/** 하루치 영업시간을 [시작, 끝] 목록으로. '' 은 휴무([]), null은 모름. 형식이 틀리면 예외. */
function parseStrict(value: string | null): [number, number][] | null {
  if (value === null) return null
  if (value === '') return []
  const ranges = value.split(',').map((part) => {
    const [s, e, ...rest] = part.split('-')
    if (rest.length > 0 || e === undefined) throw new Error(`'시작-끝' 형식이 아니에요: '${part}'`)
    return [toMin(s), toMin(e)] as [number, number]
  })
  ranges.forEach(([s, e], i) => {
    if (s >= DAY) throw new Error(`시작은 24:00 전이어야 해요: '${value}'`)
    if (s >= e) throw new Error(`끝이 시작보다 늦어야 해요: '${value}'`)
    if (e > s + DAY) throw new Error(`24시간을 넘는 시간대예요: '${value}'`)
    if (i > 0 && s < ranges[i - 1][1]) throw new Error(`시간대가 겹치거나 순서가 틀렸어요: '${value}'`)
  })
  return ranges
}

const label = (p: { id: string }) => p.id

describe('가게 데이터', () => {
  test('가게가 하나 이상 있다', () => {
    expect(places.length).toBeGreaterThan(0)
  })

  test('id가 겹치지 않고 소문자·숫자·하이픈만 쓴다', () => {
    const ids = places.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  test('시안용 자리표시 데이터가 남아 있지 않다', () => {
    expect(places.filter((p) => p.placeholder).map(label)).toEqual([])
  })
})

describe.each(places.map((p) => [p.id, p] as const))('%s', (_, p) => {
  test('필수 글자 항목이 비어 있지 않다', () => {
    for (const key of ['name', 'hoursSummary', 'category', 'where', 'address', 'hours'] as const) {
      expect(p[key].trim(), key).not.toBe('')
    }
    if (p.listName !== undefined) expect(p.listName.trim()).not.toBe('')
  })

  test('where가 "○○역 N번 출구 도보 N분" 형식이다', () => {
    // station.ts(역 묶기)와 recommend.ts(도보 시간)가 이 형식을 읽는다
    expect(p.where).toMatch(/^\S+역 \d+번 출구 도보 \d+분$/)
    expect(p.where.startsWith(stationOf(p))).toBe(true)
  })

  test('전화번호는 가게 대표번호만 싣는다(010 금지)', () => {
    if (p.phone === undefined) return
    expect(p.phone).not.toMatch(/^010/)
    expect(p.phone).toMatch(/^0\d{1,3}-\d{3,4}-\d{4}$/)
  })

  test('네이버 지도 링크는 버튼이 나오는 주소다', () => {
    if (p.naverMapUrl === undefined) return
    expect(toNaverMapHref(p.naverMapUrl)).not.toBeNull()
  })

  test('좌표가 네이버 지도 앱이 받는 범위 안에 있다', () => {
    if (p.location === undefined) return
    const { lat, lng } = p.location
    // naverMap.ts의 isValidLocation과 같은 범위(네이버 지도 URL Scheme 공식 문서)
    expect(lat).toBeGreaterThanOrEqual(31.43)
    expect(lat).toBeLessThanOrEqual(44.35)
    expect(lng).toBeGreaterThanOrEqual(122.37)
    expect(lng).toBeLessThanOrEqual(132.0)
  })

  test('openHours가 7일치이고 형식이 맞다', () => {
    if (p.openHours === undefined) return
    expect(p.openHours).toHaveLength(7)
    p.openHours.forEach((day) => expect(() => parseStrict(day)).not.toThrow())
  })

  test('closedDates는 실제로 있는 날짜(MM-DD)이고 openHours가 있을 때만 쓴다', () => {
    if (p.closedDates === undefined) return
    expect(p.openHours, 'closedDates만 있고 openHours가 없어요').toBeDefined()
    for (const md of p.closedDates) {
      expect(md).toMatch(/^\d{2}-\d{2}$/)
      // 윤년(2028)에 맞춰 보면 02-29도 받는다
      expect(new Date(`2028-${md}T00:00:00Z`).toISOString().slice(5, 10), `없는 날짜예요: ${md}`).toBe(md)
    }
  })

  test('holidayHours는 openHours 하루치와 형식이 같고 openHours가 있을 때만 쓴다', () => {
    if (p.holidayHours === undefined) return
    expect(p.openHours, 'holidayHours만 있고 openHours가 없어요').toBeDefined()
    expect(() => parseStrict(p.holidayHours!)).not.toThrow()
  })

  test('lastOrder는 openHours가 있을 때만, 그날 마지막 영업 시간대 안에 있다', () => {
    if (p.lastOrder === undefined) return
    expect(p.openHours, 'lastOrder만 있고 openHours가 없어요').toBeDefined()
    expect(p.lastOrder).toHaveLength(7)
    p.lastOrder.forEach((lo, day) => {
      const ranges = parseStrict(p.openHours![day])
      if (lo === '') return
      expect(ranges, `${day}요일(0=일): 휴무이거나 모르는 날에 라스트오더가 있어요`).not.toBeNull()
      expect(ranges!.length, `${day}요일(0=일): 휴무인 날에 라스트오더가 있어요`).toBeGreaterThan(0)
      const [start, end] = ranges![ranges!.length - 1]
      const at = toMin(lo)
      expect(at, `${day}요일(0=일): 라스트오더 ${lo}가 마지막 시간대 시작보다 이르면 하루 종일 "주문 마감"이 돼요`).toBeGreaterThan(start)
      expect(at, `${day}요일(0=일): 라스트오더 ${lo}가 닫는 시각보다 늦어요`).toBeLessThanOrEqual(end)
    })
  })

  test('추천 질문의 종류 선택지 중 하나에 들어간다', () => {
    // 식당은 "뭐가 당겨요?"(food), 카페는 "뭐가 당겨요?"(taste) 중 "둘 다 좋아요"가 아닌 선택지
    const qid = p.kind === '식당' ? 'food' : 'taste'
    const question = QUESTIONS[p.kind].find((q) => q.id === qid)!
    const audiences = p.audience === 'both' ? (['solo', 'friends'] as const) : [p.audience]
    const matched = audiences.some((a) => question.options([], a).some((o) => (o.score?.(p) ?? 0) > 0))
    expect(matched, `카테고리 '${p.category}'를 고르는 선택지가 없어요`).toBe(true)
  })
})
