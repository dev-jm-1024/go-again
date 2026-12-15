import { isHoliday } from './holidays'
import { addDays, getOpenStatus, todayHours, type DayHours, type OpenStatus, type Schedule, type SeoulTime } from './openStatus'
import type { Place } from './types'

/**
 * 가게의 날짜별 영업시간. 날짜마다 아래 순서로 고른다.
 * 1. closedDates(매년 같은 날 휴무)에 들면 휴무
 * 2. 공휴일이고 holidayHours가 있으면 그 시간(라스트오더는 모름으로 본다)
 * 3. 그 밖에는 요일별 openHours·lastOrder
 * openHours가 없으면 null(상태를 보여 주지 않는다).
 */
export function placeSchedule(place: Place, now: SeoulTime): Schedule | null {
  const week = place.openHours
  if (!week) return null
  const resolve = (offset: number): { hours: DayHours; lastOrder: string } => {
    const date = addDays(now.date, offset)
    if (place.closedDates?.includes(date.slice(5))) return { hours: '', lastOrder: '' }
    if (place.holidayHours !== undefined && isHoliday(date)) return { hours: place.holidayHours, lastOrder: '' }
    const day = (now.day + offset + 7) % 7
    return { hours: week[day], lastOrder: place.lastOrder?.[day] ?? '' }
  }
  return { hours: (offset) => resolve(offset).hours, lastOrder: (offset) => resolve(offset).lastOrder }
}

/** 지금 영업 상태. 영업시간을 모르면 null */
export function placeStatus(place: Place, now: SeoulTime): OpenStatus | null {
  const schedule = placeSchedule(place, now)
  return schedule && getOpenStatus(schedule, now)
}

/** 목록에 보일 오늘 영업시간. 모르면 null(데이터의 hoursSummary를 쓴다) */
export function placeTodayHours(place: Place, now: SeoulTime): string | null {
  const schedule = placeSchedule(place, now)
  return schedule && todayHours(schedule)
}
