import type { Place } from '../types'
import { NaverMapActions } from './NaverMapActions'
import { PlaceInfo } from './PlaceInfo'
import { PlaceTile } from './PlaceTile'

/** 넓은 화면의 오른쪽 상세 카드 */
export function PlaceDetail({ place }: { place: Place }) {
  return (
    <aside className="detail" aria-label="고른 장소">
      <PlaceTile place={place} size="l" />
      <div>
        <p className="detail-kind">
          {place.kind} · {place.category}
        </p>
        <h2 className="detail-name">{place.name}</h2>
      </div>
      <PlaceInfo place={place} />
      <NaverMapActions place={place} />
    </aside>
  )
}
