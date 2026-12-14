import type { WeekHours, WeekLastOrder } from './openStatus'

/** 누구와 가기 좋은 곳인지. 화면의 두 구역이 된다. */
export type Audience = 'solo' | 'friends'

/** 위쪽 필터가 된다. */
export type Kind = '식당' | '카페'

export interface Place {
  /** 겹치지 않는 값. 예: 'gukbap-1' */
  id: string
  /** 전체 상호명. 상세 화면에 보인다. */
  name: string
  /** 목록에 보일 짧은 이름. 없으면 name을 쓴다. */
  listName?: string
  /** 목록에 보일 짧은 영업시간. 예: '11:30~20:00, 월 휴무' */
  hoursSummary: string
  /** 'both'면 두 탭에 모두 보인다(카페) */
  audience: Audience | 'both'
  kind: Kind
  /** 세부 분류. 예: '국밥', '핸드드립' */
  category: string
  /** 대략적인 위치. 예: '모란역 5번 출구 도보 3분' */
  where: string
  /** 왜 좋았는지 한두 문장. 없으면 화면에서 숨긴다. */
  memo?: string
  /** 예: '1만 원 안팎'. 없으면 화면에서 숨긴다. */
  price?: string
  /** 예: '바 좌석', '4인 테이블'. 없으면 화면에서 숨긴다. */
  seat?: string
  /** 도로명 주소 */
  address: string
  /** 영업시간. ' / '로 나눈 조각이 한 줄씩 보인다. */
  hours: string
  /** 요일별 영업시간 [일~토]. "영업 중" 표시에 쓴다. 없으면 표시하지 않는다. */
  openHours?: WeekHours
  /** 요일별 라스트오더 [일~토]. 지나면 "주문 마감"으로 보이고 추천에서 빠진다. 확인된 곳만 적는다. */
  lastOrder?: WeekLastOrder
  /** 가게 대표번호. 예: '0507-1420-0464'. 010 번호는 싣지 않는다. 없으면 화면에서 전화 줄을 숨긴다. */
  phone?: string
  /**
   * 네이버 지도 장소 링크. 네이버 지도에서 가게를 찾아 공유 → 링크 복사로 얻는다.
   * 예: 'https://naver.me/xxxxxxxx', 'https://map.naver.com/p/entry/place/1234567890'
   * 있으면 "네이버 지도에서 보기" 버튼이 나오고, 장소 페이지에서 길찾기를 할 수 있다.
   */
  naverMapUrl?: string
  /**
   * 가게 좌표. 있으면 휴대폰에서 "길찾기" 버튼이 나와 네이버 지도 앱의 도보 길찾기를 바로 연다.
   * 다른 가게 정보와 같이 네이버 지도 등록 위치를 보고 직접 옮겨 적는다(자동 수집하지 않는다).
   * 예: { lat: 37.4321, lng: 127.1290 }
   */
  location?: { lat: number; lng: number }
  /** 시안용 자리표시 데이터. 실제 장소로 바꾸면 지운다. */
  placeholder?: boolean
}

export const AUDIENCES: { id: Audience; short: string; long: string }[] = [
  { id: 'solo', short: '혼자 가기', long: '혼자 가기 좋은 곳' },
  { id: 'friends', short: '친구랑 가기', long: '친구랑 가기 좋은 곳' },
]

export const KINDS: Kind[] = ['식당', '카페']
