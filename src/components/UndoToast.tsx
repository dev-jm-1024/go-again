import { useEffect, useEffectEvent, useRef, useState } from 'react'

/** 되돌리기를 보여 주는 시간(ms) */
const SHOW_MS = 8000

interface Props {
  /** 방금 뺀 곳. 없으면 알림을 숨긴다. */
  removed: string[] | null
  onUndo: () => void
  /** 시간이 지나 알림을 치울 때 */
  onHide: () => void
}

/** 화면 아래에 잠깐 떠오르는 "즐겨찾기에서 N곳을 뺐어요 · 되돌리기" */
export function UndoToast({ removed, onUndo, onHide }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const hide = useEffectEvent(onHide)
  // 내려가며 사라지는 동안에도 글이 남아 있게 마지막 개수를 기억한다
  const [count, setCount] = useState(0)
  if (removed && removed.length !== count) setCount(removed.length)
  const message = `즐겨찾기에서 ${count}곳을 뺐어요`

  useEffect(() => {
    if (!removed) return
    const timer = window.setInterval(() => {
      // 누르려고 마우스를 올렸거나 초점을 둔 동안에는 치우지 않는다
      if (!ref.current?.matches(':hover, :focus-within')) hide()
    }, SHOW_MS)
    return () => window.clearInterval(timer)
  }, [removed])

  return (
    <>
      {/* 늘 두어서 화면 낭독기가 바뀐 글을 읽게 한다. 보이는 알림은 아래에 따로 그린다. */}
      <p className="visually-hidden" role="status">
        {removed ? message : ''}
      </p>
      <div ref={ref} className="undo-toast" data-visible={!!removed}>
        <span aria-hidden="true">{message}</span>
        <button type="button" onClick={onUndo}>
          되돌리기
        </button>
      </div>
    </>
  )
}
