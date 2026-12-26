import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import { useBackdropClose } from '../hooks/useBackdropClose'
import { useSheetDialog } from '../hooks/useSheetDialog'
import { addDays, type SeoulTime } from '../openStatus'
import { dayOf, defaultVisit, hoursLabel, isPast, VISIT_HOURS, type Visit } from '../visitTime'

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토']

interface Draft {
  date: string
  start: number | null
  end: number | null
}

interface Props {
  open: boolean
  onClose: () => void
  /** 지금 고른 시간. 열 때 이 값에서 시작하고, 없으면 오늘 지금부터 1시간으로 시작한다. */
  value: Visit | null
  now: SeoulTime
  /** 그 시간에 갈 수 있는 곳 수(검색어까지 적용) */
  countFor: (visit: Visit) => number
  /** null이면 시간을 지운다 */
  onApply: (visit: Visit | null) => void
  /** 창이 다 닫힌 뒤(브라우저가 초점을 돌려준 뒤) */
  onClosed: (dialog: HTMLDialogElement) => void
  /** 넓은 화면에서 창을 띄울 자리(px). 시간 버튼 바로 아래 */
  anchor: { left: number; top: number }
}

/** 갈 날짜와 시간 직접 고르기. 시간은 숙소 달력처럼 시작과 끝을 차례로 누르거나, 끌어서 잇는다. */
export function TimeSheet({ open, onClose, value, now, countFor, onApply, onClosed, anchor }: Props) {
  const ref = useSheetDialog(open, 'time-title')
  const backdrop = useBackdropClose(onClose)

  const initial = (): Draft => (value && !isPast(value, now) ? value : defaultVisit(now))
  const [draft, setDraft] = useState(initial)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setDraft(initial())
  }
  // 창을 열어 둔 채 자정이 지나면 어제가 된 날짜는 버리고 다시 시작한다
  if (open && draft.date < now.date) setDraft(defaultVisit(now))

  const { date, start, end } = draft
  const pastHour = (h: number, day = date) => isPast({ date: day, start: h, end: null }, now)
  const visit: Visit | null = start === null || isPast({ date, start, end }, now) ? null : { date, start, end }

  const pickDate = (next: string) =>
    // 오늘로 바꿨는데 고른 시작 시간이 이미 지났으면 시간을 다시 고르게 한다
    setDraft(start !== null && pastHour(start, next) ? { date: next, start: null, end: null } : { ...draft, date: next })

  const pickHour = (h: number) => {
    if (start === null || end !== null || h < start) setDraft({ date, start: h, end: null })
    else if (h === start) setDraft({ date, start: null, end: null })
    else setDraft({ date, start, end: h })
  }

  // ── 끌어서 고르기 ──
  const hoursRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; from: number; before: Draft; moved: boolean } | null>(null)
  /** 손을 뗄 때 이미 처리한 시각. 뒤따라오는 click을 무시하려고 쓴다. */
  const handledAt = useRef(-Infinity)

  /** 그 자리의 시간. 시간표를 벗어나면 가장 가까운 칸으로 본다. */
  const hourAt = (x: number, y: number): number | null => {
    const box = hoursRef.current!.getBoundingClientRect()
    const cx = Math.min(Math.max(x, box.left + 2), box.right - 2)
    const cy = Math.min(Math.max(y, box.top + 2), box.bottom - 2)
    const cell = document.elementFromPoint(cx, cy)?.closest<HTMLButtonElement>('.time-hour')
    return cell && !cell.disabled ? Number(cell.dataset.hour) : null
  }

  const onPointerDown = (e: PointerEvent) => {
    // 두 번째 손가락이 닿으면 끌기가 아니다. 끌기 전으로 돌린다.
    if (!e.isPrimary) {
      cancelDrag()
      return
    }
    const from = e.button === 0 ? hourAt(e.clientX, e.clientY) : null
    drag.current = from === null ? null : { id: e.pointerId, from, before: draft, moved: false }
  }

  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    // 시간표 밖에서 마우스를 놓으면 pointerup이 오지 않는다. 누르지 않은 채 움직이면 끝난 것으로 본다.
    if (e.buttons === 0) {
      cancelDrag()
      return
    }
    const h = hourAt(e.clientX, e.clientY)
    if (h === null || (!d.moved && h === d.from)) return
    if (!d.moved) {
      d.moved = true
      // 시간표 밖으로 나가도 계속 따라오게 한다. 누르기만 할 때는 잡지 않는다(버튼의 click이 사라진다).
      hoursRef.current!.setPointerCapture(e.pointerId)
    }
    setDraft({ date, start: Math.min(h, d.from), end: h === d.from ? null : Math.max(h, d.from) })
    // 작은 화면: 반쯤 가려진 줄로 끌면 그 줄이 보이게 올린다
    hoursRef.current!.querySelector(`[data-hour='${h}']`)?.scrollIntoView({ block: 'nearest' })
  }

  // 누르기도 손을 뗄 때 처리한다. 끈 직후에 짧게 누르면 브라우저가 click을 보내지 않는 때가 있다.
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    handledAt.current = e.timeStamp
    if (!d.moved) pickHour(d.from)
  }

  /** 브라우저가 스크롤로 가져가는 등 끌기가 끊기면 끌기 전으로 돌린다 */
  const cancelDrag = () => {
    if (drag.current?.moved) setDraft(drag.current.before)
    drag.current = null
  }

  const onHourClick = (e: MouseEvent, h: number) => {
    // 키보드(Enter·Space, detail이 0)나 화면 낭독기로 누른 것만 받는다. 손가락·마우스는 onPointerUp이 이미 처리했다.
    if (e.detail === 0 || e.timeStamp - handledAt.current > 500) pickHour(h)
  }

  // 화면이 작아 시간표가 다 안 보이면 위아래로 밀 때 스크롤되게 한다. 다 보이면 어느 쪽으로 끌어도 시간을 잇는다.
  const [scrollable, setScrollable] = useState(false)
  useEffect(() => {
    const el = hoursRef.current
    const sheet = el?.closest('.sheet-body')
    if (!el || !sheet || !open) return
    drag.current = null
    // 아주 낮은 화면에서는 시간표가 아니라 시트 전체가 스크롤된다(App.css)
    const measure = () => setScrollable([el, sheet].some((e) => e.scrollHeight > e.clientHeight + 1))
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    observer.observe(sheet)
    // 고른 시간이 가려져 있으면 보이는 데까지 내린다
    el.querySelector("[aria-pressed='true']")?.scrollIntoView({ block: 'nearest' })
    return () => observer.disconnect()
  }, [open])

  const part = (h: number) => {
    if (h === start) return end === null ? 'only' : 'start'
    if (h === end) return 'end'
    return start !== null && end !== null && h > start && h < end ? 'between' : undefined
  }

  return (
    <dialog
      ref={ref}
      className="sheet time-sheet"
      style={{ '--pop-left': `${anchor.left}px`, '--pop-top': `${anchor.top}px` } as CSSProperties}
      aria-labelledby="time-title"
      // 고른 뒤 스크립트가 닫을 때(open이 이미 false)는 부르지 않는다
      onClose={(e) => {
        if (open) onClose()
        onClosed(e.currentTarget)
      }}
      onCancel={(e) => {
        // Esc: 바로 닫지 않고 닫히는 전환을 거친다
        e.preventDefault()
        onClose()
      }}
      {...backdrop}
    >
      <div className="sheet-body">
        <div className="sheet-handle" aria-hidden="true" />
        <div className="time-head">
          <h2 id="time-title" className="region-title" tabIndex={-1}>
            언제 갈 거예요?
          </h2>
          <button type="button" className="sheet-close" onClick={onClose}>
            닫기
          </button>
        </div>

        <div className="time-days" role="group" aria-label="날짜">
          {Array.from({ length: 7 }, (_, i) => addDays(now.date, i)).map((d, i) => {
            const day = DAY_NAMES[dayOf(d)]
            return (
              <button
                key={d}
                type="button"
                className="time-day"
                aria-pressed={d === date}
                onClick={() => pickDate(d)}
              >
                {/* 화면에는 "수 16", 화면 낭독기에는 "수요일 16일" */}
                <span aria-hidden="true">{i === 0 ? '오늘' : day}</span>
                <strong aria-hidden="true">{Number(d.slice(8))}</strong>
                <span className="visually-hidden">
                  {i === 0 && '오늘, '}
                  {day}요일 {Number(d.slice(8))}일
                </span>
              </button>
            )
          })}
        </div>

        <div className="time-section">
          <p className="time-picked" aria-live="polite">
            <span>시간</span>
            {start !== null && <strong>{hoursLabel({ start, end })}</strong>}
          </p>
          <div
            ref={hoursRef}
            className="time-hours"
            role="group"
            aria-label="시간"
            data-scrollable={scrollable || undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={cancelDrag}
          >
            {VISIT_HOURS.map((h) => (
              <button
                key={h}
                type="button"
                className="time-hour"
                data-hour={h}
                data-part={part(h)}
                aria-pressed={part(h) !== undefined}
                disabled={pastHour(h)}
                onClick={(e) => onHourClick(e, h)}
              >
                <span>{h}시</span>
              </button>
            ))}
          </div>
          <p className="time-tip">
            {start === null ? '시작과 끝을 누르거나 끌어 주세요' : end === null ? '끝 시간도 누르면 그 사이로 찾아요' : '다른 시간을 누르거나 끌면 바뀌어요'}
          </p>
        </div>

        <div className="time-actions">
          <button type="button" className="time-clear" onClick={() => onApply(null)}>
            지우기
          </button>
          <button type="button" className="region-ok" disabled={!visit} onClick={() => visit && onApply(visit)}>
            {visit ? `${countFor(visit)}곳 보기` : '시간을 골라 주세요'}
          </button>
        </div>
      </div>
    </dialog>
  )
}
