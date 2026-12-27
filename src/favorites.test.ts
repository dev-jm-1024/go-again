import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { FAVORITES_KEY, parseFavorites } from './favorites'

describe('parseFavorites', () => {
  test.each([
    [null, []],
    ['', []],
    ['깨진 글', []],
    ['{"a":1}', []],
    ['null', []],
    ['["hetssal","sojil"]', ['hetssal', 'sojil']],
    ['["hetssal",1,null,"hetssal"]', ['hetssal']],
  ])('%s', (raw, expected) => {
    expect(parseFavorites(raw)).toEqual(expected)
  })
})

describe('저장', () => {
  /** 저장된 값을 가지고 사이트를 새로 연 것처럼 모듈을 다시 불러온다 */
  const open = () => {
    vi.resetModules()
    return import('./favorites')
  }
  const stub = (storage: Partial<Storage>) => vi.stubGlobal('localStorage', storage)
  let saved: Map<string, string>

  beforeEach(() => {
    saved = new Map()
    stub({ getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v) })
  })
  afterEach(() => vi.unstubAllGlobals())

  test('누를 때마다 넣고 빼며, 다시 열어도 남는다', async () => {
    const first = await open()
    first.toggleFavorite('hetssal')
    first.toggleFavorite('sojil')
    first.toggleFavorite('hetssal')
    expect(saved.get(FAVORITES_KEY)).toBe('["sojil"]')
    expect((await open()).getFavorites()).toEqual(['sojil'])
  })

  test('여러 곳을 한 번에 빼고 되돌린다', async () => {
    saved.set(FAVORITES_KEY, '["a","b","c"]')
    const { addFavorites, getFavorites, removeFavorites } = await open()
    removeFavorites(['a', 'c', '없는 곳'])
    expect(getFavorites()).toEqual(['b'])
    addFavorites(['a', 'b', 'c'])
    expect([...getFavorites()].sort()).toEqual(['a', 'b', 'c'])
    expect(parseFavorites(saved.get(FAVORITES_KEY)!)).toHaveLength(3)
  })

  test('다른 탭이 그사이 저장한 것을 덮어쓰지 않는다', async () => {
    const { getFavorites, toggleFavorite } = await open()
    toggleFavorite('a')
    // 다른 탭에서 b를 저장했지만 이 탭은 아직 모른다
    saved.set(FAVORITES_KEY, '["a","b"]')
    toggleFavorite('c')
    expect(parseFavorites(saved.get(FAVORITES_KEY)!)).toEqual(['a', 'b', 'c'])
    expect(getFavorites()).toEqual(['a', 'b', 'c'])
    saved.set(FAVORITES_KEY, '["a","b","c","d"]')
    toggleFavorite('a')
    expect(parseFavorites(saved.get(FAVORITES_KEY)!)).toEqual(['b', 'c', 'd'])
  })

  test('읽기는 되고 쓰기만 막혀 있어도 이어서 여러 곳을 넣을 수 있다', async () => {
    stub({
      getItem: () => null,
      setItem: () => {
        throw new DOMException('가득 참', 'QuotaExceededError')
      },
    })
    const { getFavorites, toggleFavorite } = await open()
    toggleFavorite('a')
    toggleFavorite('b')
    expect(getFavorites()).toEqual(['a', 'b'])
  })

  test('저장이 막혀 있어도 오류 없이 화면에서는 바뀐다', async () => {
    const blocked = () => {
      throw new DOMException('막힘', 'SecurityError')
    }
    stub({ getItem: blocked, setItem: blocked })
    const { getFavorites, toggleFavorite } = await open()
    expect(getFavorites()).toEqual([])
    toggleFavorite('hetssal')
    expect(getFavorites()).toEqual(['hetssal'])
  })
})
