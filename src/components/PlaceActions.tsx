import { buildRouteLink, detectMobilePlatform, toNaverMapHref, watchIosFallback } from '../naverMap'
import type { Place } from '../types'
import { ShareButton } from './ShareButton'

const platform = detectMobilePlatform()

/** 가게 상세의 버튼 줄: 휴대폰 전용 "길찾기"(앱 도보 길찾기), "네이버 지도에서 보기"(장소 페이지), "공유" */
export function PlaceActions({ place }: { place: Place }) {
  const placeHref = toNaverMapHref(place.naverMapUrl)
  const route = buildRouteLink(place, platform, window.location.origin)

  return (
    <div className="map-actions">
      {route && (
        <a
          className="route-button"
          href={route.href}
          aria-label={`${place.name}까지 네이버 지도 앱으로 길찾기`}
          onClick={platform === 'ios' ? () => watchIosFallback(route.fallback) : undefined}
        >
          길찾기
        </a>
      )}
      {placeHref && (
        <a
          className="map-button"
          href={placeHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${place.name} 네이버 지도에서 보기 (새 창)`}
        >
          <span className="map-label-long">네이버 지도에서 보기</span>
          <span className="map-label-short">네이버 지도</span>
        </a>
      )}
      <ShareButton place={place} className="share-button">
        공유
      </ShareButton>
    </div>
  )
}
