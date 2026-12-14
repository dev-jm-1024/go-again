import { publicPath } from '../publicPath'
import type { Kind, Place } from '../types'

/** 종류를 보여 주는 토스페이스 이모지. 출처는 footer와 public/tossface/LICENSE.txt */
const KIND_ICON: Record<Kind, string> = {
  식당: publicPath('tossface/u1F35A.svg'),
  카페: publicPath('tossface/u2615.svg'),
}

/** 종류별 색 타일. 식당·카페 이모지를 보여 준다(목록 m, 상세 l). */
export function PlaceTile({ place, size }: { place: Place; size: 'm' | 'l' }) {
  return (
    <span className={`tile tile-${size}`} data-kind={place.kind} aria-hidden="true">
      <img className="tile-icon" src={KIND_ICON[place.kind]} alt="" width="40" height="40" />
    </span>
  )
}
