import { toNaverMapHref } from './naverMap'
import type { DataSource, Place } from './types'

/** 'YYYY-MM-DD' → '2026년 12월 11일' */
const formatDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return `${y}년 ${m}월 ${d}일`
}

const basis = (s: DataSource) => {
  if (s.method === 'visit') return '매장에서 확인했어요'
  if (s.method !== 'manual') return '공공데이터 기준이에요'
  // 직접 옮겨 적는 출처는 네이버 지도가 아니면 가게 공식 홈페이지·SNS다(AGENTS.md)
  return toNaverMapHref(s.sourceUrl) ? '네이버 지도 기준이에요' : '가게 공식 안내 기준이에요'
}

/**
 * 상세 아래에 보일 영업시간의 확인 날짜와 출처. 예: '영업시간은 2026년 12월 11일 네이버 지도 기준이에요.'
 * 출처가 여럿이면 가장 최근에 확인한 것을, 같은 날이면 매장에서 확인한 것을 쓴다. 출처가 없으면 null.
 */
export function hoursSourceText(place: Place): string | null {
  const [latest] = (place.sources ?? [])
    .filter((s) => s.fields.includes('hours'))
    .sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt) || Number(b.method === 'visit') - Number(a.method === 'visit'))
  return latest ? `영업시간은 ${formatDate(latest.verifiedAt)} ${basis(latest)}.` : null
}
