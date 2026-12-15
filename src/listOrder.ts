import { canOrder, getOpenStatus, type SeoulTime } from './openStatus'
import type { Place } from './types'

const nameCollator = new Intl.Collator('ko')

/** 목록에 보이는 이름 */
export const displayName = (p: Place) => p.listName ?? p.name

/**
 * 목록 순서. 지금 주문할 수 있는 곳(영업 중·곧 닫아요)을 위에, 나머지(주문 마감·브레이크타임·휴무·영업시간 모름)를 아래에 둔다.
 * 각 묶음 안에서는 목록에 보이는 이름의 가나다순.
 */
export function sortForList(list: Place[], now: SeoulTime): Place[] {
  const open = (p: Place) => canOrder(p.openHours ? getOpenStatus(p.openHours, now, p.lastOrder) : null)
  return list
    .map((place) => ({ place, open: open(place) }))
    .sort((a, b) => Number(b.open) - Number(a.open) || nameCollator.compare(displayName(a.place), displayName(b.place)))
    .map((x) => x.place)
}
