/** 고르기 동그라미. 골랐으면 파란 바탕에 체크를 그린다. */
export function CheckIcon({ checked }: { checked: boolean }) {
  return (
    <svg className="check-icon" data-checked={checked || undefined} width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" strokeWidth="2" />
      {checked && <path d="m7.5 12.3 3.1 3.1 5.9-6.3" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
}
