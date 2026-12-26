import { useState, type CSSProperties } from 'react'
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
  /** 넓은 화면에서 창을 띄울 자리(px). 시간 버튼 바로 아래 */
  anchor: { left: number; top: number }
}

/** 갈 날짜와 시간 직접 고르기. 시간은 숙소 달력처럼 시작과 끝을 차례로 누른다. */
export function TimeSheet({ open, onClose, value, now, countFor, onApply, anchor }: Props) {
  const ref = useSheetDialog(open, 'time-title')
  const backdrop = useBackdropClose(onClose)

  const initial = (): Draft => (value && !isPast(value, now) ? value : defaultVisit(now))
  const [draft, setDraft] = useState(initial)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setDraft(initial())
  }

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
      onClose={() => {
        if (open) onClose()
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

        <div>
          <p className="time-picked" aria-live="polite">
            <span>시간</span>
            {start !== null && <strong>{hoursLabel({ start, end })}</strong>}
          </p>
          <div className="time-hours" role="group" aria-label="시간">
            {VISIT_HOURS.map((h) => (
              <button
                key={h}
                type="button"
                className="time-hour"
                data-part={part(h)}
                aria-pressed={part(h) !== undefined}
                disabled={pastHour(h)}
                onClick={() => pickHour(h)}
              >
                <span>{h}시</span>
              </button>
            ))}
          </div>
          <p className="time-tip">
            {start === null ? '시작과 끝을 차례로 눌러 주세요' : end === null ? '끝 시간도 누르면 그 사이로 찾아요' : '바꾸려면 시작 시간부터 다시 눌러 주세요'}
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
