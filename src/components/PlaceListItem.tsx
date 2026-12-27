import { useRef, type MouseEvent, type PointerEvent } from 'react'
import { useFold } from '../hooks/useFold'
import { displayName } from '../listOrder'
import { buildRouteLink, detectMobilePlatform, watchIosFallback } from '../naverMap'
import type { SeoulTime } from '../openStatus'
import { placeStatus, placeTodayHours } from '../placeStatus'
import type { Place } from '../types'
import { HOME_STATION, stationOf } from '../station'
import type { VisitFit } from '../visitTime'
import { CheckIcon } from './CheckIcon'
import { PlaceTile } from './PlaceTile'
import { StarIcon } from './StarIcon'

const platform = detectMobilePlatform()
/** 밀었을 때 드러나는 칸의 너비(px) */
const ACTION_WIDTH = 88

/** 줄을 밀어서 여는 칸. 오른쪽으로 밀면 길찾기, 왼쪽으로 밀면 제거(즐겨찾기 화면에서만) */
export type SwipeAction = 'route' | 'remove'

/** 칸이 열렸을 때 줄이 밀려 있는 거리(px) */
const offsetOf = (action: SwipeAction | null) => (action === 'route' ? ACTION_WIDTH : action === 'remove' ? -ACTION_WIDTH : 0)

interface Props {
  place: Place
  /** 짧은 이름 대신 전체 상호명을 보인다(검색 결과. 이름의 어디가 맞았는지 알 수 있게) */
  fullName: boolean
  /** 즐겨찾기한 곳이면 이름 옆에 별을 보인다(누르는 것은 상세의 별) */
  favorite: boolean
  /** 여러 곳을 고르는 중이면 이 줄을 골랐는지. 누르면 상세 대신 고르기가 된다(onSelect). 고르는 중이 아니면 없다. */
  checked?: boolean
  /** 역별로 묶지 않은 목록이면 기준 역이 아닌 가게에 역 이름을 적는다 */
  showStation: boolean
  /** 시간으로 찾았을 때 그 시간에 갈 수 있는지. 지금 영업 상태 대신 보인다. */
  visit?: VisitFit
  /** 넓은 화면에서 오른쪽 카드에 보이는 장소인지 */
  selected: boolean
  /** 좁은 화면이면 누를 때 시트가 열린다 */
  opensSheet: boolean
  onSelect: () => void
  /** 서울 기준 현재 시각. 영업 상태 계산에 쓴다. */
  now: SeoulTime
  /** 밀어서 열려 있는 칸(한 번에 한 줄만) */
  swiped: SwipeAction | null
  onSwipedChange: (action: SwipeAction | null) => void
  /** 있으면 왼쪽으로 밀어 "제거"를 열 수 있다 */
  onRemove?: () => void
  /** 처음 한 번: 살짝 밀렸다 돌아와 길찾기 칸이 있음을 보여 준다 */
  peek: boolean
  onPeekEnd: () => void
  /** 목록에서 빠지는 중이면 접히며 사라진다. 다 접히면 onLeft를 부른다(useFold.ts). */
  leaving: boolean
  /** 되돌려서 다시 들어온 줄이면 자리를 펴며 나타난다 */
  entering: boolean
  onLeft: () => void
}

export function PlaceListItem({ place, fullName, favorite, checked, showStation, visit, selected, opensSheet, onSelect, now, swiped, onSwipedChange, onRemove, peek, onPeekEnd, leaving, entering, onLeft }: Props) {
  const status = placeStatus(place, now)
  const picking = checked !== undefined
  // 휴대폰이고 좌표가 있을 때만 밀어서 길찾기를 쓸 수 있다
  const route = opensSheet && !picking ? buildRouteLink(place, platform, window.location.origin) : null
  const removable = opensSheet && !picking && !!onRemove

  const itemRef = useFold<HTMLLIElement>({ leaving, entering, onLeft })
  const rowRef = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; axis: 'x' | 'y' | null; offset: number } | null>(null)
  /** 방금 민 손가락이 떨어질 때 생기는 click을 무시하려고 쓴다 */
  const dragged = useRef(false)

  const onPointerDown = (e: PointerEvent) => {
    // 두 번째 손가락이 닿으면 밀기가 아니다. 하던 밀기를 그만두고 제자리로 돌린다.
    if (!e.isPrimary) {
      cancelDrag()
      return
    }
    dragged.current = false
    if ((!route && !removable) || e.pointerType === 'mouse') return
    // 새 제스처는 남은 상태를 덮어쓴다(손 뗀 신호를 놓쳤어도 밀기가 굳지 않게)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: null, offset: offsetOf(swiped) }
  }

  const cancelDrag = () => {
    const row = rowRef.current
    if (drag.current && row) {
      row.style.transition = ''
      row.style.transform = ''
    }
    drag.current = null
  }

  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current
    const row = rowRef.current
    if (!d || d.id !== e.pointerId || !row) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    }
    if (d.axis !== 'x') return
    dragged.current = true
    const raw = offsetOf(swiped) + dx
    // 열 칸이 없는 쪽으로는 안 밀리고(열린 칸을 닫을 때도 제자리까지만), 칸 너비를 넘으면 덜 따라온다
    const max = route && swiped !== 'remove' ? ACTION_WIDTH : 0
    const min = removable && swiped !== 'route' ? -ACTION_WIDTH : 0
    const edge = Math.min(Math.max(raw, min), max)
    d.offset = edge === 0 ? 0 : edge + (raw - edge) * 0.3
    row.style.transition = 'none'
    row.style.transform = `translateX(${d.offset}px)`
  }

  const endDrag = (e: PointerEvent, cancelled: boolean) => {
    const d = drag.current
    const row = rowRef.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (d.axis !== 'x' || !row) return
    // 인라인 값을 지우면 CSS(data-swiped)가 정한 자리로 부드럽게 간다
    row.style.transition = ''
    row.style.transform = ''
    const next = cancelled ? swiped : d.offset > ACTION_WIDTH / 2 ? 'route' : d.offset < -ACTION_WIDTH / 2 ? 'remove' : null
    if (next !== swiped) onSwipedChange(next)
  }

  const onClick = (e: MouseEvent) => {
    // 민 손가락을 뗄 때 생기는 click은 무시한다. 키보드(Enter·Space)로 누른 click은 detail이 0이라 그대로 받는다.
    const fromSwipe = dragged.current && e.detail !== 0
    dragged.current = false
    if (fromSwipe) return
    // 칸이 열려 있으면 누를 때 먼저 닫는다
    if (swiped) {
      onSwipedChange(null)
      return
    }
    onSelect()
  }

  return (
    <li ref={itemRef} className="row-item" inert={leaving} data-closed={visit?.fit === 'none' || undefined} data-swiped={swiped ?? undefined}>
      {route && (
        <a
          className="row-action"
          href={route.href}
          tabIndex={swiped === 'route' ? 0 : -1}
          aria-hidden={swiped !== 'route'}
          aria-label={`${place.name}까지 네이버 지도 앱으로 길찾기`}
          onClick={() => {
            if (platform === 'ios') watchIosFallback(route.fallback)
            onSwipedChange(null)
          }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="10" r="2.3" fill="currentColor" />
          </svg>
          길찾기
        </a>
      )}
      {removable && (
        <button
          type="button"
          className="row-action"
          data-action="remove"
          tabIndex={swiped === 'remove' ? 0 : -1}
          aria-hidden={swiped !== 'remove'}
          aria-label={`${place.name} 즐겨찾기에서 제거`}
          onClick={onRemove}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.2 10.5v5.5M13.8 10.5v5.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          제거
        </button>
      )}
      <button
        ref={rowRef}
        type="button"
        className="row"
        data-peek={(peek && !!route) || undefined}
        role={picking ? 'checkbox' : undefined}
        aria-checked={checked}
        aria-haspopup={opensSheet && !picking ? 'dialog' : undefined}
        // 넓은 화면에서 오른쪽 카드에 보이는 줄. 다시 눌러도 꺼지지 않으므로 토글(aria-pressed)이 아니라 현재 항목으로 알린다.
        aria-current={!opensSheet && !picking && selected ? 'true' : undefined}
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endDrag(e, false)}
        onPointerCancel={(e) => endDrag(e, true)}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget && e.animationName === 'row-peek') onPeekEnd()
        }}
      >
        {picking && <CheckIcon checked={checked} />}
        <PlaceTile place={place} size="m" />
        <span className="row-text">
          <span className="row-title">
            <span className="row-name">{fullName ? place.name : displayName(place)}</span>
            {favorite && (
              <span className="row-favorite">
                <StarIcon filled size={15} />
                <span className="visually-hidden">즐겨찾기</span>
              </span>
            )}
          </span>
          <span className="row-sub">
            {/* 요일마다 시간이 달라 요약과 오늘 상태가 어긋나 보이지 않게, 오늘 영업시간을 보여 준다 */}
            {place.category}
            {showStation && stationOf(place) !== HOME_STATION && ` · ${stationOf(place)}`}
            {!visit && ` · ${placeTodayHours(place, now) ?? place.hoursSummary}`}
          </span>
        </span>
        {visit ? (
          <span className="row-status" data-fit={visit.fit}>
            {visit.text}
          </span>
        ) : (
          status && (
            <span className="row-status" data-state={status.state}>
              {status.label}
            </span>
          )
        )}
        {opensSheet && !picking && (
          // 눌러서 상세를 볼 수 있다는 표시
          <svg className="row-chevron" width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
    </li>
  )
}
