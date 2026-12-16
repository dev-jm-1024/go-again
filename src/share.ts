import { places } from './data/places'
import type { Place } from './types'

/** 공유할 내용. Web Share의 ShareData와 같은 모양이다. */
export interface ShareContent {
  title: string
  text: string
  url: string
}

/** shared: 공유 창으로 보냄, copied: 링크를 복사함, cancelled: 공유 창을 닫음, failed: 둘 다 안 됨 */
export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed'

/** 주소에서 가게를 고르는 이름. 예: …/go-again/?place=hetssal */
export const PLACE_PARAM = 'place'

/** 공유 링크(?place=id)가 가리키는 가게. 없거나 모르는 id면 undefined. */
export const linkedPlace = (params: URLSearchParams): Place | undefined => {
  const id = params.get(PLACE_PARAM)
  return id ? places.find((p) => p.id === id) : undefined
}

/**
 * 가게를 바로 여는 링크. 사이트 첫 화면 주소에 ?place=id를 붙인다.
 * base는 사이트의 기준 경로(import.meta.env.BASE_URL), here는 지금 주소. 둘을 합쳐 어느 페이지에서 불러도 첫 화면 주소가 된다.
 */
export function placeUrl(place: Place, base: string = import.meta.env.BASE_URL, here: string = location.href): string {
  const url = new URL(base, here)
  url.search = new URLSearchParams({ [PLACE_PARAM]: place.id }).toString()
  url.hash = ''
  return url.href
}

/**
 * 보내는 글. 미리보기 카드는 모든 가게가 "모란 맛집"으로 같으므로, 가게 이름과 위치는 본문(text)에 넣는다.
 * 제목(title)은 Android의 공유 창이 메신저가 보통 버리는 제목 칸으로 넘기고 iOS 메시지도 본문에 쓰지 않아서, 가게 이름을 제목에만 두면 빠진다.
 */
export const placeShareContent = (place: Place, url: string): ShareContent => ({
  title: `${place.name} · 모란 맛집`,
  text: `${place.name} · ${place.category} · ${place.where}`,
  url,
})

/** 복사할 때 붙여 넣을 글. 메신저에 붙이면 링크 미리보기도 함께 뜬다. */
export const copyText = ({ text, url }: ShareContent) => `${text}\n${url}`

type ShareNavigator = Pick<Navigator, 'clipboard'> & Partial<Pick<Navigator, 'share' | 'canShare'>>

/**
 * 휴대폰 등 공유 창이 있으면 공유 창을 띄우고, 없거나 막혀 있으면(PC 브라우저, 미리보기 틀 등) 링크를 복사한다.
 * 사용자가 공유 창을 닫으면(AbortError) 복사하지 않는다. 클릭 처리 안에서 불러야 한다(브라우저가 요구한다).
 */
export async function share(content: ShareContent, nav: ShareNavigator = navigator): Promise<ShareResult> {
  if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare(content))) {
    try {
      await nav.share(content)
      return 'shared'
    } catch (e) {
      // 닫았거나(AbortError) 공유 창이 이미 떠 있으면(InvalidStateError, 빠르게 두 번 누름) 아무것도 하지 않는다
      if (e instanceof Error && (e.name === 'AbortError' || e.name === 'InvalidStateError')) return 'cancelled'
      // 막혔으면(NotAllowedError 등) 복사로 넘어간다
    }
  }
  try {
    await nav.clipboard.writeText(copyText(content))
    return 'copied'
  } catch {
    return 'failed'
  }
}
