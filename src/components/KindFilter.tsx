import { KINDS, type Kind } from '../types'

export type KindFilterValue = Kind | '전체'

const OPTIONS: KindFilterValue[] = ['전체', ...KINDS]

interface Props {
  value: KindFilterValue
  onChange: (value: KindFilterValue) => void
  /** "추천"은 거르기가 아니라 추천 채팅으로 간다 */
  onRecommend: () => void
}

/** 종류 고르기. 글자만 놓고, 고른 칸만 바탕색이 바뀐다(움직임 없음). 끝의 "추천"은 추천 채팅으로 간다. */
export function KindFilter({ value, onChange, onRecommend }: Props) {
  return (
    <div className="chips">
      {/* "추천"은 거르기가 아니므로 그룹 밖에 둔다(화면 낭독기가 종류 선택지로 읽지 않게) */}
      <div className="chips-group" role="group" aria-label="종류">
        {OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            className="chip"
            data-kind={option}
            aria-pressed={value === option}
            onClick={() => onChange(option)}
          >
            {option}
          </button>
        ))}
      </div>
      <button type="button" className="chip" data-kind="추천" onClick={onRecommend}>
        추천
      </button>
    </div>
  )
}
