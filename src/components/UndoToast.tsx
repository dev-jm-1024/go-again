import { useEffect, useEffectEvent, useRef } from 'react'

/** 되돌리기를 보여 주는 시간(ms) */
const SHOW_MS = 8000

interface Props {
  /** 한 일. 없으면 알림을 숨긴다. */
  message: string | null
  onUndo: () => void
  /** 시간이 지나 알림을 치울 때 */
  onHide: () => void
}

/** 화면 아래에 잠깐 뜨는 "해제했어요 · 되돌리기". 알림 칸은 늘 두어서 화면 낭독기가 바뀐 글을 읽게 한다. */
export function UndoToast({ message, onUndo, onHide }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const hide = useEffectEvent(onHide)

  useEffect(() => {
    if (!message) return
    const timer = window.setInterval(() => {
      // 누르려고 마우스를 올렸거나 초점을 둔 동안에는 치우지 않는다
      if (!ref.current?.matches(':hover, :focus-within')) hide()
    }, SHOW_MS)
    return () => window.clearInterval(timer)
  }, [message])

  return (
    <div ref={ref} className="undo-toast" data-visible={!!message}>
      <span role="status">{message ?? ''}</span>
      {message && (
        <button type="button" onClick={onUndo}>
          되돌리기
        </button>
      )}
    </div>
  )
}
