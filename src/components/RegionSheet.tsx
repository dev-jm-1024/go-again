import { useBackdropClose } from '../hooks/useBackdropClose'
import { useSheetDialog } from '../hooks/useSheetDialog'

interface Props {
  open: boolean
  onClose: () => void
}

/** 메인 화면 "지역" 버튼의 안내. 다른 지역은 아직 없어서 준비 중이라고만 알린다. */
export function RegionSheet({ open, onClose }: Props) {
  const ref = useSheetDialog(open, 'region-title')
  const backdrop = useBackdropClose(onClose)

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="region-title"
      aria-describedby="region-desc"
      onClose={onClose}
      onCancel={(e) => {
        // Esc: 바로 닫지 않고 닫히는 전환을 거친다
        e.preventDefault()
        onClose()
      }}
      {...backdrop}
    >
      <div className="sheet-body">
        <div className="sheet-handle" aria-hidden="true" />
        <div>
          <h2 id="region-title" className="region-title" tabIndex={-1}>
            아직 준비 중인 서비스예요
          </h2>
          <p id="region-desc" className="region-desc">
            지금은 모란만 볼 수 있어요.
            <br />
            다른 지역도 준비하고 있어요.
          </p>
        </div>
        <button type="button" className="region-ok" onClick={onClose}>
          확인
        </button>
      </div>
    </dialog>
  )
}
