import { useState } from 'react'
import { Outlet, ScrollRestoration, useSearchParams } from 'react-router'
import type { KindFilterValue } from './components/KindFilter'
import type { ListState } from './listState'
import { publicPath } from './publicPath'
import { linkedPlace } from './share'
import type { Audience } from './types'
import './App.css'

/** 모든 페이지 공통: 페이지 내용, 이모지 출처, 뒤로 갔을 때 스크롤 위치 복원 */
export function RootLayout() {
  const [params] = useSearchParams()
  // 공유 링크(?place=id)로 들어오면 그 가게가 있는 탭에서 시작한다. 카페('both')는 어느 탭에나 있다.
  const [tab, setTab] = useState<Audience>(() => {
    const audience = linkedPlace(params)?.audience
    return audience === 'friends' ? 'friends' : 'solo'
  })
  const [kind, setKind] = useState<KindFilterValue>('전체')

  return (
    <>
      <Outlet context={{ tab, setTab, kind, setKind } satisfies ListState} />
      <footer className="footer">
        <p>가게 정보는 네이버 지도 등록 정보와 소상공인시장진흥공단·성남시 공공데이터를 참고했고 바뀔 수 있어요. 개인이 만든 기록이며 네이버와는 관계없어요.{' '}
          <a href="https://github.com/dev-jm-1024/go-again/issues" target="_blank" rel="noopener noreferrer">
            정보 정정 요청<span className="visually-hidden"> (새 창)</span>
          </a>
        </p>
        <p>
          이모지:{' '}
          <a href="https://github.com/jdecked/twemoji" target="_blank" rel="noopener noreferrer">
            Twemoji<span className="visually-hidden"> (새 창)</span>
          </a>{' '}
          (<a href={publicPath('emoji/LICENSE.txt')}>CC BY 4.0</a>)
          {/* 묶인 라이브러리의 저작권 고지. 빌드할 때 만든다(vite.config.ts) */}
          {' · '}
          <a href={publicPath('licenses.txt')}>오픈소스 라이선스</a>
        </p>
      </footer>
      <ScrollRestoration />
    </>
  )
}
