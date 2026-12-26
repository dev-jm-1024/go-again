import { holidayNames } from '../holidays'
import { useNow } from '../hooks/useNow'
import { hoursSourceText } from '../hoursSource'
import { toNaverMapHref } from '../naverMap'
import { toSeoulTime } from '../openStatus'
import { placeStatus } from '../placeStatus'
import type { Place } from '../types'
import type { VisitInfo } from '../visitTime'

/** 상세 카드와 시트가 함께 쓰는 메모와 가게 정보 */
export function PlaceInfo({ place, visit }: { place: Place; visit?: VisitInfo }) {
  const now = toSeoulTime(useNow())
  const status = placeStatus(place, now)
  const mapHref = toNaverMapHref(place.naverMapUrl)
  const holiday = holidayNames(now.date)?.[0]
  return (
    <>
      <div className="status-lines">
        {/* 시간으로 찾았으면 그 시간에 갈 수 있는지를 먼저 보여 준다. 지금 상태만 보이면 갈 수 있는 곳도 못 가는 곳처럼 읽힌다. */}
        {visit && (
          <p className="status" data-fit={visit.fit}>
            {visit.label} · <strong>{visit.text.replace('\n', ', ')}</strong>
          </p>
        )}
        {status && (
          <p className="status" data-state={visit ? undefined : status.state}>
            {visit ? `지금은 ${status.label.replace('오늘 ', '')}` : <strong>{status.label}</strong>}
            {status.detail && <span> · {status.detail}</span>}
          </p>
        )}
      </div>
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
        {/* 가격은 자주 바뀌어 적지 않는다. 최신 가격을 볼 수 있는 곳으로 안내한다 */}
        {mapHref && (
          <div>
            <dt>가격</dt>
            <dd>
              <a href={mapHref} target="_blank" rel="noopener noreferrer">
                네이버 지도에서 확인<span className="visually-hidden"> (새 창)</span>
              </a>
            </dd>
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
        {hoursSourceText(place)}{' '}
        영업 상태는 이 시간으로 계산해서 실제와 다를 수 있어요.{' '}
        {holiday ? `오늘은 공휴일(${holiday})이니` : '공휴일에는 특히'} 가기 전에 한 번 더 확인해 주세요.
      </p>
    </>
  )
}
