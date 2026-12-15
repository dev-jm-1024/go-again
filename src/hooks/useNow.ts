import { useEffect, useState } from 'react'
import { everyMinute } from '../everyMinute'

/** 매 분 0초에, 그리고 탭으로 돌아올 때 현재 시각을 새로 받는다. 이 훅을 쓰는 부품은 모두 같은 때에 바뀐다. */
export function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const stop = everyMinute(tick)
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
  return now
}
