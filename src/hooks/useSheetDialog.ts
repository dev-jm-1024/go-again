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
