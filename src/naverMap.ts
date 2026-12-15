import type { Place } from './types'

/** 네이버 지도 장소 링크로 받는 주소 */
const NAVER_MAP_HOSTS = new Set(['naver.me', 'map.naver.com', 'm.map.naver.com'])

const APP_STORE_URL = 'https://apps.apple.com/kr/app/id311867728'
const ANDROID_PACKAGE = 'com.nhn.android.nmap'

/** https이고 네이버 지도 주소일 때만 링크를 돌려준다. 아니면 버튼을 만들지 않는다. */
export function toNaverMapHref(url: string | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' || !NAVER_MAP_HOSTS.has(parsed.hostname)) return null
    // 사용자명·비밀번호·포트가 붙은 주소는 받지 않는다(예: https://a:b@map.naver.com:444/…)
    if (parsed.username || parsed.password || parsed.port) return null
    return parsed.href
  } catch {
    return null
  }
}

export type MobilePlatform = 'ios' | 'android'

/** 네이버 지도 앱을 열 수 있는 휴대폰인지. PC에서는 null. */
export function detectMobilePlatform(
  userAgent: string = navigator.userAgent,
  maxTouchPoints: number = navigator.maxTouchPoints,
): MobilePlatform | null {
  if (/Android/i.test(userAgent)) return 'android'
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios'
  // iPadOS는 데스크톱 Safari처럼 Macintosh로 알린다
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios'
  return null
}

/** 네이버 지도 URL Scheme이 받는 좌표 범위(공식 문서) */
const isValidLocation = (loc: Place['location']): loc is { lat: number; lng: number } =>
  !!loc &&
  Number.isFinite(loc.lat) &&
  Number.isFinite(loc.lng) &&
  loc.lat >= 31.43 &&
  loc.lat <= 44.35 &&
  loc.lng >= 122.37 &&
  loc.lng <= 132.0

export interface RouteLink {
  /** a 태그의 href */
  href: string
  /** iOS: 앱이 없어 열리지 않았을 때 보낼 주소 */
  fallback: string
}

/**
 * 현재 위치 → 가게 도보 길찾기를 네이버 지도 앱으로 여는 링크.
 * 좌표가 없거나 범위를 벗어나면, 또는 PC면 null.
 * appname: 모바일 웹은 웹 페이지 주소를 넣는다(공식 문서).
 */
export function buildRouteLink(place: Place, platform: MobilePlatform | null, appname: string): RouteLink | null {
  if (!platform || !isValidLocation(place.location)) return null
  // URLSearchParams는 공백을 +로 바꾸므로, 앱에 이름이 그대로 보이게 %20으로 되돌린다
  const params = new URLSearchParams({
    dlat: String(place.location.lat),
    dlng: String(place.location.lng),
    dname: place.name,
    appname,
  })
    .toString()
    .replaceAll('+', '%20')
  const placePage = toNaverMapHref(place.naverMapUrl)

  if (platform === 'android') {
    // 앱이 없으면 크롬이 fallback 주소를 연다. 없으면 Play 스토어로 간다.
    const fallback = placePage ?? `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`
    const href =
      `intent://route/walk?${params}#Intent;scheme=nmap;action=android.intent.action.VIEW;` +
      `category=android.intent.category.BROWSABLE;package=${ANDROID_PACKAGE};` +
      `S.browser_fallback_url=${encodeURIComponent(fallback)};end`
    return { href, fallback }
  }

  return { href: `nmap://route/walk?${params}`, fallback: placePage ?? APP_STORE_URL }
}

/** 앱이 열렸는지 기다리는 시간(ms). Safari의 "네이버 지도에서 열까요?" 확인 창을 누를 시간을 준다. */
export const IOS_FALLBACK_DELAY = 2500

let stopWatching: (() => void) | null = null

/**
 * iOS: nmap:// 로 앱을 열고, 잠시 뒤에도 이 페이지가 보이면(앱이 안 열렸으면) fallback으로 보낸다.
 * 앱이 열려 페이지가 가려지면 취소한다. 다시 누르면 앞의 기다림은 취소하고 새로 기다린다(타이머가 겹치지 않게).
 */
export function watchIosFallback(fallback: string) {
  stopWatching?.()
  const timer = window.setTimeout(() => {
    cleanup()
    if (document.visibilityState === 'visible') window.location.href = fallback
  }, IOS_FALLBACK_DELAY)
  const cancel = () => {
    if (document.visibilityState === 'hidden') cleanup()
  }
  const cleanup = () => {
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', cancel)
    window.removeEventListener('pagehide', cancel)
    if (stopWatching === cleanup) stopWatching = null
  }
  document.addEventListener('visibilitychange', cancel)
  window.addEventListener('pagehide', cancel)
  stopWatching = cleanup
}
