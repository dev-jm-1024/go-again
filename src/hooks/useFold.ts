import { useEffectEvent, useLayoutEffect, useRef } from 'react'

/** 접히고 펴지는 시간(ms) */
const FOLD_MS = 320
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const ASIDE = { opacity: '0', transform: 'translateX(-32px)' }

/** 지금 보이는 모습. 움직이는 중이면 그 순간의 모습이다. */
function look(el: HTMLElement) {
  const { marginTop, marginBottom, opacity, transform } = getComputedStyle(el)
  return { height: `${el.getBoundingClientRect().height}px`, marginTop, marginBottom, opacity, transform }
}

interface Options {
  /** 목록에서 빠지는 중인지. 옆으로 흐려진 뒤 자리가 접히고, 끝나면 onLeft를 부른다. 도중에 false가 되면 그 자리에서 되돌아온다. */
  leaving: boolean
  /** 처음 그려질 때 자리를 펴며 들어올지 */
  entering: boolean
  onLeft?: () => void
}

/**
 * 목록에서 빠지고 들어오는 움직임. 돌려준 ref를 줄이나 제목에 붙인다.
 * 높이가 저마다 달라(이름이 두 줄일 수 있다) CSS 대신 지금 높이를 재서 움직인다.
 * 움직임 줄이기 설정이면 바로 빠지고 바로 들어온다.
 */
export function useFold<T extends HTMLElement>({ leaving, entering, onLeft }: Options) {
  const ref = useRef<T>(null)
  const running = useRef<Animation | null>(null)
  const left = useEffectEvent(() => onLeft?.())
  const enters = useEffectEvent(() => entering)

  useLayoutEffect(() => {
    const el = ref.current
    const interrupted = running.current
    if (!el || (!leaving && !interrupted && !enters())) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (leaving) left()
      return
    }
    const now = interrupted && look(el)
    interrupted?.cancel()
    const open = look(el)
    const folded = { height: '0px', marginTop: '0px', marginBottom: '0px', ...ASIDE }
    const frames = leaving
      ? [now ?? open, { ...open, ...ASIDE, offset: 0.35 }, folded]
      : now
        ? [now, open]
        : [folded, { ...open, ...ASIDE, offset: 0.5 }, open]
    const animation = el.animate(frames, { duration: FOLD_MS, easing: EASE, fill: leaving ? 'forwards' : 'none' })
    running.current = animation
    el.dataset.folding = ''
    animation.onfinish = () => {
      running.current = null
      delete el.dataset.folding
      if (leaving) left()
    }
  }, [leaving])

  // 화면을 나가 사라졌으면 뒤늦게 onLeft를 부르지 않는다
  useLayoutEffect(
    () => () => {
      running.current?.cancel()
      running.current = null
    },
    [],
  )

  return ref
}
