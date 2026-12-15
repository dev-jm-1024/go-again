import { useRef, type MouseEvent, type PointerEvent } from 'react'

/**
 * 시트 바깥(어두운 바탕)을 누르면 닫는다. <dialog>에 그대로 펼쳐 넣는다.
 * 누르기 시작한 곳과 뗀 곳이 모두 바탕일 때만 닫는다. 시트 안에서 글자를 고르다 바탕에서 손을 떼면
 * 브라우저는 click을 둘의 공통 조상(dialog)에 보내는데, 그것까지 바탕 클릭으로 보면 안 된다.
 */
export function useBackdropClose(onClose: () => void) {
  const downOnBackdrop = useRef(false)
  return {
    onPointerDown: (e: PointerEvent<HTMLDialogElement>) => {
      downOnBackdrop.current = e.target === e.currentTarget
    },
    onClick: (e: MouseEvent<HTMLDialogElement>) => {
      if (downOnBackdrop.current && e.target === e.currentTarget) onClose()
      downOnBackdrop.current = false
    },
  }
}
