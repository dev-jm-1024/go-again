import { KIND_QUESTION } from '../kinds'
import { KINDS, type Kind } from '../types'
import { ChoiceSheet } from './ChoiceSheet'

/** 카드 아래 설명. 다른 질문의 카드와 같은 모양으로 보이게 한다. */
const KIND_DESC: Record<Kind, string> = { 식당: '밥 먹을 곳', 카페: '커피·디저트' }

interface Props {
  open: boolean
  onClose: () => void
  onPick: (kind: Kind) => void
  /** 목록에서 보고 있던 종류. 그 카드에 테두리를 둘러 표시만 한다. */
  current: Kind | null
  /** 제목 위 단계 표시. 예: '1/4' */
  step?: string
}

/** 추천 채팅의 첫 질문: 식당·카페 고르기. 다른 질문과 같은 한 줄 카드로 보여 준다. */
export function KindPickSheet({ open, onClose, onPick, current, step }: Props) {
  return (
    <ChoiceSheet
      open={open}
      title={KIND_QUESTION}
      step={step}
      choices={KINDS.map((k) => ({ id: k, label: k, desc: KIND_DESC[k], current: k === current }))}
      onPick={(id) => onPick(id as Kind)}
      onClose={onClose}
    />
  )
}
