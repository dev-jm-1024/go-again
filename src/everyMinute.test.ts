import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { everyMinute, msToNextMinute } from './everyMinute'

describe('msToNextMinute', () => {
  test.each([
    ['2026-12-15T20:29:30.000+09:00', 30_000],
    ['2026-12-15T20:29:59.999+09:00', 1],
    ['2026-12-15T20:30:00.000+09:00', 60_000],
  ])('%s → %i', (iso, expected) => {
    expect(msToNextMinute(Date.parse(iso))).toBe(expected)
  })
})

describe('everyMinute', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  test('시작 시점과 상관없이 매 분 0초에 부른다', () => {
    vi.setSystemTime(new Date('2026-12-15T20:29:30+09:00'))
    const calls: string[] = []
    const stop = everyMinute(() => calls.push(new Date().toISOString()))
    vi.advanceTimersByTime(29_999)
    expect(calls).toEqual([])
    vi.advanceTimersByTime(1)
    vi.advanceTimersByTime(60_000 * 2)
    expect(calls).toEqual(['2026-12-15T11:30:00.000Z', '2026-12-15T11:31:00.000Z', '2026-12-15T11:32:00.000Z'])
    stop()
  })

  test('다른 때 시작한 두 타이머도 같은 때에 울린다', () => {
    vi.setSystemTime(new Date('2026-12-15T20:29:10+09:00'))
    const a: number[] = []
    const b: number[] = []
    const stopA = everyMinute(() => a.push(Date.now()))
    vi.advanceTimersByTime(25_000)
    const stopB = everyMinute(() => b.push(Date.now()))
    vi.advanceTimersByTime(60_000)
    expect(a).toEqual(b)
    stopA()
    stopB()
  })

  test('취소하면 더 부르지 않는다', () => {
    vi.setSystemTime(new Date('2026-12-15T20:29:30+09:00'))
    const fn = vi.fn()
    const stop = everyMinute(fn)
    stop()
    vi.advanceTimersByTime(5 * 60_000)
    expect(fn).not.toHaveBeenCalled()
  })
})
