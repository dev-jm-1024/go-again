import type { RefObject } from 'react'

interface Props {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  onChange: (value: string) => void
  /** 검색을 닫고 목록으로 돌아간다 */
  onClose: () => void
}

/** 검색 중의 위쪽 막대: 뒤로 가기 + 검색창. 치는 대로 바로 찾으므로 "찾기" 버튼은 없다. */
export function SearchBar({ inputRef, value, onChange, onClose }: Props) {
  const clear = () => {
    onChange('')
    inputRef.current?.focus()
  }

  return (
    <>
      <button type="button" className="back-button" aria-label="검색 닫기" onClick={onClose}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <form
        role="search"
        className="search-form"
        onSubmit={(e) => {
          e.preventDefault()
          // 결과는 이미 나와 있다. 휴대폰 자판만 내려 결과가 가려지지 않게 한다.
          inputRef.current?.blur()
        }}
      >
        <input
          ref={inputRef}
          type="search"
          className="search-input"
          aria-label="가게 이름 검색"
          placeholder="가게 이름"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            // 한글을 조합하는 중의 Esc는 조합을 취소하는 키다. Safari는 조합을 먼저 끝내고 keydown을 보낼 수 있어 229(조합 중인 키)도 본다.
            if (e.key !== 'Escape' || e.nativeEvent.isComposing || e.keyCode === 229) return
            e.preventDefault()
            if (value) clear()
            else onClose()
          }}
        />
        {value && (
          <button type="button" className="search-clear" aria-label="검색어 지우기" onClick={clear}>
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="10" cy="10" r="9" fill="currentColor" />
              <path d="m7 7 6 6M13 7l-6 6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </form>
    </>
  )
}
