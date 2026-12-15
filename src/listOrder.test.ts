import { describe, expect, test } from 'vitest'
import { displayName, sortForList } from './listOrder'
import { toSeoulTime } from './openStatus'
import { groupByStation } from './station'
import type { Place } from './types'

const all = (h: string) => [h, h, h, h, h, h, h] as const
const make = (id: string, name: string, hours: string | null, extra: Partial<Place> = {}): Place => ({
  id,
  name,
  hoursSummary: '',
  audience: 'solo',
  kind: '식당',
  category: '한식',
  where: '모란역 1번 출구 도보 1분',
  address: '',
  hours: '',
  openHours: hours === null ? undefined : all(hours),
  ...extra,
})
const ids = (list: Place[]) => list.map((p) => p.id)
const noon = toSeoulTime(new Date('2026-12-16T12:00:00+09:00')) // 수 12:00

describe('sortForList', () => {
  test('주문할 수 있는 곳이 위, 각각 가나다순', () => {
    const list = [
      make('closed-b', '바', '17:00-22:00'),
      make('open-ha', '하', '11:00-21:00'),
      make('closed-ga', '가', '17:00-22:00'),
      make('open-na', '나', '11:00-21:00'),
    ]
    expect(ids(sortForList(list, noon))).toEqual(['open-na', 'open-ha', 'closed-ga', 'closed-b'])
  })

  test('곧 닫는 곳은 위, 주문 마감·브레이크타임·모름은 아래', () => {
    const list = [
      make('unknown', '가', null),
      make('lastorder', '나', '09:00-12:30', { lastOrder: ['12:00', '12:00', '12:00', '12:00', '12:00', '12:00', '12:00'] }),
      make('break', '다', '09:00-11:30,13:00-21:00'),
      make('soon', '라', '09:00-12:30'),
    ]
    expect(ids(sortForList(list, noon))).toEqual(['soon', 'unknown', 'lastorder', 'break'])
  })

  test('목록에 보이는 이름(listName)으로 정렬한다', () => {
    const list = [make('a', '하늘 모란점', '11:00-21:00', { listName: '가나' }), make('b', '나무', '11:00-21:00')]
    expect(ids(sortForList(list, noon))).toEqual(['a', 'b'])
    expect(displayName(list[0])).toBe('가나')
  })

  test('원래 배열은 바꾸지 않는다', () => {
    const list = [make('b', '나', '11:00-21:00'), make('a', '가', '11:00-21:00')]
    sortForList(list, noon)
    expect(ids(list)).toEqual(['b', 'a'])
  })

  test('역별로 묶어도 묶음 안의 순서는 그대로다', () => {
    const list = sortForList(
      [
        make('t-closed', '가', '17:00-22:00', { where: '태평역 6번 출구 도보 1분' }),
        make('m-open', '하', '11:00-21:00'),
        make('t-open', '나', '11:00-21:00', { where: '태평역 6번 출구 도보 1분' }),
        make('m-closed', '다', '17:00-22:00'),
      ],
      noon,
    )
    expect(groupByStation(list).map((g) => [g.station, ids(g.places)])).toEqual([
      ['모란역', ['m-open', 'm-closed']],
      ['태평역', ['t-open', 't-closed']],
    ])
  })
})
