import { describe, expect, test } from 'vitest'
import { hoursSourceText } from '../hoursSource'
import { buildRouteLink, toNaverMapHref } from '../naverMap'
import { QUESTIONS } from '../recommend'
import { stationOf } from '../station'
import type { Place } from '../types'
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

/**
 * 출처 규칙(AGENTS.md)이 생기기 전에 등록해, 재이용 가능한 출처를 아직 확인하지 못한 가게.
 * 출처를 다시 확인하면 여기서 뺀다. 새 가게는 넣지 않는다.
 */
const NEEDS_SOURCE = new Set([
  'hetssal', 'cheongdam-seolleongtang', 'soul-sikdang', 'sinsagol-gamjatang',
  'saemmi-sotbap', 'kando-curry', 'mil-guksu', 'yeokjeon-gukbap',
  'matchandeul', 'igane-budae', 'deungchon-shabu', 'pizzeria-salva',
  'deunggalbi-dalin', 'tteokbokki-dotcom', 'seoul-samgyeopsal', 'kingkong-budae',
  'uijeongbu-budae', 'gangsan-galbi', 'heukdwaeji-ham', 'narrate',
  'gumo-coffee', 'seseol', 'piermont', 'cafe-kimo',
  'sojil', 'hidden-oasis', 'mosel-on-the-table',
])

/** 출처를 밝혀야 하는 사실 항목 */
const FACTS = ['where', 'address', 'hours', 'openHours', 'lastOrder', 'closedDates', 'holidayHours', 'price', 'seat', 'phone', 'location'] as const

/** 값은 있는데 재이용할 수 있는 출처가 없는 항목 */
const unsourced = (p: Place) =>
  FACTS.filter((f) => {
    if (p[f] === undefined) return false
    const found = (p.sources ?? []).filter((s) => s.fields.includes(f))
    return !found.some((s) => s.reuse === 'permitted')
  })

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

  test('출처를 확인할 가게 목록(NEEDS_SOURCE)에는 아직 확인이 필요한 가게만 있다', () => {
    const pending = places.filter((p) => NEEDS_SOURCE.has(p.id) && unsourced(p).length > 0).map(label)
    expect([...NEEDS_SOURCE].filter((id) => !pending.includes(id)), '출처를 다 확인했거나 없는 가게예요. NEEDS_SOURCE에서 빼 주세요').toEqual([])
  })

  test('출처가 없거나 재이용할 수 없는 항목을 찾아낸다', () => {
    const p: Place = { ...places[0], sources: undefined }
    const all = FACTS.filter((f) => p[f] !== undefined)
    const from = (reuse: 'permitted' | 'unknown' | 'restricted') => [{ fields: [...all], verifiedAt: '2026-12-24', method: 'visit' as const, reuse }]
    expect(unsourced(p)).toEqual(all)
    expect(unsourced({ ...p, sources: from('unknown') })).toEqual(all)
    expect(unsourced({ ...p, sources: from('restricted') })).toEqual(all)
    expect(unsourced({ ...p, sources: from('permitted') })).toEqual([])
  })
})

describe.each(places.map((p) => [p.id, p] as const))('%s', (_, p) => {
  test('필수 글자 항목이 비어 있지 않다', () => {
    for (const key of ['name', 'hoursSummary', 'category', 'where', 'address', 'hours'] as const) {
      expect(p[key].trim(), key).not.toBe('')
    }
    if (p.listName !== undefined) expect(p.listName.trim()).not.toBe('')
  })

  test('영업시간을 언제 어디서 확인했는지 적혀 있다', () => {
    expect(hoursSourceText(p)).not.toBeNull()
  })

  test('출처의 형식이 맞다', () => {
    for (const s of p.sources ?? []) {
      expect(s.fields.length).toBeGreaterThan(0)
      expect(s.fields.filter((f) => p[f] === undefined), '값이 없는 항목의 출처가 적혀 있어요').toEqual([])
      expect(s.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(new Date(`${s.verifiedAt}T00:00:00Z`).toISOString().slice(0, 10), `없는 날짜예요: ${s.verifiedAt}`).toBe(s.verifiedAt)
      if (s.sourceUrl !== undefined) expect(new URL(s.sourceUrl).protocol).toBe('https:')
      if (s.method !== 'visit') expect(s.sourceUrl, '직접 방문이 아니면 출처 주소가 있어야 해요').toBeDefined()
    }
  })

  test('NEEDS_SOURCE에 없으면 모든 사실 항목에 재이용할 수 있는 출처가 있다', () => {
    if (NEEDS_SOURCE.has(p.id)) return
    expect(unsourced(p), 'AGENTS.md의 출처 규칙을 확인해 주세요').toEqual([])
  })

  test('where가 "○○역 N번 출구 도보 N분" 형식이다', () => {
    // station.ts(역 묶기)와 recommend.ts(도보 시간)가 이 형식을 읽는다
    expect(p.where).toMatch(/^\S+역 \d+번 출구 도보 \d+분$/)
    expect(p.where.startsWith(stationOf(p))).toBe(true)
  })

  test('전화번호는 가게 대표번호만 싣는다(010·0507 금지)', () => {
    if (p.phone === undefined) return
    // 0507은 네이버 안에서 쓰는 스마트콜 번호라 싣지 않는다(AGENTS.md)
    expect(p.phone).not.toMatch(/^(010|0507)/)
    // 지역번호(0으로 시작) 또는 1588 같은 전국 대표번호
    expect(p.phone).toMatch(/^(0\d{1,3}-\d{3,4}-\d{4}|1\d{3}-\d{4})$/)
  })

  test('네이버 지도 링크는 버튼이 나오는 주소다', () => {
    if (p.naverMapUrl === undefined) return
    expect(toNaverMapHref(p.naverMapUrl)).not.toBeNull()
  })

  test('좌표는 재이용할 수 있는 출처에서만 가져온다', () => {
    // NEEDS_SOURCE에 있는 가게도 예외가 없다. 출처를 못 찾으면 좌표를 비운다
    expect(unsourced(p)).not.toContain('location')
  })

  test('좌표가 있으면 휴대폰에서 길찾기 버튼이 나온다', () => {
    if (p.location === undefined) return
    // 범위를 여기 따로 적지 않고 실제로 버튼을 만드는 함수로 본다
    expect(buildRouteLink(p, 'ios', 'test'), '좌표가 네이버 지도 앱이 받는 범위 밖이에요').not.toBeNull()
    expect(buildRouteLink(p, 'android', 'test')).not.toBeNull()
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
