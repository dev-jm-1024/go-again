import { y2026, y2027 } from '@hyunbinseo/holidays-kr/all'

/**
 * 대한민국 공휴일(관보 기준, @hyunbinseo/holidays-kr).
 * 해마다: 패키지를 새 버전으로 올리고 그해 목록(yNNNN)을 아래에 더한다.
 * 올해 목록이 없으면 holidays.test.ts가 실패해서 알려 준다. 목록이 없는 해는 공휴일이 없는 것으로 계산한다.
 */
const BY_YEAR: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  '2026': y2026,
  '2027': y2027,
}

/** 공휴일 목록이 있는 해 */
export const HOLIDAY_YEARS = Object.keys(BY_YEAR)

/** 그날의 공휴일 이름들. 공휴일이 아니면 null. date: 'YYYY-MM-DD' */
export const holidayNames = (date: string): readonly string[] | null => BY_YEAR[date.slice(0, 4)]?.[date] ?? null

export const isHoliday = (date: string): boolean => holidayNames(date) !== null
