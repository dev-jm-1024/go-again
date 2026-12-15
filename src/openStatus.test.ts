import { describe, expect, test } from 'vitest'
import { addDays, canOrder, getOpenStatus, todayHours, toSeoulTime, weekSchedule, type DayHours, type WeekHours, type WeekLastOrder } from './openStatus'

/*
 * 영업 상태 계산(화이트박스). 요일은 0=일 … 6=토.
 * 계산 함수는 아래 도우미(status, today)로만 부른다. 함수 모양이 바뀌어도 도우미만 고치면 같은 기대값으로 검사할 수 있다.
 */

const SUN = 0, MON = 1, TUE = 2, WED = 3, SAT = 6

const min = (hm: string) => {
  const [h, m] = hm.split(':').map(Number)
  return h * 60 + m
}
const every = (h: DayHours): WeekHours => [h, h, h, h, h, h, h]
const everyLo = (lo: string): WeekLastOrder => [lo, lo, lo, lo, lo, lo, lo]
/** 일요일부터 [일, 월, …, 토] 중 일부만 바꾼 주 */
const week = (base: DayHours, changes: Partial<Record<number, DayHours>>): WeekHours =>
  every(base).map((h, i) => (i in changes ? changes[i]! : h)) as unknown as WeekHours

const status = (w: WeekHours, day: number, hm: string, lastOrder?: WeekLastOrder) =>
  getOpenStatus(weekSchedule(w, { day }, lastOrder), { day, minutes: min(hm) })
const today = (w: WeekHours, day: number) => todayHours(weekSchedule(w, { day }))

describe('getOpenStatus: 기본 영업시간', () => {
  const w = every('11:00-21:00')

  test.each([
    ['10:59', { state: 'closed', label: '영업 전', detail: '11:00에 열어요' }],
    ['11:00', { state: 'open', label: '영업 중', detail: '21:00에 닫아요', leftMin: 600 }],
    ['19:59', { state: 'open', label: '영업 중', detail: '21:00에 닫아요', leftMin: 61 }],
    ['20:00', { state: 'soon', label: '곧 닫아요', detail: '21:00에 닫아요', leftMin: 60 }],
    ['20:59', { state: 'soon', label: '곧 닫아요', detail: '21:00에 닫아요', leftMin: 1 }],
    ['21:00', { state: 'closed', label: '영업 끝', detail: '내일 11:00에 열어요' }],
  ])('%s', (hm, expected) => {
    expect(status(w, MON, hm)).toEqual(expected)
  })
})

describe('getOpenStatus: 브레이크타임', () => {
  const w = every('11:00-15:30,17:00-21:00')

  test('브레이크 1시간 전부터 알린다', () => {
    expect(status(w, MON, '14:30')).toEqual({ state: 'soon', label: '곧 닫아요', detail: '15:30부터 브레이크타임', leftMin: 60 })
  })
  test('브레이크타임 중', () => {
    expect(status(w, MON, '15:30')).toEqual({ state: 'break', label: '브레이크타임', detail: '17:00에 다시 열어요' })
    expect(status(w, MON, '16:59')).toEqual({ state: 'break', label: '브레이크타임', detail: '17:00에 다시 열어요' })
  })
  test('다시 연 뒤', () => {
    expect(status(w, MON, '17:00')).toMatchObject({ state: 'open', detail: '21:00에 닫아요' })
  })
  test('라스트오더는 마지막 시간대에만 쓴다', () => {
    expect(status(w, MON, '15:00', everyLo('20:30'))).toMatchObject({ state: 'soon', detail: '15:30부터 브레이크타임', leftMin: 30 })
  })
})

describe('getOpenStatus: 라스트오더', () => {
  const w = every('11:00-21:00')

  test.each([
    ['19:29', { state: 'open', label: '영업 중', detail: '21:00에 닫아요', leftMin: 61 }],
    ['19:30', { state: 'soon', label: '곧 닫아요', detail: '20:30까지 주문할 수 있어요', leftMin: 60 }],
    ['20:29', { state: 'soon', label: '곧 닫아요', detail: '20:30까지 주문할 수 있어요', leftMin: 1 }],
    ['20:30', { state: 'lastorder', label: '주문 마감', detail: '21:00에 닫아요' }],
    ['20:59', { state: 'lastorder', label: '주문 마감', detail: '21:00에 닫아요' }],
    ['21:00', { state: 'closed', label: '영업 끝', detail: '내일 11:00에 열어요' }],
  ])('라스트오더 20:30, %s', (hm, expected) => {
    expect(status(w, MON, hm, everyLo('20:30'))).toEqual(expected)
  })

  test('라스트오더가 닫는 시각과 같으면 그때까지 주문할 수 있다', () => {
    expect(status(w, MON, '20:59', everyLo('21:00'))).toEqual({
      state: 'soon', label: '곧 닫아요', detail: '21:00까지 주문할 수 있어요', leftMin: 1,
    })
  })
  test('라스트오더가 닫는 시각보다 늦으면 무시한다', () => {
    expect(status(w, MON, '20:30', everyLo('21:30'))).toEqual(status(w, MON, '20:30'))
  })
  test('라스트오더가 빈 값이면 무시한다', () => {
    expect(status(w, MON, '20:30', everyLo(''))).toEqual(status(w, MON, '20:30'))
  })
})

describe('getOpenStatus: 자정 넘김', () => {
  const w = every('11:00-25:00')

  test('자정 전에는 오늘 시간대', () => {
    expect(status(w, MON, '23:59')).toEqual({ state: 'open', label: '영업 중', detail: '01:00에 닫아요', leftMin: 61 })
  })
  test('자정이 지나면 어제 시간대가 이어진다', () => {
    expect(status(w, TUE, '00:00')).toEqual({ state: 'soon', label: '곧 닫아요', detail: '01:00에 닫아요', leftMin: 60 })
  })
  test('토요일 밤 영업이 일요일 새벽으로 이어진다', () => {
    expect(status(week('', { [SAT]: '18:00-26:00' }), SUN, '01:30')).toEqual({
      state: 'soon', label: '곧 닫아요', detail: '02:00에 닫아요', leftMin: 30,
    })
  })
  test('어제 영업이 끝난 새벽은 영업 전', () => {
    expect(status(w, TUE, '01:00')).toEqual({ state: 'closed', label: '영업 전', detail: '11:00에 열어요' })
  })
  test('자정 넘은 라스트오더(24:30)', () => {
    expect(status(w, TUE, '00:29', everyLo('24:30'))).toEqual({
      state: 'soon', label: '곧 닫아요', detail: '00:30까지 주문할 수 있어요', leftMin: 1,
    })
    expect(status(w, TUE, '00:30', everyLo('24:30'))).toEqual({ state: 'lastorder', label: '주문 마감', detail: '01:00에 닫아요' })
  })
})

describe('getOpenStatus: 24시간', () => {
  test('계속 24시간이면 닫는 시각을 말하지 않는다', () => {
    expect(status(every('00:00-24:00'), SAT, '23:59')).toEqual({ state: 'open', label: '영업 중', detail: '24시간 영업' })
    expect(status(every('00:00-24:00'), SUN, '00:00')).toEqual({ state: 'open', label: '영업 중', detail: '24시간 영업' })
  })
  test('다음 날 쉬면 자정에 닫는다고 말한다', () => {
    const w = week('00:00-24:00', { [TUE]: '' })
    expect(status(w, MON, '23:30')).toEqual({ state: 'soon', label: '곧 닫아요', detail: '자정에 닫아요', leftMin: 30 })
    expect(status(w, TUE, '12:00')).toEqual({ state: 'closed', label: '오늘 휴무', detail: '내일 00:00에 열어요' })
  })
})

describe('getOpenStatus: 휴무·모름·형식 오류', () => {
  test('휴무일은 다음에 여는 날을 알려 준다', () => {
    const w = week('11:00-21:00', { [MON]: '' })
    expect(status(w, MON, '12:00')).toEqual({ state: 'closed', label: '오늘 휴무', detail: '내일 11:00에 열어요' })
  })
  test('이틀 이상 쉬면 요일로 말한다', () => {
    const w = week('11:00-21:00', { [MON]: '', [TUE]: '' })
    expect(status(w, SUN, '22:00')).toEqual({ state: 'closed', label: '영업 끝', detail: '수요일 11:00에 열어요' })
  })
  test('일주일 뒤 같은 요일에 열면 "다음 주"라고 한다', () => {
    const w = week('', { [MON]: '11:00-15:00' })
    expect(status(w, MON, '16:00')).toEqual({ state: 'closed', label: '영업 끝', detail: '다음 주 월요일 11:00에 열어요' })
  })
  test('자정에 닫으면 "자정에 닫아요"', () => {
    expect(status(every('16:00-24:00'), MON, '23:30')).toMatchObject({ detail: '자정에 닫아요' })
  })
  test('다음 날을 모르면 확인해 보라고 한다', () => {
    const w = week('11:00-21:00', { [TUE]: null })
    expect(status(w, MON, '22:00')).toEqual({ state: 'closed', label: '영업 끝', detail: '내일 영업시간은 네이버 지도에서 확인해 주세요' })
  })
  test('일주일 내내 쉬면 다음 영업을 말하지 않는다', () => {
    expect(status(every(''), MON, '12:00')).toEqual({ state: 'closed', label: '오늘 휴무', detail: undefined })
  })
  test('오늘을 모르면 상태를 보이지 않는다', () => {
    expect(status(week('11:00-21:00', { [MON]: null }), MON, '12:00')).toBeNull()
  })
  test.each(['11:00~21:00', '21:00-11:00', '11-21', '11:00-21:00,'])('형식이 틀리면 모름으로 본다: %s', (bad) => {
    expect(status(every(bad), MON, '12:00')).toBeNull()
  })
  test('분이 60 이상이면 형식 오류다', () => {
    expect(status(every('11:00-20:75'), MON, '12:00')).toBeNull()
  })
})

describe('todayHours', () => {
  test.each<[string, WeekHours, string | null]>([
    ['기본', every('11:00-21:00'), '오늘 11:00~21:00'],
    ['브레이크타임은 넣지 않는다', every('11:00-15:00,17:00-21:00'), '오늘 11:00~21:00'],
    ['자정 넘김', every('11:00-25:00'), '오늘 11:00~01:00'],
    ['24시간', every('00:00-24:00'), '오늘 24시간'],
    ['새벽과 낮에 따로 열면 24시간이 아니다', every('00:00-03:00,11:00-24:00'), '오늘 00:00~24:00'],
    ['휴무', every(''), '오늘 휴무'],
    ['모름', every(null), null],
  ])('%s', (_, w, expected) => {
    expect(today(w, WED)).toBe(expected)
  })
})

describe('canOrder', () => {
  test.each([
    ['open', true],
    ['soon', true],
    ['lastorder', false],
    ['break', false],
    ['closed', false],
  ] as const)('%s → %s', (state, expected) => {
    expect(canOrder({ state, label: '' })).toBe(expected)
  })
  test('모름(null)은 주문할 수 없다', () => {
    expect(canOrder(null)).toBe(false)
  })
})

describe('toSeoulTime', () => {
  test.each([
    // 2026-12-15(화) 서울 00:00 = UTC 전날 15:00
    ['2026-12-14T15:00:00Z', { date: '2026-12-15', day: TUE, minutes: 0 }],
    ['2026-12-15T14:59:00Z', { date: '2026-12-15', day: TUE, minutes: 23 * 60 + 59 }],
    ['2026-12-15T15:00:00Z', { date: '2026-12-16', day: WED, minutes: 0 }],
    // 토요일 밤 → 일요일 새벽
    ['2026-12-19T15:30:00Z', { date: '2026-12-20', day: SUN, minutes: 30 }],
    // 해가 바뀌는 순간
    ['2026-12-31T15:00:00Z', { date: '2027-01-01', day: 5, minutes: 0 }],
  ])('%s', (iso, expected) => {
    expect(toSeoulTime(new Date(iso))).toMatchObject(expected)
  })
})

describe('addDays', () => {
  test.each([
    ['2026-12-15', 1, '2026-12-16'],
    ['2026-12-15', -1, '2026-12-14'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-01-01', -1, '2026-12-31'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-12-15', 7, '2026-12-22'],
  ])('%s + %i → %s', (date, n, expected) => {
    expect(addDays(date, n)).toBe(expected)
  })
})
