/**
 * 요일별 영업시간. [일, 월, 화, 수, 목, 금, 토] 순서.
 * - '11:00-15:30,17:00-21:00': 브레이크타임은 쉼표로 나눈다
 * - 자정을 넘기면 24시를 넘겨 적는다. 예: '11:00-25:00'(다음 날 01:00까지)
 * - '': 휴무, null: 모름(상태를 보여 주지 않는다)
 */
export type WeekHours = readonly [DayHours, DayHours, DayHours, DayHours, DayHours, DayHours, DayHours]
export type DayHours = string | null

/**
 * 요일별 라스트오더 시각 [일~토]. 그날 마지막 영업 시간대에만 쓴다(브레이크타임 전 주문 마감은 따로 다루지 않는다).
 * 예: '20:30', 자정을 넘기면 '24:30'. 휴무이거나 모르면 ''
 */
export type WeekLastOrder = readonly [string, string, string, string, string, string, string]

export interface OpenStatus {
  /** open: 영업 중, soon: 1시간 안에 닫음(라스트오더가 있으면 주문 마감까지 1시간 안), lastorder: 아직 열려 있지만 주문은 끝남 */
  state: 'open' | 'soon' | 'lastorder' | 'break' | 'closed'
  /** 짧은 상태. 예: '영업 중' */
  label: string
  /** 덧붙이는 설명. 예: '21:00에 닫아요' */
  detail?: string
  /** 주문할 수 있는 남은 시간(분). 라스트오더를 모르면 닫을 때까지. 24시간 영업이거나 주문할 수 없으면 없다. */
  leftMin?: number
}

/** 지금 가서 주문할 수 있는 상태인지 */
export const canOrder = (s: OpenStatus | null): boolean => s?.state === 'open' || s?.state === 'soon'

/** 서울 기준 날짜('YYYY-MM-DD'), 요일(0=일), 0시부터 지난 분 */
export interface SeoulTime {
  date: string
  day: number
  minutes: number
}

/**
 * 날짜별 영업시간. offset은 오늘에서 며칠 떨어진 날인지(어제 -1, 오늘 0, 내일 1 … 7).
 * 요일만 보는 곳은 weekSchedule, 공휴일·쉬는 날까지 보는 곳은 placeStatus.ts의 placeSchedule을 쓴다.
 */
export interface Schedule {
  hours: (offset: number) => DayHours
  /** 그날의 라스트오더. 모르면 '' */
  lastOrder: (offset: number) => string
}

/** 요일만 보는 영업시간 */
export const weekSchedule = (week: WeekHours, { day }: Pick<SeoulTime, 'day'>, lastOrder?: WeekLastOrder): Schedule => ({
  hours: (offset) => week[(day + offset + 7) % 7],
  lastOrder: (offset) => lastOrder?.[(day + offset + 7) % 7] ?? '',
})

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토']
const DAY = 24 * 60

export const toMinutes = (hm: string) => {
  const m = /^(\d{1,2}):([0-5]\d)$/.exec(hm.trim())
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN
}

/** 하루치 문자열을 [시작, 끝] 분 배열로. 형식이 틀리면 null(모름으로 다룬다). */
export function parseDay(value: DayHours): [number, number][] | null {
  if (value === null) return null
  if (value.trim() === '') return []
  const ranges = value.split(',').map((part) => part.split('-').map(toMinutes))
  const ok = ranges.every((r) => r.length === 2 && r[0] < r[1] && r.every(Number.isFinite))
  return ok ? (ranges as [number, number][]).sort((a, b) => a[0] - b[0]) : null
}

const fmt = (min: number) => {
  const m = min % DAY === 0 && min > 0 ? DAY : min % DAY
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** 다음에 여는 날과 시각. 7일 안에 없으면 null. 모르는 날을 만나면 그날은 확인해 보라고 한다. */
function nextOpening(schedule: Schedule, day: number): string | null {
  for (let i = 1; i <= 7; i++) {
    const ranges = parseDay(schedule.hours(i))
    // 일주일 뒤 같은 요일이면 "다음 주"를 붙인다(그냥 "월요일"이면 오늘로 읽힌다)
    const when = i === 1 ? '내일' : `${i === 7 ? '다음 주 ' : ''}${DAY_NAMES[(day + i) % 7]}요일`
    if (ranges === null) return `${when} 영업시간은 네이버 지도에서 확인해 주세요`
    if (ranges.length > 0) {
      return `${when} ${fmt(ranges[0][0])}에 열어요`
    }
  }
  return null
}

/** 닫기(또는 주문 마감) 이만큼 전부터 남은 시간을 알린다(분) */
const SOON = 60

/** 영업 시간대 안일 때의 상태. lastOrder는 그날 마지막 시간대에만 넘긴다(모르면 NaN). */
function duringOpen(now: number, end: number, beforeBreak: boolean, lastOrder: number): OpenStatus {
  // 자정은 "24:00"보다 "자정"이 읽기 쉽다(여는 시각의 "00:00"은 "내일 자정"이 헷갈려 그대로 둔다)
  const closeAt = end % DAY === 0 ? '자정에 닫아요' : `${fmt(end)}에 닫아요`
  if (lastOrder <= end) {
    if (now >= lastOrder) return { state: 'lastorder', label: '주문 마감', detail: closeAt }
    const leftMin = lastOrder - now
    // 라스트오더가 있으면 닫는 시각이 아니라 주문 마감 시각을 기준으로 "곧 닫아요"를 띄운다
    if (leftMin > SOON) return { state: 'open', label: '영업 중', detail: closeAt, leftMin }
    return { state: 'soon', label: '곧 닫아요', detail: `${fmt(lastOrder)}까지 주문할 수 있어요`, leftMin }
  }
  const leftMin = end - now
  if (leftMin > SOON) return { state: 'open', label: '영업 중', detail: closeAt, leftMin }
  return { state: 'soon', label: '곧 닫아요', detail: beforeBreak ? `${fmt(end)}부터 브레이크타임` : closeAt, leftMin }
}

export function getOpenStatus(schedule: Schedule, { day, minutes }: Pick<SeoulTime, 'day' | 'minutes'>): OpenStatus | null {
  // 어제 자정을 넘겨 이어지는 영업
  const yesterday = parseDay(schedule.hours(-1))
  const overnight = yesterday?.find(([, end]) => end > DAY && minutes < end - DAY)
  if (overnight) return duringOpen(minutes + DAY, overnight[1], false, toMinutes(schedule.lastOrder(-1)))

  const today = parseDay(schedule.hours(0))
  if (today === null) return null
  if (today.length === 0) {
    const next = nextOpening(schedule, day)
    return { state: 'closed', label: '오늘 휴무', detail: next ?? undefined }
  }

  for (let i = 0; i < today.length; i++) {
    const [start, end] = today[i]
    if (minutes < start) {
      return i === 0
        ? { state: 'closed', label: '영업 전', detail: `${fmt(start)}에 열어요` }
        : { state: 'break', label: '브레이크타임', detail: `${fmt(start)}에 다시 열어요` }
    }
    if (minutes < end) {
      if (start === 0 && end === DAY && parseDay(schedule.hours(1))?.[0]?.[0] === 0) {
        return { state: 'open', label: '영업 중', detail: '24시간 영업' }
      }
      const isLast = i === today.length - 1
      return duringOpen(minutes, end, !isLast, isLast ? toMinutes(schedule.lastOrder(0)) : NaN)
    }
  }
  const next = nextOpening(schedule, day)
  return { state: 'closed', label: '영업 끝', detail: next ?? undefined }
}

/**
 * 목록에 보일 오늘 영업시간. 예: '오늘 11:00~21:00', '오늘 휴무', '오늘 24시간'.
 * 브레이크타임은 넣지 않는다(목록이 길어지므로. 그 시간에는 상태가 "브레이크타임"으로 보인다).
 * 오늘 영업시간을 모르면 null(데이터의 hoursSummary를 쓴다).
 */
export function todayHours(schedule: Schedule): string | null {
  const today = parseDay(schedule.hours(0))
  if (today === null) return null
  if (today.length === 0) return '오늘 휴무'
  const start = today[0][0]
  const end = today[today.length - 1][1]
  // 쉬는 시간 없이 하루 내내 열 때만 24시간이다
  if (today.length === 1 && start === 0 && end >= DAY) return '오늘 24시간'
  return `오늘 ${fmt(start)}~${fmt(end)}`
}

const seoulFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** 보는 사람이 어디에 있든 서울 시각으로 계산한다 */
export function toSeoulTime(date: Date): SeoulTime {
  const parts = Object.fromEntries(seoulFormat.formatToParts(date).map((p) => [p.type, p.value]))
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    day: WEEKDAYS.indexOf(parts.weekday),
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  }
}

/** 'YYYY-MM-DD'에서 n일 뒤(음수면 앞) 날짜 */
export const addDays = (date: string, n: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY * 60_000).toISOString().slice(0, 10)
