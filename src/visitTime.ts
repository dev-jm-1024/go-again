import { displayName } from './listOrder'
import { addDays, canOrder, type DayHours, parseDay, type SeoulTime, toMinutes } from './openStatus'
import { placeSchedule, placeStatus } from './placeStatus'
import type { Place } from './types'

/**
 * 시간으로 찾기: "언제 갈 거예요?"에 답하면 그 시간에 가서 주문할 수 있는지로 가게를 나눈다.
 * 화면은 components/TimeFilter.tsx(고르기 버튼)와 components/TimeSheet.tsx(직접 고르기).
 */

const DAY = 24 * 60
const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토']

/** 갈 날짜와 시간. 시간은 1시간 단위(24는 자정). end가 null이면 start에 간다는 뜻이다. */
export interface Visit {
  /** 'YYYY-MM-DD' */
  date: string
  start: number
  end: number | null
}

/** 'now'는 지금 이 순간(시각이 흐르면 함께 움직인다) */
export type When = 'now' | Visit

/** 직접 고를 수 있는 시간(10~24시). 이보다 이르거나 늦게 여는 곳은 몇 곳뿐이라 뺐다. */
export const VISIT_HOURS = Array.from({ length: 15 }, (_, i) => i + 10)

export const PRESETS = [
  { id: 'lunch', label: '점심', start: 12, end: 13 },
  { id: 'dinner', label: '저녁', start: 18, end: 20 },
  { id: 'night', label: '밤', start: 21, end: 23 },
] as const
export type Preset = (typeof PRESETS)[number]

/** 고른 시간대의 가까운 날. 오늘 그 시간이 이미 지났으면 내일로 한다. */
export const presetVisit = ({ start, end }: Preset, now: SeoulTime): Visit => ({
  date: now.minutes < end * 60 ? now.date : addDays(now.date, 1),
  start,
  end,
})

/** 직접 고르기를 처음 열 때의 값: 오늘, 지금부터 1시간. 고를 수 있는 시간보다 이르면 첫 시간으로 한다. */
export const defaultVisit = (now: SeoulTime): Visit => {
  const start = Math.max(Math.floor(now.minutes / 60), VISIT_HOURS[0])
  return { date: now.date, start, end: start + 1 }
}

export const sameVisit = (a: Visit, b: Visit) => a.date === b.date && a.start === b.start && a.end === b.end

/** 이미 지난 시간인지. 한 시각만 골랐으면 그 한 시간이 다 지나야 지난 것으로 본다. */
export const isPast = ({ date, start, end }: Visit, now: SeoulTime) => {
  // 24시(자정)만 고르면 다음 날 1시에 끝나므로, 날짜가 아니라 흐른 분으로 견준다
  const daysAgo = (Date.parse(now.date) - Date.parse(date)) / 86_400_000
  return daysAgo * DAY + now.minutes >= (end ?? start + 1) * 60
}

/** 요일(0=일) */
export const dayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay()

const hour = (h: number) => `${String(h).padStart(2, '0')}:00`
export const hoursLabel = ({ start, end }: Pick<Visit, 'start' | 'end'>) => (end === null ? hour(start) : `${hour(start)} ~ ${hour(end)}`)

/** 예: '오늘(화) 18:00 ~ 20:00', '18일(금) 12:00' */
export function visitLabel(visit: Visit, now: SeoulTime): string {
  const name = visit.date === now.date ? '오늘' : visit.date === addDays(now.date, 1) ? '내일' : `${Number(visit.date.slice(8))}일`
  return `${name}(${DAY_NAMES[dayOf(visit.date)]}) ${hoursLabel(visit)}`
}

/** 상세에 보일 고른 시간과 결과 */
export interface VisitInfo extends VisitFit {
  /** 예: '내일(수) 18:00 ~ 20:00' */
  label: string
}

/** all: 고른 시간 내내 주문할 수 있음, part: 그중 일부만, unknown: 그날 영업시간을 모름, none: 못 감 */
export type Fit = 'all' | 'part' | 'unknown' | 'none'
export interface VisitFit {
  fit: Fit
  /** 목록 오른쪽에 보일 말. 예: '20:30까지 주문', '17:00에 열어요'. 길면 줄바꿈(\n)으로 두 줄. */
  text: string
}

/** 영업 시간대 하나(분, 고른 날 0시 기준). orderEnd는 주문할 수 있는 끝. 라스트오더를 모르면 닫는 시각과 같다. */
interface Span {
  start: number
  end: number
  orderEnd: number
  hasLastOrder: boolean
}

/** 하루치 영업 시간대. 라스트오더는 그날 마지막 시간대에만 쓴다. */
const spansOf = (hours: DayHours, lastOrder: string, shift: number): Span[] =>
  (parseDay(hours) ?? []).map(([start, end], i, all) => {
    const last = i === all.length - 1 ? toMinutes(lastOrder) : NaN
    const hasLastOrder = last <= end
    return { start: start + shift, end: end + shift, orderEnd: (hasLastOrder ? last : end) + shift, hasLastOrder }
  })

const clock = (min: number) => {
  if (min === DAY) return '자정'
  if (min === 2 * DAY) return '다음 날 자정'
  const m = min % DAY
  const hm = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  return min > DAY ? `새벽 ${hm}` : hm
}
const untilText = (s: Span) =>
  s.start <= 0 && s.end >= 2 * DAY ? '24시간 영업' : `${clock(s.orderEnd)}까지${s.hasLastOrder ? ' 주문' : ''}`

/** 못 가는 까닭 */
function closedText(spans: Span[], from: number): string {
  // 이미 끝난 어젯밤 영업은 그날 영업으로 치지 않는다
  const today = spans.filter((s) => s.start < DAY && s.end > 0 && !(s.start < 0 && s.end <= from))
  if (today.length === 0) return '쉬는 날'
  const ordered = today.find((s) => s.start <= from && from < s.end)
  if (ordered) return `${clock(ordered.orderEnd)} 주문 마감`
  const next = today.find((s) => s.start > from)
  if (next) return next === today[0] ? `${clock(next.start)}에 열어요` : `${clock(next.start)}에 다시 열어요`
  return `${clock(today[today.length - 1].end)}에 닫아요`
}

/** 그 시간에 가서 주문할 수 있는지 */
export function visitFit(place: Place, when: When, now: SeoulTime): VisitFit {
  const visit = when === 'now' ? null : when
  if (visit && isPast(visit, now)) return { fit: 'none', text: '지난 시간' }
  const date = visit?.date ?? now.date
  // 오늘이면 이미 지난 만큼은 뺀다. 예: 19시에 "18~20시"를 고르면 19~20시로 본다.
  const start = visit ? visit.start * 60 : now.minutes
  const from = date === now.date ? Math.max(start, now.minutes) : start
  const to = visit?.end == null ? null : visit.end * 60

  const schedule = placeSchedule(place, { date, day: dayOf(date), minutes: from })
  if (!schedule || parseDay(schedule.hours(0)) === null) return { fit: 'unknown', text: '영업시간 모름' }

  // 어제 자정을 넘긴 영업과, 자정(24시)에 이어지는 내일 영업까지 본다
  const spans: Span[] = []
  for (const offset of [-1, 0, 1]) {
    for (const s of spansOf(schedule.hours(offset), schedule.lastOrder(offset), offset * DAY)) {
      const prev = spans[spans.length - 1]
      // 24시간 영업처럼 쉬지 않고 이어지면 하나로 본다
      if (prev && !prev.hasLastOrder && prev.end >= s.start) spans[spans.length - 1] = { ...s, start: prev.start }
      else spans.push(s)
    }
  }

  // 한 시각이면 그때 주문할 수 있는지만 본다
  if (to === null) {
    const span = spans.find((s) => s.start <= from && from < s.orderEnd)
    if (span) return { fit: 'all', text: untilText(span) }
    // 지금이면 다른 화면과 같은 말을 쓴다(예: '브레이크타임')
    const status = when === 'now' ? placeStatus(place, now) : null
    return { fit: 'none', text: status && !canOrder(status) ? status.label : closedText(spans, from) }
  }

  const parts = spans.filter((s) => Math.max(s.start, from) < Math.min(s.orderEnd, to))
  if (parts.length === 0) return { fit: 'none', text: closedText(spans, from) }
  const [first] = parts
  const last = parts[parts.length - 1]
  const late = first.start > from
  const early = last.orderEnd < to
  if (parts.length > 1) {
    // 브레이크타임만 빼고 다 되면 쉬는 시간을, 늦게 열거나 일찍 마감하기도 하면 갈 수 있는 시간을 두 줄로 적는다
    if (!late && !early) return { fit: 'part', text: `${clock(first.orderEnd)}~${clock(last.start)} 쉬어요` }
    const before = late ? `${clock(first.start)}~${clock(first.orderEnd)}` : `${clock(first.orderEnd)}까지`
    const after = early ? `${clock(last.start)}~${clock(last.orderEnd)}` : `${clock(last.start)}부터`
    return { fit: 'part', text: `${before}\n${after}` }
  }
  if (late && early) return { fit: 'part', text: `${clock(first.start)}~${clock(first.orderEnd)}` }
  if (late) return { fit: 'part', text: `${clock(first.start)}부터` }
  return { fit: early ? 'part' : 'all', text: untilText(first) }
}

export interface VisitGroup {
  fit: Fit
  title: string
  places: Place[]
}

const titles = (when: When): Record<Fit, string> => {
  const unknown = '영업시간을 확인해 주세요'
  if (when === 'now') return { all: '지금 갈 수 있어요', part: '', unknown, none: '지금은 못 가요' }
  return { all: when.end === null ? '갈 수 있어요' : '언제 가도 돼요', part: '일부 시간만 돼요', unknown, none: '이 시간엔 못 가요' }
}

const collator = new Intl.Collator('ko')

/** 갈 수 있는 정도로 나눈다. 묶음 안은 가나다순이고, 빈 묶음은 뺀다. */
export function groupByVisit(list: Place[], when: When, now: SeoulTime): VisitGroup[] {
  const title = titles(when)
  const sorted = list
    .map((place) => ({ place, fit: visitFit(place, when, now).fit }))
    .sort((a, b) => collator.compare(displayName(a.place), displayName(b.place)))
  return (['all', 'part', 'unknown', 'none'] as const)
    .map((fit) => ({ fit, title: title[fit], places: sorted.filter((x) => x.fit === fit).map((x) => x.place) }))
    .filter((g) => g.places.length > 0)
}

/** 그 시간에 (일부라도) 갈 수 있는 곳 수 */
export const countVisitable = (list: Place[], when: When, now: SeoulTime) =>
  list.filter((p) => ['all', 'part'].includes(visitFit(p, when, now).fit)).length
