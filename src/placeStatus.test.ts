import { describe, expect, test } from 'vitest'
import { places } from './data/places'
import { HOLIDAY_YEARS, holidayNames, isHoliday } from './holidays'
import { toSeoulTime, type SeoulTime } from './openStatus'
import { placeSchedule, placeStatus, placeTodayHours } from './placeStatus'
import type { Place } from './types'

/** 서울 시각 'YYYY-MM-DD HH:MM' */
const seoul = (s: string): SeoulTime => toSeoulTime(new Date(`${s.replace(' ', 'T')}:00+09:00`))
const place = (id: string) => {
  const p = places.find((x) => x.id === id)
  if (!p) throw new Error(`가게 없음: ${id}`)
  return p
}

const base: Place = {
  id: 'test',
  name: '테스트',
  hoursSummary: '',
  audience: 'solo',
  kind: '식당',
  category: '한식',
  where: '모란역 1번 출구 도보 1분',
  address: '',
  hours: '',
  openHours: ['11:00-21:00', '', '11:00-15:00,17:00-21:00', '11:00-15:00,17:00-21:00', '11:00-15:00,17:00-21:00', '11:00-15:00,17:00-21:00', '11:00-21:00'],
  lastOrder: ['20:00', '', '20:00', '20:00', '20:00', '20:00', '20:00'],
}

describe('공휴일 목록', () => {
  test('올해 공휴일 목록이 있다(없으면 패키지를 올리고 holidays.ts에 그해를 더한다)', () => {
    const year = toSeoulTime(new Date()).date.slice(0, 4)
    expect(HOLIDAY_YEARS).toContain(year)
  })
  test('관보 기준 공휴일을 안다', () => {
    expect(holidayNames('2026-12-25')).toEqual(['기독탄신일'])
    expect(isHoliday('2027-01-01')).toBe(true)
    expect(isHoliday('2027-02-09')).toBe(true) // 대체공휴일(설날)
    expect(isHoliday('2026-12-24')).toBe(false)
  })
  test('목록이 없는 해는 공휴일이 없는 것으로 본다', () => {
    expect(isHoliday('2099-01-01')).toBe(false)
  })
})

describe('placeSchedule: 고르는 순서', () => {
  test('평일은 요일 영업시간과 라스트오더', () => {
    const s = placeSchedule(base, seoul('2026-12-16 12:00'))! // 수
    expect(s.hours(0)).toBe('11:00-15:00,17:00-21:00')
    expect(s.lastOrder(0)).toBe('20:00')
  })
  test('closedDates는 요일 영업시간보다 먼저 본다', () => {
    const s = placeSchedule({ ...base, closedDates: ['12-16'] }, seoul('2026-12-16 12:00'))!
    expect(s.hours(0)).toBe('')
    expect(s.lastOrder(0)).toBe('')
  })
  test('공휴일에 holidayHours가 있으면 그것을 쓰고 라스트오더는 모름', () => {
    const s = placeSchedule({ ...base, holidayHours: '10:00-22:00' }, seoul('2026-12-25 12:00'))! // 금, 기독탄신일
    expect(s.hours(0)).toBe('10:00-22:00')
    expect(s.lastOrder(0)).toBe('')
  })
  test('holidayHours가 없으면 공휴일에도 요일 영업시간', () => {
    const s = placeSchedule(base, seoul('2026-12-25 12:00'))!
    expect(s.hours(0)).toBe('11:00-15:00,17:00-21:00')
  })
  test('closedDates가 공휴일보다 먼저다', () => {
    const s = placeSchedule({ ...base, closedDates: ['01-01'], holidayHours: '10:00-22:00' }, seoul('2027-01-01 12:00'))!
    expect(s.hours(0)).toBe('')
  })
  test('어제·내일도 날짜로 고른다(해 바뀜 포함)', () => {
    const s = placeSchedule({ ...base, closedDates: ['01-01'] }, seoul('2026-12-31 12:00'))!
    expect(s.hours(1)).toBe('')
    const t = placeSchedule({ ...base, closedDates: ['12-31'] }, seoul('2027-01-01 12:00'))!
    expect(t.hours(-1)).toBe('')
  })
  test('openHours가 없으면 null', () => {
    expect(placeSchedule({ ...base, openHours: undefined }, seoul('2026-12-16 12:00'))).toBeNull()
    expect(placeStatus({ ...base, openHours: undefined }, seoul('2026-12-16 12:00'))).toBeNull()
    expect(placeTodayHours({ ...base, openHours: undefined }, seoul('2026-12-16 12:00'))).toBeNull()
  })
})

describe('실제 가게: 공휴일·쉬는 날', () => {
  test('칸도카레는 1월 1일(금)에 쉰다', () => {
    expect(placeStatus(place('kando-curry'), seoul('2027-01-01 12:00'))).toMatchObject({ state: 'closed', label: '오늘 휴무' })
    expect(placeTodayHours(place('kando-curry'), seoul('2027-01-01 12:00'))).toBe('오늘 휴무')
  })
  test('칸도카레: 12월 31일 밤에는 1월 1일을 건너뛰고 다음 영업일을 알려 준다', () => {
    expect(placeStatus(place('kando-curry'), seoul('2026-12-31 21:00'))).toMatchObject({ detail: '토요일 11:30에 열어요' })
  })
  test('칸도카레: 다른 금요일은 평소대로', () => {
    expect(placeStatus(place('kando-curry'), seoul('2027-01-08 12:00'))).toMatchObject({ state: 'open' })
  })
  test('의정부집부대찌개는 평일 공휴일에 브레이크타임이 없다', () => {
    expect(placeStatus(place('uijeongbu-budae'), seoul('2026-12-25 15:30'))).toMatchObject({ state: 'open' }) // 금, 기독탄신일
    expect(placeStatus(place('uijeongbu-budae'), seoul('2026-12-18 15:30'))).toMatchObject({ state: 'break' }) // 보통 금요일
  })
  test('소질은 수요일이 공휴일이면 연다', () => {
    expect(placeStatus(place('sojil'), seoul('2027-05-05 12:00'))).toMatchObject({ state: 'open' }) // 수, 어린이날
    expect(placeStatus(place('sojil'), seoul('2027-05-12 12:00'))).toMatchObject({ state: 'closed', label: '오늘 휴무' }) // 보통 수요일
  })
})
