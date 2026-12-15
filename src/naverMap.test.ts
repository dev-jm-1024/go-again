import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { buildRouteLink, detectMobilePlatform, IOS_FALLBACK_DELAY, toNaverMapHref, watchIosFallback } from './naverMap'
import type { Place } from './types'

const place: Place = {
  id: 'p',
  name: '가게 & 카페#1',
  hoursSummary: '',
  audience: 'solo',
  kind: '식당',
  category: '한식',
  where: '모란역 1번 출구 도보 1분',
  address: '',
  hours: '',
  naverMapUrl: 'https://map.naver.com/p/entry/place/1234567890',
  location: { lat: 37.4321, lng: 127.129 },
}

describe('toNaverMapHref', () => {
  test.each([
    'https://map.naver.com/p/entry/place/1234567890',
    'https://m.map.naver.com/place/1',
    'https://naver.me/abcdEFGH',
  ])('받는 주소: %s', (url) => {
    expect(toNaverMapHref(url)).toBe(url)
  })
  test.each([
    undefined,
    '',
    'http://map.naver.com/p/entry/place/1',
    'https://map.naver.com.evil.example/p',
    'https://evil.example/?u=https://map.naver.com',
    'javascript:alert(1)',
    '//map.naver.com/p',
    'not a url',
  ])('막는 주소: %s', (url) => {
    expect(toNaverMapHref(url)).toBeNull()
  })
})

describe('detectMobilePlatform', () => {
  test.each([
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5, 'android'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5, 'ios'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, 'ios'], // iPadOS
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, null], // Mac
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0, null],
  ] as const)('%s (터치 %i) → %s', (ua, touch, expected) => {
    expect(detectMobilePlatform(ua, touch)).toBe(expected)
  })
})

describe('buildRouteLink', () => {
  test('PC면 만들지 않는다', () => {
    expect(buildRouteLink(place, null, 'https://example.com/')).toBeNull()
  })
  test.each([
    { lat: 0, lng: 0 },
    { lat: Number.NaN, lng: 127 },
    { lat: 37.4, lng: 140 },
  ])('좌표가 범위 밖이면 만들지 않는다: %o', (location) => {
    expect(buildRouteLink({ ...place, location }, 'ios', 'x')).toBeNull()
  })
  test('좌표가 없으면 만들지 않는다', () => {
    expect(buildRouteLink({ ...place, location: undefined }, 'ios', 'x')).toBeNull()
  })

  test('iOS: nmap 도보 길찾기, 이름은 %20으로 인코딩, 없으면 가게 페이지로', () => {
    const link = buildRouteLink(place, 'ios', 'https://example.com/go-again/')!
    const url = new URL(link.href)
    expect(url.protocol).toBe('nmap:')
    expect(link.href.startsWith('nmap://route/walk?')).toBe(true)
    expect(url.searchParams.get('dname')).toBe('가게 & 카페#1')
    expect(url.searchParams.get('dlat')).toBe('37.4321')
    expect(url.searchParams.get('appname')).toBe('https://example.com/go-again/')
    expect(link.href).not.toContain('+')
    expect(link.fallback).toBe(place.naverMapUrl)
  })
  test('iOS: 가게 페이지가 없으면 앱 스토어로', () => {
    expect(buildRouteLink({ ...place, naverMapUrl: undefined }, 'ios', 'x')!.fallback).toMatch(/^https:\/\/apps\.apple\.com\//)
  })

  test('Android: intent 링크, 이름이 intent 구조를 깨지 않는다', () => {
    const { href, fallback } = buildRouteLink(place, 'android', 'x')!
    expect(href).toMatch(/^intent:\/\/route\/walk\?[^#]*#Intent;scheme=nmap;action=android\.intent\.action\.VIEW;category=android\.intent\.category\.BROWSABLE;package=com\.nhn\.android\.nmap;S\.browser_fallback_url=[^;]+;end$/)
    const query = href.slice(href.indexOf('?') + 1, href.indexOf('#'))
    expect(new URLSearchParams(query).get('dname')).toBe('가게 & 카페#1')
    expect(decodeURIComponent(/S\.browser_fallback_url=([^;]+)/.exec(href)![1])).toBe(fallback)
    expect(fallback).toBe(place.naverMapUrl)
  })
  test('Android: 가게 페이지가 없으면 Play 스토어로', () => {
    expect(buildRouteLink({ ...place, naverMapUrl: undefined }, 'android', 'x')!.fallback).toMatch(/^https:\/\/play\.google\.com\//)
  })
})

describe('toNaverMapHref: 주소 꾸밈', () => {
  test.each(['https://a:b@map.naver.com/p/entry/place/1', 'https://user@map.naver.com/p', 'https://map.naver.com:444/p'])('막는 주소: %s', (url) => {
    expect(toNaverMapHref(url)).toBeNull()
  })
})

describe('watchIosFallback', () => {
  /** window·document를 흉내 낸다(이 테스트는 브라우저 없이 돈다) */
  function fakePage() {
    const listeners = new Map<string, Set<() => void>>()
    const target = {
      addEventListener: (t: string, f: () => void) => listeners.set(t, (listeners.get(t) ?? new Set()).add(f)),
      removeEventListener: (t: string, f: () => void) => listeners.get(t)?.delete(f),
    }
    const page = { visibility: 'visible' as DocumentVisibilityState, href: 'https://site/', listeners }
    vi.stubGlobal('document', { ...target, get visibilityState() { return page.visibility } })
    vi.stubGlobal('window', {
      ...target,
      setTimeout: (f: () => void, ms: number) => setTimeout(f, ms),
      clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
      location: { set href(v: string) { page.href = v }, get href() { return page.href } },
    })
    const fire = (t: string) => listeners.get(t)?.forEach((f) => f())
    return { page, fire, count: () => [...listeners.values()].reduce((n, s) => n + s.size, 0) }
  }

  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  test('앱이 안 열리면(페이지가 계속 보이면) 기다린 뒤 대체 주소로 간다', () => {
    const { page, count } = fakePage()
    watchIosFallback('https://map.naver.com/p/entry/place/1')
    vi.advanceTimersByTime(IOS_FALLBACK_DELAY - 1)
    expect(page.href).toBe('https://site/')
    vi.advanceTimersByTime(1)
    expect(page.href).toBe('https://map.naver.com/p/entry/place/1')
    expect(count()).toBe(0)
  })

  test('앱이 열려 페이지가 가려지면 가지 않는다', () => {
    const { page, fire, count } = fakePage()
    watchIosFallback('https://map.naver.com/p/entry/place/1')
    page.visibility = 'hidden'
    fire('visibilitychange')
    page.visibility = 'visible' // 앱에서 돌아옴
    vi.advanceTimersByTime(IOS_FALLBACK_DELAY * 2)
    expect(page.href).toBe('https://site/')
    expect(count()).toBe(0)
  })

  test('두 번 누르면 앞의 기다림은 취소되고 한 번만 간다', () => {
    const { page, count } = fakePage()
    const hrefs: string[] = []
    watchIosFallback('https://first.example/')
    vi.advanceTimersByTime(1000)
    watchIosFallback('https://second.example/')
    expect(count()).toBe(2) // 리스너 두 개(visibilitychange, pagehide)만 남는다
    for (let i = 0; i < 6; i++) {
      vi.advanceTimersByTime(500)
      if (!hrefs.includes(page.href)) hrefs.push(page.href)
    }
    expect(hrefs).toEqual(['https://site/', 'https://second.example/'])
  })
})
