import type { DayHours, WeekHours, WeekLastOrder } from './openStatus'

/** 누구와 가기 좋은 곳인지. 화면의 두 구역이 된다. */
export type Audience = 'solo' | 'friends'

/** 위쪽 필터가 된다. */
export type Kind = '식당' | '카페'

/** 가게 정보의 출처. 무엇을 어디서 언제 어떻게 확인했는지 적는다. 규칙은 AGENTS.md. */
export interface DataSource {
  /** 이 출처로 확인한 항목 */
  fields: (keyof Place)[]
  /** 확인한 페이지. 직접 방문했거나 매장에 물었으면 없다. */
  sourceUrl?: string
  /** 확인한 날짜. 'YYYY-MM-DD' */
  verifiedAt: string
  /** visit: 직접 방문·매장 문의, manual: 페이지를 보고 옮겨 적음, public-data: 공공데이터, authorized-api: 허가받은 API */
  method: 'visit' | 'manual' | 'public-data' | 'authorized-api'
  /** 저장·재배포할 수 있는지. 확인하지 못했으면 unknown */
  reuse: 'permitted' | 'unknown' | 'restricted'
  /** 덧붙일 말. 예: 값을 얻은 특별한 방법 */
  note?: string
}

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
  /**
   * 매년 같은 날 쉬는 날. 'MM-DD'. 예: ['01-01']. 요일·공휴일 영업시간보다 먼저 본다.
   * 날짜가 정해진 임시휴무(올해만)는 적지 않는다.
   */
  closedDates?: string[]
  /**
   * 공휴일 영업시간(openHours 하루치와 같은 형식, ''면 휴무). 공휴일에는 요일 대신 이것을 쓴다.
   * 가게가 공휴일 영업을 밝힌 곳만 적는다. 없으면 공휴일에도 요일 영업시간을 쓴다.
   * 공휴일에는 라스트오더를 모르는 것으로 본다.
   */
  holidayHours?: DayHours
  /** 가게 대표번호. 예: '031-123-4567'. 010 번호와 네이버 스마트콜(0507) 번호는 싣지 않는다. 없으면 화면에서 전화 줄을 숨긴다. */
  phone?: string
  /**
   * 네이버 지도 장소 링크. 네이버 지도에서 가게를 찾아 공유 → 링크 복사로 얻는다.
   * 예: 'https://naver.me/xxxxxxxx', 'https://map.naver.com/p/entry/place/1234567890'
   * 있으면 "네이버 지도에서 보기" 버튼이 나오고, 장소 페이지에서 길찾기를 할 수 있다.
   */
  naverMapUrl?: string
  /**
   * 가게 좌표. 있으면 휴대폰에서 "길찾기" 버튼이 나와 네이버 지도 앱의 도보 길찾기를 바로 연다.
   * 저장·재배포가 허용되는 출처(공공데이터 등)에서만 가져온다. 지도 서비스의 좌표를 옮기거나 지도 주소를 풀어 쓰지 않는다(AGENTS.md).
   * 예: { lat: 37.4321, lng: 127.1290 }
   */
  location?: { lat: number; lng: number }
  /** 항목별 출처. 새 가게는 반드시 적는다(places.test.ts가 검사한다). 영업시간의 출처는 상세 아래에 보인다(hoursSource.ts). */
  sources?: DataSource[]
  /** 시안용 자리표시 데이터. 실제 장소로 바꾸면 지운다. */
  placeholder?: boolean
}

export const AUDIENCES: { id: Audience; short: string; long: string }[] = [
  { id: 'solo', short: '혼자 가기', long: '혼자 가기 좋은 곳' },
  { id: 'friends', short: '친구랑 가기', long: '친구랑 가기 좋은 곳' },
]

export const KINDS: Kind[] = ['식당', '카페']
