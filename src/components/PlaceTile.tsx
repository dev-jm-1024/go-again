import { publicPath } from '../publicPath'
import type { Kind, Place } from '../types'

/** 종류를 보여 주는 Twemoji. 출처는 footer와 public/emoji/LICENSE.txt */
const KIND_ICON: Record<Kind, string> = {
  식당: publicPath('emoji/cooked-rice.svg'),
  카페: publicPath('emoji/hot-beverage.svg'),
}

/** 종류별 색 타일. 식당·카페 이모지를 보여 준다(목록 m, 상세 l). */
export function PlaceTile({ place, size }: { place: Place; size: 'm' | 'l' }) {
  return (
    <span className={`tile tile-${size}`} data-kind={place.kind} aria-hidden="true">
      <img className="tile-icon" src={KIND_ICON[place.kind]} alt="" width="40" height="40" />
    </span>
  )
}
