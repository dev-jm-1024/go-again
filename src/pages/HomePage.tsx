import { Fragment, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { inTab } from '../audience'
import { CheckIcon } from '../components/CheckIcon'
import { KindFilter, type KindFilterValue } from '../components/KindFilter'
import { PlaceDetail } from '../components/PlaceDetail'
import { ListGroupTitle } from '../components/ListGroupTitle'
import { PlaceListItem, type SwipeAction } from '../components/PlaceListItem'
import { PlaceSheet } from '../components/PlaceSheet'
import { RegionSheet } from '../components/RegionSheet'
import { ScrollTopButton } from '../components/ScrollTopButton'
import { SearchBar } from '../components/SearchBar'
import { StarIcon } from '../components/StarIcon'
import { TimeFilter } from '../components/TimeFilter'
import { TimeSheet } from '../components/TimeSheet'
import { UndoToast } from '../components/UndoToast'
import { places } from '../data/places'
import { addFavorites, FAVORITES_PARAM, removeFavorites, useFavorites } from '../favorites'
import { sortForList } from '../listOrder'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useNow } from '../hooks/useNow'
import { focusLost } from '../hooks/useSheetDialog'
import { toSeoulTime, type SeoulTime } from '../openStatus'
import { publicPath } from '../publicPath'
import { SEARCH_PARAM, searchByName } from '../search'
import { linkedPlace, PLACE_PARAM } from '../share'
import { groupByStation, HOME_STATION } from '../station'
import { useListState } from '../listState'
import { hintSeen, markHintSeen, ROW_SWIPE_HINT, takeSwipeHint } from '../swipeHint'
import { AUDIENCES, KINDS, type Audience, type Place } from '../types'
import { countVisitable, groupByVisit, isPast, visitFit, visitLabel, type Visit, type When } from '../visitTime'
import type { RecommendLocationState } from './RecommendPage'

/** 목록 위에 여는 화면. 탭·종류와 상관없이 전체에서 찾고, 닫으면 보던 목록으로 돌아간다. */
type View = 'list' | 'search' | 'favorites'

const VIEW_PARAM = { search: SEARCH_PARAM, favorites: FAVORITES_PARAM }

const viewOf = (params: URLSearchParams): View => (params.has(SEARCH_PARAM) ? 'search' : params.has(FAVORITES_PARAM) ? 'favorites' : 'list')

/** 목록에서 연 검색·즐겨찾기인지. 그러면 닫을 때 뒤로 간다. */
interface ViewLocationState {
  fromList: true
}

const NARROW = '(max-width: 899px)'

/** 탭·종류에 맞는 가게(정렬 전) */
const filterFor = (tab: Audience, kind: KindFilterValue) => places.filter((p) => inTab(p, tab) && (kind === '전체' || p.kind === kind))
/** 목록에 보이는 순서: 주문할 수 있는 곳 먼저·가나다순, 다른 역은 역별로 아래 */
const inListOrder = (list: Place[], now: SeoulTime) => groupByStation(sortForList(list, now)).flatMap((g) => g.places)
const hasPlaceholder = places.some((p) => p.placeholder)

/**
 * 목록·상세 카드가 바뀔 때 View Transitions로 전환한다.
 * dir: 'forward' | 'back'이면 그 방향으로 밀고, 없으면 흐려졌다 바뀌기만 한다.
 * 지원하지 않는 브라우저와 움직임 줄이기 설정에서는 바로 바꾼다.
 */
const transition = (update: () => void, dir?: 'forward' | 'back') => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduce) {
    update()
    return
  }
  const root = document.documentElement
  if (dir) root.dataset.vtDir = dir
  else delete root.dataset.vtDir
  const vt = document.startViewTransition(() => flushSync(update))
  // 빠르게 연달아 바꾸면 앞 전환이 건너뛰어지며 ready가 AbortError로 끝난다. 정상 동작이라 콘솔에 남기지 않는다.
  vt.ready.catch(() => {})
  vt.finished.finally(() => delete root.dataset.vtDir)
}

export function HomePage() {
  // 탭·종류는 페이지를 오가도 남도록 RootLayout이 가진다
  const { tab, setTab, kind, setKind } = useListState()
  const navigate = useNavigate()
  const location = useLocation()
  const narrow = useMediaQuery(NARROW)
  const now = toSeoulTime(useNow())
  // 공유 링크(?place=id)로 들어왔으면 그 가게를 연 채로 시작한다(탭은 RootLayout이 맞춘다)
  const [params, setParams] = useSearchParams()
  const [linkedId] = useState(() => linkedPlace(params)?.id ?? null)
  // 넓은 화면: 오른쪽 카드에 보일 장소. null이면 목록 맨 위 장소.
  const [selectedId, setSelectedId] = useState<string | null>(linkedId)
  // 좁은 화면: 시트에 보일 장소와 열림 여부. 닫히는 동안 내용이 남도록 둘을 나눈다.
  const [sheetId, setSheetId] = useState<string | null>(linkedId)
  // 시트를 연 때 고른 시간. 뒤로 가기로 검색과 함께 닫힐 때도 시트가 다 내려갈 때까지 내용이 바뀌지 않게 따로 둔다.
  const [sheetWhen, setSheetWhen] = useState<When | null>(null)
  const [sheetOpen, setSheetOpen] = useState(() => narrow && !!linkedId)
  // 시트를 연 때의 목록 순서(id). 열려 있는 동안 영업 상태가 바뀌어도 이전·다음과 "3/16"이 흔들리지 않게 이 순서를 쓴다.
  // 공유 링크로 처음부터 시트를 열면 그때의 순서로 시작한다(목록에서 열 때는 select가 정한다)
  const [frozenOrder, setFrozenOrder] = useState<string[] | null>(() =>
    sheetOpen ? inListOrder(params.has(SEARCH_PARAM) ? places : filterFor(tab, kind), now).map((p) => p.id) : null,
  )
  const [sheetDir, setSheetDir] = useState<'next' | 'prev' | null>(null)
  const [sheetHint, setSheetHint] = useState(false)
  const [regionOpen, setRegionOpen] = useState(false)
  // 밀어서 길찾기나 제거 칸이 열린 줄(한 번에 하나)
  const [swiped, setSwiped] = useState<{ id: string; action: SwipeAction } | null>(null)
  // 처음 한 번: 길찾기를 쓸 수 있는(좌표가 있는) 첫 줄이 살짝 밀렸다 돌아와 길찾기 칸이 있음을 보여 준다(휴대폰에서만 실제로 움직인다)
  const [rowHint, setRowHint] = useState(() => !hintSeen(ROW_SWIPE_HINT))

  // 상호명 검색과 즐겨찾기. 뒤로 가기로 닫히게 주소(?search, ?favorites)를 따르되, 열 때는 주소보다 먼저 켠다(openView).
  const viewInUrl = viewOf(params)
  const [prevViewInUrl, setPrevViewInUrl] = useState(viewInUrl)
  const [view, setView] = useState(viewInUrl)
  const searching = view === 'search'
  const favorites = useFavorites()
  // 즐겨찾기 화면에 그려 둔 줄. 별을 끄면 접히는 동안 남아 있다가 빠진다(leaving).
  const [favoriteRows, setFavoriteRows] = useState(favorites)
  // 화면을 연 뒤에 들어온 줄(되돌리기 등). 자리를 펴며 나타난다.
  const [enteredRows, setEnteredRows] = useState<string[]>([])
  const newRows = view === 'favorites' ? favorites.filter((id) => !favoriteRows.includes(id)) : []
  if (newRows.length > 0) {
    setFavoriteRows([...favoriteRows, ...newRows])
    setEnteredRows([...new Set([...enteredRows, ...newRows])])
  }
  // 즐겨찾기 화면의 오른쪽 카드. 별을 꺼서 목록에서 빠져도 다른 가게를 고를 때까지 그대로 두어, 별을 다시 눌러 되돌릴 수 있게 한다.
  const [favoriteCardId, setFavoriteCardId] = useState<string | null>(null)
  // 즐겨찾기 편집: 여러 곳을 골라 한 번에 해제한다. null이면 편집 중이 아니다.
  const [picked, setPicked] = useState<string[] | null>(null)
  // 방금 편집이나 밀기로 뺀 곳. 되돌리기에 쓴다.
  const [removed, setRemoved] = useState<string[] | null>(null)
  const [query, setQuery] = useState('')
  // 언제 갈지. 고르면 결과를 그 시간에 갈 수 있는 정도로 묶는다(visitTime.ts).
  const [when, setWhen] = useState<When | null>(null)
  // 시간만 골랐을 때 접어 둔 "못 가는 곳"을 펼쳤는지
  const [showClosed, setShowClosed] = useState(false)
  const [timeOpen, setTimeOpen] = useState(false)
  const [timeAnchor, setTimeAnchor] = useState({ left: 0, top: 0 })
  const timeFilter = useRef<HTMLDivElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const searchButton = useRef<HTMLButtonElement>(null)
  const favoritesButton = useRef<HTMLButtonElement>(null)
  if (viewInUrl !== prevViewInUrl) {
    setPrevViewInUrl(viewInUrl)
    setView(viewInUrl)
    setFavoriteRows(favorites)
    setEnteredRows([])
    setFavoriteCardId(null)
    setPicked(null)
    setRemoved(null)
    // 제거 칸은 즐겨찾기에만 있다. 연 채로 뒤로 가면 목록의 줄이 빈자리를 두고 밀려 있게 된다.
    setSwiped(null)
    if (viewInUrl !== 'search') {
      setQuery('')
      setWhen(null)
      setTimeOpen(false)
    }
    // 뒤로·앞으로 가기로 목록과 검색·즐겨찾기를 오가면 열려 있던 시트를 닫는다(시트의 순서는 이전 화면의 것이다)
    setSheetOpen(false)
    setFrozenOrder(null)
  }

  // 즐겨찾기를 열면 누른 버튼이 사라지므로 초점을 제목으로 옮기고(검색은 openView가 검색창에 둔다),
  // 검색·즐겨찾기를 닫으면 열었던 버튼으로 돌려준다
  const prevView = useRef(view)
  useEffect(() => {
    const closed = prevView.current
    if (closed === view) return
    prevView.current = view
    if (view === 'favorites') document.getElementById('page-title')?.focus({ preventScroll: true })
    if (view !== 'list') return
    const button = closed === 'search' ? searchButton : favoritesButton
    const focusButton = () => button.current?.focus({ preventScroll: true })
    // 시트를 연 채 뒤로 갔으면 시트가 다 닫힌 뒤에 옮긴다. 그 전에는 시트 밖에 초점을 줄 수 없다.
    const sheet = document.querySelector('dialog[open]')
    if (!sheet) {
      focusButton()
      return
    }
    // 시트를 연 줄이 목록에 남아 있으면 브라우저가 그 줄로 초점을 돌려준다. 줄이 사라졌을 때만 옮긴다.
    const onClose = () => {
      if (focusLost(sheet)) focusButton()
    }
    sheet.addEventListener('close', onClose, { once: true })
    return () => sheet.removeEventListener('close', onClose)
  }, [view])

  // 공유 링크의 ?place=는 읽은 뒤 주소에서 지운다(뒤로 가기·새로고침 때 다시 열리지 않게)
  useEffect(() => {
    if (!params.has(PLACE_PARAM)) return
    setParams(
      (prev) => {
        prev.delete(PLACE_PARAM)
        return prev
      },
      { replace: true },
    )
  }, [params, setParams])

  // 길찾기·제거 칸이 열린 채로 스크롤하거나 다른 곳을 누르면 닫는다
  useEffect(() => {
    if (!swiped) return
    const close = () => setSwiped(null)
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.('[data-swiped]')) close()
    }
    window.addEventListener('scroll', close, { passive: true })
    document.addEventListener('pointerdown', onDown, { capture: true })
    return () => {
      window.removeEventListener('scroll', close)
      document.removeEventListener('pointerdown', onDown, { capture: true })
    }
  }, [swiped])

  // 지금 주문할 수 있는 곳을 위로, 각각 이름 가나다순(listOrder.ts)
  const found =
    view === 'search'
      ? searchByName(places, query)
      : view === 'favorites'
        ? places.filter((p) => favoriteRows.includes(p.id))
        : filterFor(tab, kind)
  // 저장된 id 중에는 없어진 가게도 있을 수 있어, 그려진 줄(found)에서만 찾는다. 없는 줄은 접히기가 끝나지 않는다.
  // 별을 꺼서 접히는 중인 줄. 시트가 열려 있는 동안에는(frozenOrder) 두었다가 닫힌 뒤에 접는다.
  const leaving = view === 'favorites' ? found.map((p) => p.id).filter((id) => !favorites.includes(id) && !frozenOrder?.includes(id)) : []
  const staying = (list: Place[]) => list.filter((p) => !leaving.includes(p.id))
  const sorted = sortForList(found, now)
  const filtered = frozenOrder ? [...sorted].sort((a, b) => frozenOrder.indexOf(a.id) - frozenOrder.indexOf(b.id)) : sorted
  // 다른 역 가게는 역별로 묶어 아래에 둔다. 상세의 이전·다음도 이 순서를 따른다.
  const stations = groupByStation(filtered)
  // 시간을 골랐으면 역 대신 그 시간에 갈 수 있는 정도로 묶는다
  const byTime = searching && when ? groupByVisit(found, when, now) : null
  const closedCount = byTime?.find((g) => g.fit === 'none')?.places.length ?? 0
  const visitable = byTime ? countVisitable(found, when!, now) : 0
  // 이름으로 찾았으면 못 가는 곳도 보여 준다(숨기면 없는 가게로 보인다). 시간만 골랐으면 접어 둔다.
  const foldable = closedCount > 0 && visitable > 0 && !query.trim()
  // 즐겨찾기는 식당과 카페로 묶는다. 둘 중 하나만 있으면 제목을 보이지 않는다.
  const kindsOf = (list: Place[]) => KINDS.filter((k) => list.some((p) => p.kind === k))
  const groups = byTime
    ? byTime
        .filter((g) => g.fit !== 'none' || !foldable || showClosed)
        .map((g) => ({ key: g.fit as string, title: g.title, hideTitle: false, places: g.places }))
    : view === 'favorites'
      ? kindsOf(filtered).map((k, _, all) => ({ key: k as string, title: k as string, hideTitle: all.length < 2, places: filtered.filter((p) => p.kind === k) }))
    : // 기준 역 묶음은 제목을 보이지 않게 두고, 화면 낭독기의 제목 목록에는 넣는다. 다른 역은 맨 위에 와도(검색) 보인다
      stations.map((g) => ({ key: g.station, title: `${g.station} 근처`, hideTitle: g.station === HOME_STATION, places: g.places }))
  /** 한 종류만 남게 되면 제목도 줄과 함께 접는다 */
  const titlesLeaving = view === 'favorites' && kindsOf(staying(filtered)).length < 2
  const visible = staying(groups.flatMap((g) => g.places))
  /** 접히는 중인 줄까지 다 사라졌을 때 비었다고 알린다 */
  const nothingDrawn = visible.length === 0 && leaving.length === 0
  const hintId = visible.find((p) => p.location)?.id
  // 고른 장소가 필터로 사라졌으면 넓은 화면의 카드는 첫 장소를 보여 준다.
  // 시간이 흘러 고른 가게가 접어 둔 "못 가는 곳"으로 넘어가도 카드는 그대로 둔다(그래서 visible이 아니라 found에서 찾는다).
  const detail =
    staying(found).find((p) => p.id === selectedId) ??
    (view === 'favorites' ? places.find((p) => p.id === favoriteCardId) : undefined) ??
    visible[0]
  if (view === 'favorites' && detail && detail.id !== favoriteCardId) setFavoriteCardId(detail.id)

  const pickTab = (next: Audience) => {
    if (next === tab) return
    const dir = AUDIENCES.findIndex((a) => a.id === next) > AUDIENCES.findIndex((a) => a.id === tab) ? 'forward' : 'back'
    setSwiped(null)
    transition(() => {
      setTab(next)
      setSelectedId(null)
    }, dir)
  }

  const pickKind = (next: KindFilterValue) => {
    if (next === kind) return
    setSwiped(null)
    transition(() => setKind(next))
  }

  const openView = (next: 'search' | 'favorites') => {
    setSwiped(null)
    // iOS는 누른 순간에 바로 초점을 줘야 자판을 띄운다. 주소가 바뀌기를 기다리지 않고 검색창을 먼저 그린다.
    flushSync(() => {
      setView(next)
      setFavoriteRows(favorites)
      setEnteredRows([])
      setFavoriteCardId(null)
    })
    if (next === 'search') searchInput.current?.focus()
    // flushSync: 주소도 바로 반영한다. 늦게 반영되면 그 사이에 닫았을 때 주소가 바뀐 것을 몰라 연 화면에 갇힌다.
    setParams({ [VIEW_PARAM[next]]: '1' }, { state: { fromList: true } satisfies ViewLocationState, flushSync: true })
  }

  // 앱 안에서 열었으면 이전 기록(목록)으로, 검색·즐겨찾기 주소로 바로 들어왔으면 목록으로 바꾼다
  const closeView = () => {
    setSwiped(null)
    // 주소가 바뀌기를 기다리지 않고 바로 닫는다. 닫기 버튼이 곧장 사라져, 빠르게 두 번 눌러도 뒤로 가기는 한 번만 된다.
    flushSync(() => {
      setView('list')
      // 되돌린 줄이 목록에서 또 펴지지 않게 한다
      setEnteredRows([])
      setPicked(null)
      setRemoved(null)
      setQuery('')
      setWhen(null)
    })
    if ((location.state as ViewLocationState | null)?.fromList) navigate(-1)
    else setParams({}, { replace: true })
  }

  /** 검색 조건이 바뀌었을 때: 넓은 화면의 카드는 새 결과의 맨 위 가게를 보여 준다 */
  const resetResults = () => {
    setSwiped(null)
    setSelectedId(null)
    setShowClosed(false)
  }

  const changeQuery = (next: string) => {
    resetResults()
    setQuery(next)
  }

  const changeWhen = (next: When | null) => {
    resetResults()
    setWhen(next)
    setTimeOpen(false)
  }

  const openTimeSheet = () => {
    setSwiped(null)
    placeTimeSheet()
    setTimeOpen(true)
  }

  /** 넓은 화면의 시간 창을 시간 버튼 바로 아래에 둔다 */
  function placeTimeSheet() {
    const box = timeFilter.current?.getBoundingClientRect()
    if (box) setTimeAnchor({ left: box.left, top: box.bottom + 8 })
  }
  useEffect(() => {
    if (!timeOpen) return
    window.addEventListener('resize', placeTimeSheet)
    return () => window.removeEventListener('resize', placeTimeSheet)
  }, [timeOpen])

  // 고른 뒤에 다른 곳(카드의 별, 다른 탭)에서 해제한 가게는 뺀다
  const pickedIds = view === 'favorites' && visible.length > 0 ? (picked?.filter((id) => visible.some((p) => p.id === id)) ?? null) : null
  const allPicked = pickedIds?.length === visible.length

  const startEditing = () => {
    setSwiped(null)
    setRemoved(null)
    setPicked([])
  }

  /** 누른 버튼이 사라지므로 초점을 제목으로 옮긴다 */
  const focusTitle = () => document.getElementById('page-title')?.focus({ preventScroll: true })

  const removeRows = (ids: string[]) => {
    removeFavorites(ids)
    setRemoved(ids)
    setPicked(null)
    focusTitle()
  }

  const undoRemove = () => {
    if (removed) addFavorites(removed)
    setRemoved(null)
    focusTitle()
  }

  const select = (id: string) => {
    if (pickedIds) {
      setPicked(pickedIds.includes(id) ? pickedIds.filter((p) => p !== id) : [...pickedIds, id])
      return
    }
    if (narrow) {
      setSheetId(id)
      setSheetWhen(when)
      setSheetDir(null)
      // 넘겨 볼 가게가 있을 때, 처음 한 번만 좌우로 밀기 안내를 보여 준다
      if (visible.length > 1 && takeSwipeHint()) setSheetHint(true)
      setFrozenOrder(visible.map((p) => p.id))
      setSheetOpen(true)
    } else if (id !== detail?.id) {
      transition(() => setSelectedId(id))
    } else {
      // 맨 위 장소(selectedId가 null이라 기본으로 보이던 곳)를 눌렀어도 고른 것으로 저장한다.
      // 저장하지 않으면 영업 상태가 바뀌어 순서가 달라질 때 카드가 새 맨 위 장소로 저절로 바뀐다.
      setSelectedId(id)
    }
  }

  // 추천 채팅으로 바로 간다. 탭은 주소로, 보고 있던 종류는 첫 질문에 표시만 하도록 state로 넘긴다.
  const openRecommend = () => {
    setSwiped(null)
    navigate(`/recommend?${new URLSearchParams({ tab })}`, {
      state: { listKind: kind === '전체' ? undefined : kind } satisfies RecommendLocationState,
    })
  }

  const sheetPlace = places.find((p) => p.id === sheetId) ?? null
  // "지금"은 상세의 영업 상태가 이미 알려 주므로 시간을 골랐을 때만 덧붙인다
  const visitInfo = (place: Place | null | undefined, at: When | null) =>
    place && at && at !== 'now' ? { label: visitLabel(at, now), ...visitFit(place, at, now) } : undefined
  // 시트의 이전·다음은 지금 보이는 목록(탭·필터 적용) 안에서 돌고, 끝에서는 반대쪽 끝으로 간다
  // 열려 있는 동안 시간이 흘러 가게의 묶음이 바뀌어도 순서가 흔들리지 않게, 시트를 연 때의 순서를 쓴다
  const sheetIds = frozenOrder ?? visible.map((p) => p.id)
  const sheetIndex = sheetIds.findIndex((id) => id === sheetId)
  const sheetPosition = sheetIndex >= 0 ? { index: sheetIndex + 1, total: sheetIds.length } : null
  const moveSheet = (step: 1 | -1) => {
    if (sheetIndex < 0 || sheetIds.length < 2) return
    setSheetDir(step === 1 ? 'next' : 'prev')
    // 빠르게 여러 번 눌러도 한 번에 한 칸씩 넘어가도록, 그려진 화면이 아니라 직전 값에서 계산한다
    setSheetId((cur) => {
      const i = sheetIds.findIndex((id) => id === cur)
      return i < 0 ? cur : sheetIds[(i + step + sheetIds.length) % sheetIds.length]
    })
  }

  const renderGroup = (g: (typeof groups)[number]) => (
    <Fragment key={g.key}>
    {g.hideTitle ? (
      <h2 className="visually-hidden">
        {g.title} {staying(g.places).length}곳
      </h2>
    ) : (
      <ListGroupTitle title={g.title} count={staying(g.places).length} leaving={titlesLeaving} entering={enteredRows.length > 0} />
    )}
    <ul className="list">
      {g.places.map((place) => (
        <PlaceListItem
          key={place.id}
          place={place}
          fullName={searching}
          favorite={favorites.includes(place.id)}
          checked={pickedIds?.includes(place.id)}
          showStation={!!byTime || view === 'favorites'}
          visit={byTime && when ? visitFit(place, when, now) : undefined}
          selected={place.id === detail?.id}
          opensSheet={narrow}
          onSelect={() => select(place.id)}
          now={now}
          swiped={swiped?.id === place.id ? swiped.action : null}
          onSwipedChange={(action) => setSwiped(action && { id: place.id, action })}
          onRemove={view === 'favorites' ? () => removeRows([place.id]) : undefined}
          peek={rowHint && place.id === hintId}
          onPeekEnd={() => {
            markHintSeen(ROW_SWIPE_HINT)
            setRowHint(false)
          }}
          leaving={leaving.includes(place.id)}
          entering={enteredRows.includes(place.id)}
          onLeft={() => {
            setFavoriteRows((rows) => rows.filter((id) => id !== place.id))
            // "제거"를 눌러 빠진 줄은 밀린 채로 접히므로 다 접힌 뒤에 치운다
            setSwiped((cur) => (cur?.id === place.id ? null : cur))
          }}
        />
      ))}
    </ul>
    </Fragment>
  )

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          {searching ? (
            <SearchBar inputRef={searchInput} value={query} onChange={changeQuery} onClose={closeView} />
          ) : view === 'favorites' ? (
            <>
              <button type="button" className="back-button" aria-label="즐겨찾기 닫기" onClick={closeView}>
                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <h1 id="page-title" className="topbar-title" tabIndex={-1}>
                즐겨찾기
              </h1>
              {visible.length > 0 && (
                <button type="button" className="region-button" onClick={pickedIds ? () => setPicked(null) : startEditing}>
                  {pickedIds ? '취소' : '편집'}
                </button>
              )}
            </>
          ) : (
            <>
              <span className="brand">모란 맛집</span>
              <button ref={favoritesButton} type="button" className="topbar-button" aria-label="즐겨찾기 보기" onClick={() => openView('favorites')}>
                <StarIcon size={23} />
              </button>
              <button ref={searchButton} type="button" className="topbar-button" aria-label="가게 검색" onClick={() => openView('search')}>
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
                  <path d="m16 16 4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              </button>
              <button type="button" className="region-button" aria-haspopup="dialog" onClick={() => setRegionOpen(true)}>
                지역
              </button>
            </>
          )}
        </div>
      </header>

      <main className="main">
        {searching && (
          <h1 id="page-title" className="visually-hidden" tabIndex={-1}>
            가게 검색
          </h1>
        )}
        {view === 'list' && (
        <div className="hero">
          <div className="hero-text">
          <h1 id="page-title" className="title" tabIndex={-1}>
            모란역 근처에서
            <br />
            괜찮았던 곳을 모았어요
          </h1>
          <p className="lead">
            <span className="wide-only">직접 가 본 식당과 카페만 적었어요. </span>
            {hasPlaceholder && '가게 정보는 아직 예시예요.'}
          </p>
          </div>
          {/* 장식용 이모지(Twemoji). 출처는 아래 footer와 public/emoji/LICENSE.txt */}
          <div className="hero-art" aria-hidden="true">
            <img className="hero-art-main" src={publicPath('emoji/cooked-rice.svg')} alt="" width="40" height="40" />
            <img className="hero-art-sub" src={publicPath('emoji/hot-beverage.svg')} alt="" width="40" height="40" />
          </div>
        </div>
        )}

        <div className="layout" data-view={view}>
          <section className="list-area" aria-label="장소 목록">
            {view === 'list' && (
              <>
            <div className="segment" role="group" aria-label="누구와 갈지" data-active={tab}>
              <span className="segment-thumb" aria-hidden="true" />
              {AUDIENCES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="segment-button"
                  aria-pressed={tab === a.id}
                  onClick={() => pickTab(a.id)}
                >
                  <span className="wide-only">{a.long}</span>
                  <span className="narrow-only">{a.short}</span>
                </button>
              ))}
            </div>

            <KindFilter value={kind} onChange={pickKind} onRecommend={openRecommend} />
              </>
            )}
            {searching && <TimeFilter ref={timeFilter} value={when} now={now} onChange={changeWhen} onOpenSheet={openTimeSheet} />}

            <div className="results">
              {/* 시간으로 묶었으면 묶음마다 개수가 있으므로, 전체 개수는 화면 낭독기에만 알린다 */}
              {/* 즐겨찾기가 비었으면 "0곳" 대신 아래 안내가 알려 준다 */}
              <div className={byTime || (view === 'favorites' && nothingDrawn) ? 'visually-hidden' : 'results-head'}>
                <p className="count" aria-live="polite">
                  {pickedIds
                    ? pickedIds.length > 0
                      ? `${pickedIds.length}곳 골랐어요`
                      : '해제할 곳을 골라 주세요'
                    : byTime
                    ? `갈 수 있는 곳 ${visitable}곳`
                    : `${searching && query.trim() ? '검색 결과' : '모두'} ${visible.length}곳`}
                  {/* 아래에 따로 묶인 다른 역 가게도 센다는 것을 적어 둔다 */}
                  {!byTime &&
                    view !== 'favorites' &&
                    stations.length > 1 &&
                    ` (${stations
                      .filter((g) => g.station !== HOME_STATION)
                      .map((g) => `${g.station} ${staying(g.places).length}곳`)
                      .join(', ')} 포함)`}
                </p>
                {pickedIds && (
                  <button
                    type="button"
                    className="pick-all"
                    role="checkbox"
                    aria-checked={allPicked ? true : pickedIds.length > 0 ? 'mixed' : false}
                    onClick={() => setPicked(allPicked ? [] : visible.map((p) => p.id))}
                  >
                    <CheckIcon checked={allPicked} />
                    전체 선택
                  </button>
                )}
              </div>

            {searching && when && when !== 'now' && isPast(when, now) ? (
              <p className="empty">이미 지난 시간이에요. 시간을 다시 골라 주세요.</p>
            ) : !nothingDrawn ? (
              <>
                {groups.filter((g) => !(foldable && g.key === 'none')).map(renderGroup)}
                {/* 시간만 골랐을 때 못 가는 곳을 펼치고 접는다 */}
                {foldable && (
                  <button type="button" className="fold-button" aria-expanded={showClosed} onClick={() => setShowClosed(!showClosed)}>
                    {when === 'now' ? '지금' : '이 시간엔'} 못 가는 {closedCount}곳 {showClosed ? '접기' : '보기'}
                  </button>
                )}
                {foldable && groups.filter((g) => g.key === 'none').map(renderGroup)}
                {view === 'favorites' && <p className="favorites-note">즐겨찾기는 이 브라우저에만 저장돼요.</p>}
              </>
            ) : view === 'favorites' ? (
              <div className="favorites-empty">
                <StarIcon size={40} />
                <p className="favorites-empty-title">아직 즐겨찾기한 곳이 없어요</p>
                <p>가게 상세에서 별을 누르면 여기에 모여요.</p>
                <p className="favorites-empty-note">이 브라우저에만 저장돼요.</p>
              </div>
            ) : (
              <p className="empty">
                {searching ? (
                  <>
                    “{query.trim()}”에 맞는 가게 이름이 없어요.
                    <br />
                    메뉴 말고 가게 이름으로 찾아 주세요.
                  </>
                ) : (
                  '이 종류로 적어 둔 곳이 아직 없어요.'
                )}
              </p>
            )}
            </div>
            {pickedIds && (
              <div className="pick-bar">
                <button type="button" disabled={pickedIds.length === 0} onClick={() => removeRows(pickedIds)}>
                  {pickedIds.length > 0 ? `${pickedIds.length}곳 해제` : '해제'}
                </button>
              </div>
            )}
          </section>

          {!narrow && detail && <PlaceDetail place={detail} visit={visitInfo(detail, when)} />}
        </div>
      </main>

      {/* 아래에 해제 버튼이나 되돌리기가 있으면 겹치므로 숨긴다 */}
      {!pickedIds && !removed && <ScrollTopButton focusTargetId="page-title" />}
      <UndoToast removed={removed} onUndo={undoRemove} onHide={() => setRemoved(null)} />

      <RegionSheet open={regionOpen} onClose={() => setRegionOpen(false)} />

      <TimeSheet
        open={timeOpen}
        onClose={() => setTimeOpen(false)}
        value={when === 'now' ? null : when}
        now={now}
        countFor={(visit: Visit) => countVisitable(found, visit, now)}
        onApply={changeWhen}
        onClosed={(dialog) => {
          // "변경"으로 열어 지우면 연 버튼이 사라져 초점을 잃는다. 그때는 "직접"으로 옮긴다.
          if (focusLost(dialog)) timeFilter.current?.querySelector<HTMLElement>('[data-custom]')?.focus({ preventScroll: true })
        }}
        anchor={timeAnchor}
      />

      {/* 넓은 화면으로 바뀌면 시트를 닫는다 */}
      <PlaceSheet
        place={sheetPlace}
        visit={visitInfo(sheetPlace, sheetWhen)}
        open={narrow && sheetOpen}
        onClose={() => {
          setSheetOpen(false)
          setSheetHint(false)
        }}
        onClosed={(dialog) => {
          // 시트에서 별을 끈 가게는 이때부터 접힌다. 다 내려간 뒤라 사라지는 것이 보인다.
          flushSync(() => setFrozenOrder(null))
          // 시트를 연 줄이 빠지면 돌아간 초점을 잃으므로 제목으로 옮긴다
          if (view === 'favorites' && (focusLost(dialog) || document.activeElement?.closest('[inert]'))) {
            document.getElementById('page-title')?.focus({ preventScroll: true })
          }
        }}
        position={sheetPosition}
        hint={sheetHint}
        onHintEnd={() => setSheetHint(false)}
        onPrev={() => moveSheet(-1)}
        onNext={() => moveSheet(1)}
        dir={sheetDir}
      />
    </div>
  )
}

