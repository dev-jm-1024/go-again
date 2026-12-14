import { useEffect, useState } from 'react'

/** 화면 높이의 절반만큼 내려가면 나타난다 */
const SHOW_AFTER = 0.5

/** 스크롤을 내리면 오른쪽 아래에 나타나 맨 위로 올려 주는 버튼 */
export function ScrollTopButton({ focusTargetId }: { focusTargetId: string }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      setVisible(window.scrollY > window.innerHeight * SHOW_AFTER)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const toTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
    // 키보드로 누른 경우 초점이 사라진 버튼에 남지 않도록 맨 위 제목으로 옮긴다
    document.getElementById(focusTargetId)?.focus({ preventScroll: true })
  }

  return (
    <button
      type="button"
      className="scroll-top"
      data-visible={visible}
      aria-label="맨 위로"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={toTop}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M10 16V4M4.5 9.5 10 4l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
}
