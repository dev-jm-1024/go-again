import { useOutletContext } from 'react-router'
import type { KindFilterValue } from './components/KindFilter'
import type { Audience } from './types'

/** 목록 페이지의 탭·종류. 추천 페이지에 다녀와도 그대로 남게 RootLayout이 가진다. */
export interface ListState {
  tab: Audience
  setTab: (tab: Audience) => void
  kind: KindFilterValue
  setKind: (kind: KindFilterValue) => void
}

export function useListState() {
  return useOutletContext<ListState>()
}
