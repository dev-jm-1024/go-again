import { useEffect, useRef, useState, type ReactNode } from 'react'
import { placeShareContent, placeUrl, share, type ShareResult } from '../share'
import type { Place } from '../types'

const MESSAGE: Partial<Record<ShareResult, string>> = {
  copied: '링크를 복사했어요',
  failed: '링크를 복사하지 못했어요',
}

interface Props {
  place: Place
  className: string
  children: ReactNode
}

/**
 * 가게 공유 버튼. 휴대폰은 공유 창(카카오톡 등)을 띄우고, 공유 창이 없거나 막혀 있으면 링크를 복사한다(share.ts).
 * 복사했으면 버튼 위에 잠깐 알린다. 알림 칸은 늘 두어서 화면 낭독기가 바뀐 글을 읽게 한다.
 */
export function ShareButton({ place, className, children }: Props) {
  const [result, setResult] = useState<ShareResult | null>(null)
  const timer = useRef<number | undefined>(undefined)
  // 공유 창이 떠 있는 동안(또는 복사 중) 다시 누른 것은 무시한다
  const busy = useRef(false)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const onClick = async () => {
    if (busy.current) return
    busy.current = true
    const r = await share(placeShareContent(place, placeUrl(place))).finally(() => (busy.current = false))
    window.clearTimeout(timer.current)
    setResult(r)
    timer.current = window.setTimeout(() => setResult(null), 2500)
  }
  const message = result ? MESSAGE[result] : undefined

  return (
    <span className="share">
      {/* 이름은 보이는 글자로 끝나게 한다(음성으로 "공유"라고 말해도 누를 수 있게). 가게 이름은 화면 낭독기만 읽는다. */}
      <button type="button" className={className} onClick={onClick}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="visually-hidden">{place.name} </span>
        {children}
      </button>
      <span className="share-status" role="status" data-result={message ? result : undefined}>
        {message ?? ''}
      </span>
    </span>
  )
}
