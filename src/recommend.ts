import { inTab } from './audience'
import { places } from './data/places'
import { canOrder, type SeoulTime } from './openStatus'
import { placeStatus } from './placeStatus'
import { stationOf } from './station'
import type { Audience, Kind, Place } from './types'

/**
 * 추천 채팅의 질문과 고르는 방법. 화면은 pages/RecommendPage.tsx.
 *
 * 답은 가게를 걸러 내지 않고 점수로 쓴다(가게가 적어서 거르면 자주 0곳이 된다).
 * 예외는 "누구랑"(혼자/친구랑)뿐이다. 목록의 탭과 같아서 반드시 맞춘다.
 */

/** 결과 카드에 보일 이유 한 줄. ok가 false면 그 조건은 맞지 않는다는 뜻이다. */
export interface Reason {
  ok: boolean
  text: string
}

export interface Option {
  id: string
  label: string
  /** 선택 카드 아래 작은 글씨 */
  desc?: string
  /** 반응 문구에 쓰는 이름. 예: '국물 요리' → "지금 연 국물 요리는 3곳이에요." */
  noun?: string
  /** 정해진 반응 문구. noun보다 먼저 쓴다. 둘 다 없으면 반응하지 않는다. */
  say?: string
  /** 반드시 맞아야 하는 조건 */
  only?: (p: Place) => boolean
  /** 맞으면 점수. 0보다 크면 "맞는다"로 센다. */
  score?: (p: Place) => number
  reason?: (p: Place) => Reason | null
  /** 이 답을 고르면 건너뛸 질문 */
  skip?: string[]
}

export interface Question {
  id: string
  text: string
  options: (answers: Answer[], tab: Audience) => Option[]
}

export interface Answer {
  question: Question
  option: Option
  /** 답을 받은 때 만든 반응. 시간이 지나도 바뀌지 않게 저장한다. */
  reaction: string | null
}

const hasBatchim = (word: string) => {
  const c = word.charCodeAt(word.length - 1)
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0
}
const eunNeun = (word: string) => word + (hasBatchim(word) ? '은' : '는')
const ieyo = (word: string) => word + (hasBatchim(word) ? '이에요' : '예요')

/** 모란역 기준 도보 시간(분). 다른 역 기준이면 모른다(null). */
export const walkMin = (p: Place): number | null => {
  const m = p.where.match(/^모란역 .*도보 (\d+)분/)
  return m ? Number(m[1]) : null
}

const walkReason = (p: Place, limit: number): Reason => {
  const w = walkMin(p)
  if (w === null) return { ok: false, text: `모란역이 아니라 ${stationOf(p)} 근처예요` }
  return { ok: w <= limit, text: `모란역에서 걸어서 ${w}분이에요` }
}

const statusOf = (p: Place, now: SeoulTime) => placeStatus(p, now)
/** 지금 주문할 수 있는 곳. 라스트오더가 지났으면 열려 있어도 뺀다. */
const isOpen = (p: Place, now: SeoulTime) => canOrder(statusOf(p, now))
/** 주문할 시간이 30분도 안 남은 곳. 가는 동안 끝날 수 있어, 맞는 조건 수가 같은 곳들 중에서는 뒤로 미룬다. */
const isLate = (p: Place, now: SeoulTime) => (statusOf(p, now)?.leftMin ?? Infinity) < 30

// ── 식당 ──

const who = (audience: Audience, label: string, desc: string, noun: string, ok: string): Option => ({
  id: audience,
  label,
  desc,
  noun,
  only: (p) => inTab(p, audience),
  reason: () => ({ ok: true, text: ok }),
})
const SOLO = who('solo', '혼자', '혼밥하기 편한 곳', '혼자 가기 좋은 식당', '혼자 가기 좋아요')
const FRIENDS = who('friends', '친구랑', '여럿이 앉기 좋은 곳', '여럿이 가기 좋은 식당', '여럿이 가기 좋아요')

const food = (id: string, label: string, noun: string, categories: string[]): Option => ({
  id,
  label,
  desc: categories.join('·'),
  noun,
  score: (p) => (categories.includes(p.category) ? 1 : 0),
  reason: (p) =>
    categories.includes(p.category) ? { ok: true, text: ieyo(noun) } : { ok: false, text: `${eunNeun(noun)} 아니에요` },
})

const FOOD_SOLO = [
  food('soup', '국물', '국물 요리', ['설렁탕', '감자탕', '국밥']),
  food('rice', '밥', '밥 메뉴', ['한식', '솥밥', '카레']),
  food('noodle', '면', '면 요리', ['쌀국수', '국수']),
]
const FOOD_FRIENDS = [
  food('meat', '고기', '고깃집', ['삼겹살', '흑돼지', '등갈비', '갈비']),
  food('stew', '찌개·국물', '찌개·국물 요리', ['부대찌개', '칼국수']),
  food('light', '가볍게', '가볍게 먹기 좋은 곳', ['피자', '떡볶이']),
]

const WALK: Question = {
  id: 'walk',
  text: '모란역에서 얼마나 걸을 수 있어요?',
  options: () => [
    {
      id: 'near',
      label: '5분 안쪽',
      desc: '역 바로 근처',
      score: (p) => {
        const w = walkMin(p)
        return w === null ? 0 : w <= 5 ? 1 : w <= 10 ? 0.3 : 0
      },
      reason: (p) => walkReason(p, 5),
    },
    {
      id: 'mid',
      label: '10분까지',
      desc: '조금 걸어도 괜찮아요',
      score: (p) => {
        const w = walkMin(p)
        return w !== null && w <= 10 ? 1 : 0
      },
      reason: (p) => walkReason(p, 10),
    },
    { id: 'any', label: '상관없어요', desc: '거리는 보지 않아요' },
  ],
}

const MEAL_QUESTIONS: Question[] = [
  { id: 'who', text: '누구랑 가요?', options: (_, tab) => (tab === 'friends' ? [FRIENDS, SOLO] : [SOLO, FRIENDS]) },
  {
    id: 'food',
    text: '뭐가 당겨요?',
    // "누구랑"을 건너뛰었으면(목록 탭에서 왔으면) 그 탭을 따른다
    options: (answers, tab) => ((answers.find((a) => a.question.id === 'who')?.option.id ?? tab) === 'friends' ? FOOD_FRIENDS : FOOD_SOLO),
  },
  WALK,
]

// ── 카페 ──

const seatOption = (id: string, label: string, desc: string, noun: string, pattern: RegExp, ok: string, no: string): Option => ({
  id,
  label,
  desc,
  noun,
  score: (p) => (p.seat && pattern.test(p.seat) ? 1 : 0),
  reason: (p) =>
    p.seat && pattern.test(p.seat)
      ? { ok: true, text: ok }
      : { ok: false, text: p.seat ? no : '좌석 정보는 아직 없어요' },
})

const taste = (id: string, label: string, noun: string, categories: string[], ok: string, no: string): Option => ({
  id,
  label,
  desc: categories.join('·'),
  noun,
  score: (p) => (categories.includes(p.category) ? 1 : 0),
  reason: (p) => (categories.includes(p.category) ? { ok: true, text: ok } : { ok: false, text: no }),
})

const CAFE_QUESTIONS: Question[] = [
  {
    id: 'mood',
    text: '어떤 시간을 보낼 거예요?',
    options: () => [
      seatOption('alone', '혼자 조용히', '1인석이나 바 자리', '혼자 앉기 좋은 카페', /1인석|바 /, '혼자 앉기 좋은 자리가 있어요', '1인석이나 바 자리는 없어요'),
      seatOption('talk', '같이 이야기', '여럿이 앉는 테이블', '여럿이 앉기 좋은 카페', /단체석|룸|테이블석|테라스/, '여럿이 앉을 자리가 있어요', '단체석은 없어요'),
      {
        id: 'quick',
        label: '잠깐 들르기',
        desc: '역에서 가까운 곳 위주로',
        say: '모란역에서 가까운 곳 위주로 볼게요.',
        score: (p) => {
          const w = walkMin(p)
          return w === null ? 0 : w <= 5 ? 2 : w <= 10 ? 1 : 0
        },
        reason: (p) => walkReason(p, 5),
        skip: ['walk'],
      },
    ],
  },
  {
    id: 'taste',
    text: '뭐가 당겨요?',
    options: () => [
      taste('coffee', '커피', '커피 카페', ['커피'], '커피가 중심인 곳이에요', '디저트가 중심인 곳이에요'),
      taste('sweet', '디저트·빵', '디저트 카페', ['디저트', '베이커리'], '디저트·빵이 있는 곳이에요', '커피가 중심인 곳이에요'),
      { id: 'any', label: '둘 다 좋아요', desc: '종류는 가리지 않아요', say: '그럼 종류는 가리지 않을게요.' },
    ],
  },
  WALK,
]

export const QUESTIONS: Record<Kind, Question[]> = { 식당: MEAL_QUESTIONS, 카페: CAFE_QUESTIONS }

/**
 * 목록의 탭(혼자/친구랑)에서 들어왔으면 그 탭이 정해져 있다(fixedTab).
 * 그때는 "누구랑" 질문을 건너뛰고 그 탭의 가게만 본다.
 */
export type FixedTab = Audience | null

/** 주소의 tab 값. solo·friends가 아니면(없거나 틀리면) 정해지지 않은 것으로 보고 "누구랑"을 묻는다. */
export const toFixedTab = (value: string | null): FixedTab => (value === 'solo' || value === 'friends' ? value : null)

/** 지금까지 받은 답으로 남은 질문들. 건너뛰기로 한 질문은 뺀다. */
export function remainingQuestions(kind: Kind, answers: Answer[], fixedTab: FixedTab): Question[] {
  const skipped = new Set(answers.flatMap((a) => a.option.skip ?? []))
  if (fixedTab) skipped.add('who')
  const answered = new Set(answers.map((a) => a.question.id))
  return QUESTIONS[kind].filter((q) => !skipped.has(q.id) && !answered.has(q.id))
}

/** 반드시 맞아야 하는 조건(누구랑)만 적용한 후보와 그중 지금 연 곳 */
function candidates(kind: Kind, answers: Answer[], now: SeoulTime, fixedTab: FixedTab) {
  const all = places.filter(
    (p) => p.kind === kind && (!fixedTab || inTab(p, fixedTab)) && answers.every((a) => !a.option.only || a.option.only(p)),
  )
  const open = all.filter((p) => isOpen(p, now))
  return { source: open.length > 0 ? open : all, fromOpen: open.length > 0 }
}

const score = (p: Place, answers: Answer[]) => answers.reduce((sum, a) => sum + (a.option.score?.(p) ?? 0), 0)

/** 답을 받은 뒤 할 말. 맞는 곳이 몇 곳인지 숫자로 알려 준다. */
export function reactionFor(kind: Kind, answers: Answer[], option: Option, now: SeoulTime, fixedTab: FixedTab): string | null {
  if (option.say) return option.say
  if (!option.noun) return null
  const { source, fromOpen } = candidates(kind, answers, now, fixedTab)
  // 문구에 이름이 나오는 조건(noun)만 센다. "잠깐 들르기"의 거리처럼 말하지 않은 조건으로 줄이면 숫자가 문구와 어긋난다.
  const matches = (p: Place, o: Option) => !o.score || o.score(p) > 0
  const earlier = answers.map((a) => a.option).filter((o) => o !== option && o.noun)
  // 앞 조건에서 이미 0곳이었으면 "그중"으로 좁히지 않고 이번 조건만 센다(0곳 안에서 세면 계속 0이다)
  const narrowed = earlier.length > 0 && source.some((p) => earlier.every((o) => matches(p, o)))
  const counted = narrowed ? [...earlier, option] : [option]
  const n = source.filter((p) => counted.every((o) => matches(p, o))).length
  const noun = eunNeun(option.noun)
  const lead = narrowed ? '그중 ' : ''
  if (fromOpen) return n > 0 ? `${lead}지금 연 ${noun} ${n}곳이에요.` : `${lead}지금 연 ${noun} 없어요. 비슷한 곳으로 찾아볼게요.`
  // 문 닫은 곳뿐이라는 말은 처음 한 번만 한다
  if (narrowed) return n > 0 ? `그중 ${noun} ${n}곳이에요.` : `그중 ${noun} 없어요. 비슷한 곳으로 찾아볼게요.`
  return n > 0 ? `${noun} ${n}곳 있는데, 지금은 주문할 수 있는 곳이 없어요.` : `${noun} 아직 없어요. 비슷한 곳으로 찾아볼게요.`
}

export interface Pick {
  place: Place
  /** 지금 영업 중인 곳 중에서 골랐는지 */
  fromOpen: boolean
  /** 후보를 다 보여 줘서 처음부터 다시 골랐는지 */
  restarted: boolean
  /** 이번 후보 묶음에서 지금까지 보여 준 곳(이번 곳 포함) */
  seen: string[]
  /** 후보가 이곳 하나뿐인지 */
  only: boolean
  /** 이번 후보 묶음의 전체 수. seen이 이만큼이면 다 본 것이다 */
  total: number
  /** 고른 조건이 모두 맞는지(결과 카드의 이유가 모두 체크) */
  full: boolean
  /** 후보 중 조건이 모두 맞는 곳의 수 */
  fullCount: number
}

/**
 * 답에 가장 잘 맞는 곳 하나를 고른다. 점수가 같으면 무작위.
 * 지금 주문할 수 있는 곳이 있으면 그중에서만 고른다. 맞는 조건이 많은 곳부터, 같으면 곧 주문이 끝나는 곳을 뒤로 미룬다. 이미 보여 준 곳(seen)은 후보를 다 볼 때까지 빼므로,
 * "다른 곳 보기"를 누를수록 점수가 낮은 곳으로 내려간다.
 */
export function pickPlace(kind: Kind, answers: Answer[], now: SeoulTime, fixedTab: FixedTab, seen: string[] = []): Pick | null {
  const { source, fromOpen } = candidates(kind, answers, now, fixedTab)
  if (source.length === 0) return null
  // 보는 사이 문을 닫는 등 후보에서 빠진 곳은 "본 곳"에서 뺀다(그래야 "다 봤어요"를 너무 일찍 말하지 않는다)
  seen = seen.filter((id) => source.some((p) => p.id === id))

  let rest = source.filter((p) => !seen.includes(p.id))
  let restarted = false
  if (rest.length === 0) {
    // 다 봤으면 처음부터. 방금 본 곳은 바로 다시 나오지 않게 한다
    const last = seen[seen.length - 1]
    rest = source.length > 1 ? source.filter((p) => p.id !== last) : source
    seen = []
    restarted = true
  }
  // 맞는 조건(체크)이 많은 곳 → 주문 마감까지 여유 있는 곳 → 점수 순서로 고른다
  const okCount = (p: Place) => reasonsFor(p, answers).filter((r) => r.ok).length
  const topOk = Math.max(...rest.map(okCount))
  rest = rest.filter((p) => okCount(p) === topOk)
  const early = rest.filter((p) => !isLate(p, now))
  if (early.length > 0) rest = early
  const top = Math.max(...rest.map((p) => score(p, answers)))
  const best = rest.filter((p) => score(p, answers) === top)
  const place = best[Math.floor(Math.random() * best.length)]
  const fullCount = source.filter((p) => isFull(p, answers)).length
  return { place, fromOpen, restarted, seen: [...seen, place.id], only: source.length === 1, total: source.length, full: isFull(place, answers), fullCount }
}

/** 결과 카드에 보일 이유들. 탭이 정해져 있으면 그 이유(혼자/여럿이)를 맨 앞에 둔다. */
export const reasonsFor = (place: Place, answers: Answer[], fixedTab: FixedTab = null): Reason[] => [
  ...(fixedTab && place.kind === '식당' ? [(fixedTab === 'friends' ? FRIENDS : SOLO).reason?.(place)].filter((r) => !!r) : []),
  ...answers.flatMap((a) => a.option.reason?.(place) ?? []),
]

/** 고른 조건이 모두 맞는지. 화면의 체크 표시와 같은 기준이다. */
const isFull = (p: Place, answers: Answer[]) => reasonsFor(p, answers).every((r) => r.ok)
