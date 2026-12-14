import type { Place } from './types'

/** 기준 역. 목록은 이 역 가게를 먼저 보여 주고, 다른 역 가게는 역별로 묶어 아래에 둔다. */
export const HOME_STATION = '모란역'

/** 가게의 가까운 역. where의 첫 단어(예: '태평역 6번 출구 도보 1분' → '태평역'). 없으면 기준 역으로 본다. */
export const stationOf = (p: Place): string => /^(\S+역)\s/.exec(p.where)?.[1] ?? HOME_STATION

/** 역별로 묶는다. 기준 역이 맨 앞, 나머지는 처음 나온 순서. 묶음 안의 순서는 그대로 둔다. */
export function groupByStation(list: Place[]): { station: string; places: Place[] }[] {
  const groups = new Map<string, Place[]>([[HOME_STATION, []]])
  for (const p of list) {
    const s = stationOf(p)
    groups.set(s, [...(groups.get(s) ?? []), p])
  }
  return [...groups].filter(([, ps]) => ps.length > 0).map(([station, places]) => ({ station, places }))
}
