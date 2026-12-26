import type { Ref } from 'react'
import type { SeoulTime } from '../openStatus'
import { PRESETS, presetVisit, sameVisit, visitLabel, type When } from '../visitTime'

interface Props {
  ref: Ref<HTMLDivElement>
  value: When | null
  now: SeoulTime
  onChange: (value: When | null) => void
  /** 날짜와 시간을 직접 고르는 창을 연다 */
  onOpenSheet: () => void
}

/** 검색창 아래의 시간 고르기. 고른 버튼을 다시 누르면 풀린다. "저녁"이 몇 시인지 알 수 있게 아래에 날짜와 시간을 적는다. */
export function TimeFilter({ ref, value, now, onChange, onOpenSheet }: Props) {
  const visit = value === 'now' ? null : value
  const preset = visit && PRESETS.find((p) => sameVisit(presetVisit(p, now), visit))

  return (
    <div className="time-filter" ref={ref}>
      <div className="time-chips" role="group" aria-label="언제 갈지">
        <button type="button" className="time-chip" aria-pressed={value === 'now'} onClick={() => onChange(value === 'now' ? null : 'now')}>
          지금
        </button>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="time-chip"
            aria-pressed={preset === p}
            onClick={() => onChange(preset === p ? null : presetVisit(p, now))}
          >
            {p.label}
          </button>
        ))}
        {/* 켜고 끄는 버튼이 아니라 창을 연다. 직접 고른 시간이면 색만 바꾼다(고른 시간은 아래 글로 알린다) */}
        <button type="button" className="time-chip" data-custom data-on={(visit && !preset) || undefined} aria-haspopup="dialog" onClick={onOpenSheet}>
          직접
        </button>
      </div>
      {visit && (
        <button type="button" className="time-summary" aria-haspopup="dialog" onClick={onOpenSheet}>
          <span>{visitLabel(visit, now)}</span>
          <span className="time-summary-edit">변경</span>
        </button>
      )}
    </div>
  )
}
