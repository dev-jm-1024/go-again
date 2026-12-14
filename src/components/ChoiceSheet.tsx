import { useSheetDialog } from '../hooks/useSheetDialog'

export interface Choice {
  id: string
  label: string
  /** 카드 아래 작은 글씨. 예: '설렁탕·감자탕·국밥' */
  desc?: string
  /** 목록에서 보고 있던 것 등, 테두리로 표시만 한다 */
  current?: boolean
}

interface Props {
  open: boolean
  /** 질문. 시트 제목이 된다 */
  title: string
  /** 제목 위 작은 글씨. 예: '2/3' */
  step?: string
  choices: Choice[]
  onPick: (id: string) => void
  /** 사용자가 닫았을 때(닫기, 바깥, Esc) */
  onClose: () => void
}

/**
 * 선택지 고르기. 화면을 검게 덮고 큰 카드 메뉴(한 줄에 하나, 설명 한 줄)를 화면 가운데에 띄운다.
 * 추천 채팅의 질문(식당·카페 포함)에 쓴다.
 */
export function ChoiceSheet({ open, title, step, choices, onPick, onClose }: Props) {
  const ref = useSheetDialog(open, 'choice-title')

  return (
    <dialog
      ref={ref}
      className="sheet choice-sheet"
      aria-labelledby="choice-title"
      // 고른 뒤 스크립트가 닫을 때(open이 이미 false)는 부르지 않는다. 사용자가 닫았을 때만 onClose.
      onClose={() => {
        if (open) onClose()
      }}
      onCancel={(e) => {
        // Esc: 바로 닫지 않고 닫히는 전환을 거친다
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        // 카드 바깥(검은 바탕)을 누르면 닫는다. 시트가 화면 전체를 덮으므로 안쪽 빈 곳도 바깥으로 본다.
        const target = e.target as Element
        if (target === e.currentTarget || target.classList.contains('choice-body')) onClose()
      }}
    >
      <div className="choice-body">
        {step && <p className="choice-step">{step}</p>}
        <h2 id="choice-title" className="choice-title" tabIndex={-1}>
          {title}
        </h2>
        <div className="choice-cards">
          {choices.map((c) => (
            <button
              key={c.id}
              type="button"
              className="choice-card"
              data-current={c.current || undefined}
              onClick={() => onPick(c.id)}
            >
              <span className="choice-text">
                <span className="choice-label">{c.label}</span>
                {c.desc && <span className="choice-desc">{c.desc}</span>}
              </span>
            </button>
          ))}
        </div>
        <button type="button" className="choice-close" onClick={onClose}>
          닫기
        </button>
      </div>
    </dialog>
  )
}
