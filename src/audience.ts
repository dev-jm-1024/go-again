import type { Audience, Place } from './types'

/** 이 탭(혼자/친구)에 보이는 곳인지. 'both'(카페)는 두 탭 모두. */
export const inTab = (p: Place, audience: Audience) => p.audience === audience || p.audience === 'both'
