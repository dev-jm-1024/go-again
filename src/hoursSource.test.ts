import { describe, expect, test } from 'vitest'
import { hoursSourceText } from './hoursSource'
import type { DataSource, Place } from './types'

const place = (sources?: DataSource[]): Place => ({
  id: 'x', name: 'x', hoursSummary: '', audience: 'solo', kind: '식당', category: '국밥', where: '', address: '', hours: '', sources,
})
const source = (s: Partial<DataSource>): DataSource => ({ fields: ['hours'], verifiedAt: '2026-12-11', method: 'manual', reuse: 'unknown', ...s })
const NAVER = source({ sourceUrl: 'https://map.naver.com/p/entry/place/1' })

describe('hoursSourceText: 영업시간의 확인 날짜와 출처', () => {
  test.each([
    ['네이버 지도', NAVER, '영업시간은 2026년 12월 11일 네이버 지도 기준이에요.'],
    ['가게 공식 페이지', source({ sourceUrl: 'https://example.com/hours' }), '영업시간은 2026년 12월 11일 가게 공식 안내 기준이에요.'],
    ['매장', source({ method: 'visit', verifiedAt: '2027-01-05' }), '영업시간은 2027년 1월 5일 매장에서 확인했어요.'],
    ['공공데이터', source({ method: 'public-data', sourceUrl: 'https://www.data.go.kr/' }), '영업시간은 2026년 12월 11일 공공데이터 기준이에요.'],
  ])('%s', (_, s, text) => {
    expect(hoursSourceText(place([s]))).toBe(text)
  })

  test('가장 최근에 확인한 출처를 쓰고, 같은 날이면 매장을 먼저 쓴다', () => {
    const visit = source({ method: 'visit' })
    expect(hoursSourceText(place([NAVER, visit]))).toContain('매장에서')
    expect(hoursSourceText(place([visit, { ...NAVER, verifiedAt: '2026-12-20' }]))).toContain('12월 20일 네이버 지도')
  })

  test('영업시간이 아닌 항목의 출처는 쓰지 않는다. 출처가 없으면 null', () => {
    expect(hoursSourceText(place([source({ fields: ['location'], method: 'public-data' })]))).toBeNull()
    expect(hoursSourceText(place())).toBeNull()
  })
})
