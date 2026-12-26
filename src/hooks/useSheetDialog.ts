import { useEffect, useRef } from 'react'

/**
 * 아래에서 올라오는 시트(<dialog class="sheet">)를 열고 닫는다.
 * - 열 때: showModal 후 focusId 요소(보통 제목)에 초점을 둔다. 화면 낭독기가 제목부터 읽는다.
 * - 닫을 때: 바로 닫으면 Safari에서는 그 자리에서 사라지므로,
 *   data-closing을 붙여 내려가는 전환을 보여 준 뒤 실제로 닫는다(App.css).
 */
export function useSheetDialog(open: boolean, focusId: string) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open) {
      // 닫히는 도중에 다시 열면 닫힘을 취소한다
      delete dialog.dataset.closing
      if (!dialog.open) {
        dialog.showModal()
        document.getElementById(focusId)?.focus()
      }
      return
    }
    if (!dialog.open) return

    dialog.dataset.closing = ''
    let done = false
    const finish = () => {
      if (done) return
      done = true
      dialog.close()
      delete dialog.dataset.closing
    }
    const onEnd = (e: TransitionEvent) => {
      if (e.target === dialog && e.propertyName !== 'opacity') finish()
    }
    dialog.addEventListener('transitionend', onEnd)
    // 전환이 끝났다는 신호가 오지 않는 경우(탭이 숨겨짐, 움직임 줄이기 등)에 대비
    const timer = window.setTimeout(finish, 600)
    return () => {
      dialog.removeEventListener('transitionend', onEnd)
      window.clearTimeout(timer)
    }
  }, [open, focusId])

  return ref
}

/**
 * 시트가 닫힌 뒤(close 이벤트) 초점을 잃었는지. 시트를 연 버튼이 사라졌으면 브라우저가 초점을 돌려줄 곳이 없다.
 * 숨겨진 시트 안의 초점은 다음 화면을 그릴 때에야 치워지므로, 아직 시트 안에 남아 있어도 잃은 것으로 본다.
 */
export function focusLost(closed: Element): boolean {
  const active = document.activeElement
  return !active || active === document.body || closed.contains(active)
}
