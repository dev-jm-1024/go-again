import { toggleFavorite, useFavorites } from '../favorites'
import type { Place } from '../types'
import { StarIcon } from './StarIcon'

/** 상세의 가게 이름 옆 별. 누를 때마다 즐겨찾기에 넣고 뺀다. */
export function FavoriteButton({ place }: { place: Place }) {
  const on = useFavorites().includes(place.id)
  return (
    <button type="button" className="favorite-button" aria-pressed={on} aria-label={`${place.name} 즐겨찾기`} onClick={() => toggleFavorite(place.id)}>
      <StarIcon filled={on} size={26} />
    </button>
  )
}
