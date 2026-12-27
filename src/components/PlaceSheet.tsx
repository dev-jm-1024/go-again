import { useEffect, useRef, type PointerEvent } from 'react'
import { useBackdropClose } from '../hooks/useBackdropClose'
import { useSheetDialog } from '../hooks/useSheetDialog'
import type { Place } from '../types'
import type { VisitInfo } from '../visitTime'
import { FavoriteButton } from './FavoriteButton'
import { PlaceActions } from './PlaceActions'
import { PlaceInfo } from './PlaceInfo'
import { PlaceTile } from './PlaceTile'

interface Props {
  /** 보여 줄 장소. 닫히는 동안에도 내용이 남아 있도록 마지막 장소를 계속 넘긴다. */
  place: Place | null
  /** 시간으로 찾았을 때 그 시간에 갈 수 있는지 */
  visit?: VisitInfo
  open: boolean
  onClose: () => void
  /** 내려가는 전환까지 끝나 완전히 닫힌 뒤 */
  onClosed?: (dialog: HTMLDialogElement) => void
  /** 지금 목록에서 몇 번째인지(1부터)와 전체 개수 */
  position: { index: number; total: number } | null
  /** 이전·다음 가게. 끝에서는 반대쪽 끝으로 돌아간다. */
  onPrev: () => void
  onNext: () => void
  /** 좌우로 밀 수 있다는 안내를 보여 줄지(처음 한 번) */
  hint: boolean
  /** 안내가 끝나거나 사용자가 직접 밀면 부른다 */
  onHintEnd: () => void
  /** 마지막으로 넘긴 방향. 내용이 그쪽에서 들어온다. 처음 열 때는 없음. */
  dir: 'next' | 'prev' | null
}

/** 이 거리(px)보다 길게 좌우로 밀면 다음·이전 가게로 넘긴다 */
const SWIPE_DISTANCE = 60
/** 좁은 화면에서 아래에서 올라오는 상세 시트 */
export function PlaceSheet({ place, visit, open, onClose, onClosed, position, onPrev, onNext, hint, onHintEnd, dir }: Props) {
  // 브라우저는 첫 버튼(이전)에 초점을 두는데, 제목에 두어야 화면 낭독기가 가게 이름부터 읽는다
  const ref = useSheetDialog(open, 'sheet-title')
  const backdrop = useBackdropClose(onClose)
  const bodyRef = useRef<HTMLDivElement>(null)
  const canMove = !!position && position.total > 1
  const contentRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; axis: 'x' | 'y' | null; dx: number } | null>(null)

  const setOffset = (dx: number, animate: boolean) => {
    const el = contentRef.current
    if (!el) return
    el.style.transition = animate ? 'transform var(--dur-base) var(--ease-move)' : 'none'
    el.style.transform = dx ? `translateX(${dx}px)` : ''
  }

  // 손가락으로 좌우로 밀기. 세로 스크롤은 브라우저에 맡긴다(touch-action: pan-y).
  const onPointerDown = (e: PointerEvent) => {
    // 두 번째 손가락이 닿으면 밀기가 아니다. 하던 밀기를 그만두고 제자리로 돌린다.
    if (!e.isPrimary) {
      if (drag.current) setOffset(0, true)
      drag.current = null
      return
    }
    // 새 제스처는 남은 상태를 덮어쓴다(손 뗀 신호를 놓쳤어도 밀기가 굳지 않게)
    if (!canMove || e.pointerType === 'mouse') return
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: null, dx: 0 }
  }
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (d.axis === 'x' && hint) onHintEnd()
    }
    if (d.axis !== 'x') return
    d.dx = dx
    // 손가락보다 조금 덜 따라오게 해서 끌리는 느낌을 준다
    setOffset(dx * 0.6, false)
  }
  const endDrag = (e: PointerEvent, cancelled: boolean) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (d.axis !== 'x') return
    if (!cancelled && Math.abs(d.dx) >= SWIPE_DISTANCE) {
      // 새 내용은 key가 바뀌어 새로 그려지므로 위치를 되돌릴 필요가 없다
      if (d.dx < 0) onNext()
      else onPrev()
    } else {
      setOffset(0, true)
    }
  }

  // 다른 가게로 넘기면 맨 위부터 보이게 한다
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
    // 제목에 초점이 있던 채로 넘기면(←·→ 키) 내용이 새로 그려지며 초점이 시트 밖(body)으로 빠진다.
    // 그러면 다음 키가 시트에 닿지 않으므로 새 제목으로 옮긴다. 화면 낭독기도 새 가게 이름을 읽는다.
    const dialog = ref.current
    if (dialog?.open && !dialog.contains(document.activeElement)) {
      document.getElementById('sheet-title')?.focus({ preventScroll: true })
    }
  }, [place?.id, ref])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="sheet-title"
      onClose={(e) => {
        onClose()
        onClosed?.(e.currentTarget)
      }}
      onCancel={(e) => {
        // Esc: 바로 닫지 않고 닫히는 전환을 거친다
        e.preventDefault()
        onClose()
      }}
      onKeyDown={(e) => {
        // Alt+← (브라우저 뒤로 가기) 같은 조합 키는 브라우저에 맡긴다
        if (!canMove || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
        if (e.key === 'ArrowRight') onNext()
        else if (e.key === 'ArrowLeft') onPrev()
      }}
      {...backdrop}
    >
      {place && (
        <div className="sheet-body" ref={bodyRef}>
          <div className="sheet-handle" aria-hidden="true" />
          <div className="sheet-head">
            <PlaceTile place={place} size="l" />
            <div className="sheet-tools">
              {canMove && (
                <div className="sheet-nav">
                  <button type="button" className="sheet-nav-button" aria-label="이전 가게" onClick={onPrev}>
                    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <span className="sheet-count">
                    {position.index} / {position.total}
                  </span>
                  <button type="button" className="sheet-nav-button" aria-label="다음 가게" onClick={onNext}>
                    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </div>
              )}
              <button type="button" className="sheet-close" onClick={onClose}>
                닫기
              </button>
            </div>
          </div>
          {/* key가 바뀌면 새로 그려지며 넘긴 방향에서 들어온다 */}
          <div
            key={place.id}
            ref={contentRef}
            className="sheet-content"
            data-dir={dir ?? undefined}
            data-hint={(hint && canMove) || undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={(e) => endDrag(e, false)}
            onPointerCancel={(e) => endDrag(e, true)}
          >
          <div className="detail-head">
            <div>
              <p className="detail-kind">
                {place.kind} · {place.category}
              </p>
              <h2 id="sheet-title" className="detail-name" tabIndex={-1}>
                {place.name}
              </h2>
            </div>
            <FavoriteButton place={place} />
          </div>
          <PlaceInfo place={place} visit={visit} />
          <PlaceActions place={place} />
          </div>
        </div>
      )}
      {hint && canMove && (
        <p className="swipe-hint" role="status" onAnimationEnd={onHintEnd}>
          <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          옆으로 밀어서 다른 가게 보기
          <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </p>
      )}
    </dialog>
  )
}
