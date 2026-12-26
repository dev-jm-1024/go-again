import { describe, expect, test } from 'vitest'
import { places } from './data/places'
import { canOrder, toSeoulTime, type SeoulTime } from './openStatus'
import { placeStatus } from './placeStatus'
import type { Place } from './types'
import { countVisitable, defaultVisit, groupByVisit, isPast, PRESETS, presetVisit, visitFit, visitLabel, type Visit } from './visitTime'

/** 서울 시각 'YYYY-MM-DD HH:MM' */
const seoul = (s: string): SeoulTime => toSeoulTime(new Date(`${s.replace(' ', 'T')}:00+09:00`))
const all = <T,>(v: T) => [v, v, v, v, v, v, v] as const
const make = (hours: string | null, lastOrder = '', extra: Partial<Place> = {}): Place => ({
  id: 'test',
  name: '테스트',
  hoursSummary: '',
  audience: 'solo',
  kind: '식당',
  category: '한식',
  where: '모란역 1번 출구 도보 1분',
  address: '',
  hours: '',
  openHours: all(hours),
  lastOrder: all(lastOrder),
  ...extra,
})
const morning = seoul('2026-12-15 08:00') // 화
const at = (start: number, end: number | null = null, date = '2026-12-15'): Visit => ({ date, start, end })
const fit = (p: Place, v: Visit | 'now', now = morning) => {
  const r = visitFit(p, v, now)
  return `${r.fit} ${r.text}`
}

describe('visitFit: 시간 범위', () => {
  const p = make('11:00-15:00,17:00-21:00', '20:30')

  test('내내 주문할 수 있으면 all, 주문 마감이나 닫는 시각을 알려 준다', () => {
    expect(fit(p, at(18, 20))).toBe('all 20:30까지 주문')
    expect(fit(p, at(12, 13))).toBe('all 15:00까지')
    expect(fit(make('11:00-20:00'), at(18, 20))).toBe('all 20:00까지')
  })

  test('일부만이면 part, 언제부터·언제까지인지 알려 준다', () => {
    expect(fit(p, at(20, 22))).toBe('part 20:30까지 주문')
    expect(fit(p, at(16, 18))).toBe('part 17:00부터')
    expect(fit(p, at(16, 22))).toBe('part 17:00~20:30')
    expect(fit(p, at(14, 18))).toBe('part 15:00~17:00 쉬어요')
    // 쉬는 시간 말고도 늦게 열거나 일찍 마감하면 갈 수 있는 시간을 다 적는다
    expect(fit(p, at(14, 22))).toBe('part 15:00까지\n17:00~20:30')
    expect(fit(p, at(10, 18))).toBe('part 11:00~15:00\n17:00부터')
    expect(fit(p, at(10, 22))).toBe('part 11:00~15:00\n17:00~20:30')
  })

  test('못 가면 none과 까닭', () => {
    expect(fit(p, at(15, 17))).toBe('none 17:00에 다시 열어요')
    expect(fit(p, at(10, 11))).toBe('none 11:00에 열어요')
    expect(fit(p, at(21, 23))).toBe('none 21:00에 닫아요')
    expect(fit(make('11:00-22:00', '21:00'), at(21, 23))).toBe('none 21:00 주문 마감')
    expect(fit(make(''), at(18, 20))).toBe('none 쉬는 날')
    expect(fit(make(null), at(18, 20))).toBe('unknown 영업시간 모름')
  })

  test('자정을 넘기는 영업과 24시간 영업', () => {
    expect(fit(make('17:00-26:00', '25:30'), at(21, 24))).toBe('all 새벽 01:30까지 주문')
    expect(fit(make('17:00-24:00'), at(21, 24))).toBe('all 자정까지')
    expect(fit(make('17:00-24:00'), at(24))).toBe('none 자정에 닫아요')
    expect(fit(make('00:00-24:00'), at(23, 24))).toBe('all 24시간 영업')
    // 라스트오더가 있으면 다음 날 영업과 잇지 않는다
    expect(fit(make('00:00-24:00', '23:30'), at(23, 24))).toBe('part 23:30까지 주문')
    // 어젯밤 영업(새벽 2시까지)은 오늘 영업으로 치지 않는다
    expect(fit(make('11:00-26:00'), at(10, 11))).toBe('none 11:00에 열어요')
    const tueOff = make(null, '', { openHours: ['', '17:00-26:00', '', '', '', '', ''] })
    expect(fit(tueOff, at(12, 13))).toBe('none 쉬는 날')
    // 24시에 이어서 다음 날 자정까지 하는 곳
    const wedAllDay = make(null, '', { openHours: ['', '', '', '00:00-24:00', '', '', ''] })
    expect(fit(wedAllDay, at(24))).toBe('all 다음 날 자정까지')
    expect(fit(make('00:00-24:00'), at(24))).toBe('all 24시간 영업')
  })

  test('고른 날의 요일·공휴일·쉬는 날을 따른다', () => {
    const closedWed = make(null, '', { openHours: ['11:00-21:00', '11:00-21:00', '11:00-21:00', '', '11:00-21:00', '11:00-21:00', '11:00-21:00'] })
    expect(fit(closedWed, at(12, 13, '2026-12-15'))).toMatch(/^all/)
    expect(fit(closedWed, at(12, 13, '2026-12-16'))).toBe('none 쉬는 날')
    expect(fit(make('11:00-21:00', '', { holidayHours: '13:00-18:00' }), at(12, 14, '2026-12-25'))).toBe('part 13:00부터')
    expect(fit(make('11:00-21:00', '', { closedDates: ['12-20'] }), at(12, 13, '2026-12-20'))).toBe('none 쉬는 날')
  })
})

describe('visitFit: 오늘 이미 지난 시간', () => {
  test('지난 만큼 빼고 본다', () => {
    // 18~20시 중 19시까지 지났으면, 18:30에 닫는 곳은 못 가고 19:00에 여는 곳은 남은 내내 갈 수 있다
    const now = seoul('2026-12-15 19:00')
    expect(fit(make('11:00-18:30'), at(18, 20), now)).toBe('none 18:30에 닫아요')
    expect(fit(make('19:00-23:00'), at(18, 20), now)).toBe('all 23:00까지')
  })

  test('다 지난 시간은 none', () => {
    expect(fit(make('00:00-24:00'), at(18, 20), seoul('2026-12-15 20:00'))).toBe('none 지난 시간')
    expect(isPast(at(18), seoul('2026-12-15 18:59'))).toBe(false)
    expect(isPast(at(18), seoul('2026-12-15 19:00'))).toBe(true)
    // 24시만 고르면 자정을 넘겨도 한 시간 동안은 지난 것이 아니다
    expect(isPast(at(24), seoul('2026-12-16 00:59'))).toBe(false)
    expect(isPast(at(24), seoul('2026-12-16 01:00'))).toBe(true)
    expect(isPast(at(23, 24), seoul('2026-12-16 00:00'))).toBe(true)
    expect(isPast(at(18, 20, '2026-12-16'), seoul('2026-12-15 23:00'))).toBe(false)
  })
})

describe('지금', () => {
  test('모든 가게가 목록의 영업 상태와 같은 답을 낸다', () => {
    for (let day = 15; day <= 31; day++) {
      for (let h = 0; h < 24; h++) {
        for (const m of ['00', '29', '30', '45']) {
          const now = seoul(`2026-12-${day} ${String(h).padStart(2, '0')}:${m}`)
          for (const p of places) {
            const status = placeStatus(p, now)
            const expected = status === null ? 'unknown' : canOrder(status) ? 'all' : 'none'
            expect(visitFit(p, 'now', now).fit, `${p.name} 12-${day} ${h}:${m}`).toBe(expected)
          }
        }
      }
    }
  })

  test('못 가면 영업 상태와 같은 말을 쓴다', () => {
    expect(fit(make('11:00-15:00,17:00-21:00'), 'now', seoul('2026-12-15 16:00'))).toBe('none 브레이크타임')
  })
})

describe('고르기', () => {
  const [lunch, dinner] = PRESETS

  test('그 시간대가 지났으면 내일로 한다', () => {
    expect(presetVisit(lunch, seoul('2026-12-15 12:59')).date).toBe('2026-12-15')
    expect(presetVisit(lunch, seoul('2026-12-15 13:00')).date).toBe('2026-12-16')
    expect(presetVisit(dinner, seoul('2026-12-31 20:00')).date).toBe('2027-01-01')
  })

  test('직접 고르기는 오늘 지금부터 1시간으로 시작한다(고를 수 있는 시간 안에서)', () => {
    const hours = (s: string) => {
      const v = defaultVisit(seoul(s))
      expect(isPast(v, seoul(s))).toBe(false)
      return [v.date, v.start, v.end]
    }
    expect(hours('2026-12-15 16:10')).toEqual(['2026-12-15', 16, 17])
    expect(hours('2026-12-15 23:50')).toEqual(['2026-12-15', 23, 24])
    expect(hours('2026-12-15 00:30')).toEqual(['2026-12-15', 10, 11])
  })

  test('날짜와 시간을 읽기 쉽게 적는다', () => {
    expect(visitLabel(at(18, 20), morning)).toBe('오늘(화) 18:00 ~ 20:00')
    expect(visitLabel(at(12, null, '2026-12-16'), morning)).toBe('내일(수) 12:00')
    expect(visitLabel(at(12, 13, '2026-12-18'), morning)).toBe('18일(금) 12:00 ~ 13:00')
  })
})

test('groupByVisit: 세 묶음으로 나누고, 빠지는 가게가 없다', () => {
  const now = seoul('2026-12-15 16:10')
  const groups = groupByVisit(places, at(18, 20), now)
  expect(groups.map((g) => g.title)).toEqual(['언제 가도 돼요', '일부 시간만 돼요', '영업시간을 확인해 주세요', '이 시간엔 못 가요'])
  expect(groups.flatMap((g) => g.places).map((p) => p.id).sort()).toEqual(places.map((p) => p.id).sort())
  expect(countVisitable(places, at(18, 20), now)).toBe(groups[0].places.length + groups[1].places.length)
})
