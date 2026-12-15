import { INFO_DATE } from '../data/places'
import { holidayNames } from '../holidays'
import { useNow } from '../hooks/useNow'
import { toSeoulTime } from '../openStatus'
import { placeStatus } from '../placeStatus'
import type { Place } from '../types'

/** 상세 카드와 시트가 함께 쓰는 메모와 가게 정보 */
export function PlaceInfo({ place }: { place: Place }) {
  const now = toSeoulTime(useNow())
  const status = placeStatus(place, now)
  const holiday = holidayNames(now.date)?.[0]
  return (
    <>
      {status && (
        <p className="status" data-state={status.state}>
          <strong>{status.label}</strong>
          {status.detail && <span> · {status.detail}</span>}
        </p>
      )}
      {place.memo && <p className="detail-memo">{place.memo}</p>}
      <dl className="facts">
        <div>
          <dt>위치</dt>
          <dd>{place.where}</dd>
        </div>
        <div>
          <dt>주소</dt>
          <dd>{place.address}</dd>
        </div>
        <div>
          <dt>영업</dt>
          <dd>
            {place.hours.split(' / ').map((line) => (
              <span key={line} className="facts-line">
                {line}
              </span>
            ))}
          </dd>
        </div>
        {place.phone && (
          <div>
            <dt>전화</dt>
            <dd>
              <a href={`tel:${place.phone.replaceAll('-', '')}`}>{place.phone}</a>
            </dd>
          </div>
        )}
        {place.price && (
          <div>
            <dt>가격</dt>
            <dd>{place.price}</dd>
          </div>
        )}
        {place.seat && (
          <div>
            <dt>자리</dt>
            <dd>{place.seat}</dd>
          </div>
        )}
      </dl>
      <p className="facts-note">
        {INFO_DATE} 네이버 지도 기준이에요.{' '}
        {holiday ? `오늘은 공휴일(${holiday})이라 영업시간이 다를 수 있어요.` : '공휴일에는 영업시간이 다를 수 있어요.'} 가기 전에 한
        번 더 확인해 주세요.
      </p>
    </>
  )
}
