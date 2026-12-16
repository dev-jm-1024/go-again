import { describe, expect, test, vi } from 'vitest'
import { copyText, linkedPlace, placeShareContent, placeUrl, share, type ShareContent } from './share'
import type { Place } from './types'

const place: Place = {
  id: 'hetssal',
  name: '햇쌀',
  hoursSummary: '',
  audience: 'solo',
  kind: '식당',
  category: '쌀국수',
  where: '모란역 2번 출구 도보 7분',
  address: '',
  hours: '',
}

describe('placeUrl', () => {
  test.each([
    ['/go-again/', 'https://dev-jm-1024.github.io/go-again/', 'https://dev-jm-1024.github.io/go-again/?place=hetssal'],
    ['/go-again/', 'https://dev-jm-1024.github.io/go-again/recommend?tab=solo#x', 'https://dev-jm-1024.github.io/go-again/?place=hetssal'],
    ['/', 'http://localhost:5173/', 'http://localhost:5173/?place=hetssal'],
    // 상대 경로로 빌드한 미리보기
    ['./', 'https://example.com/a/b/index.html', 'https://example.com/a/b/?place=hetssal'],
  ])('base %s, 지금 %s', (base, here, expected) => {
    expect(placeUrl(place, base, here)).toBe(expected)
  })

  test('id는 주소에 맞게 인코딩한다', () => {
    expect(placeUrl({ ...place, id: 'a b&c' }, '/', 'http://x/')).toBe('http://x/?place=a+b%26c')
  })
})

test('보내는 글 본문에 가게 이름·종류·위치가 들어간다(제목은 메신저가 버리는 경우가 많다)', () => {
  const c = placeShareContent(place, 'https://x/?place=hetssal')
  expect(c).toEqual({ title: '햇쌀 · 모란 맛집', text: '햇쌀 · 쌀국수 · 모란역 2번 출구 도보 7분', url: 'https://x/?place=hetssal' })
  expect(copyText(c)).toBe('햇쌀 · 쌀국수 · 모란역 2번 출구 도보 7분\nhttps://x/?place=hetssal')
})

describe('share', () => {
  const content: ShareContent = { title: 't', text: 'x', url: 'https://x/' }
  const domError = (name: string) => Object.assign(new Error(name), { name })
  const nav = (over: Partial<{ share: unknown; canShare: unknown; writeText: unknown }> = {}) => {
    const writeText = (over.writeText as never) ?? vi.fn().mockResolvedValue(undefined)
    return { clipboard: { writeText } as unknown as Clipboard, share: over.share as never, canShare: over.canShare as never }
  }

  test('공유 창이 있으면 공유 창을 쓴다', async () => {
    const n = nav({ share: vi.fn().mockResolvedValue(undefined) })
    expect(await share(content, n)).toBe('shared')
    expect(n.share).toHaveBeenCalledWith(content)
    expect(n.clipboard.writeText).not.toHaveBeenCalled()
  })

  test('공유 창을 닫으면 복사하지 않는다', async () => {
    const n = nav({ share: vi.fn().mockRejectedValue(domError('AbortError')) })
    expect(await share(content, n)).toBe('cancelled')
    expect(n.clipboard.writeText).not.toHaveBeenCalled()
  })

  test('공유 창이 막혀 있으면(NotAllowedError) 복사한다', async () => {
    const n = nav({ share: vi.fn().mockRejectedValue(domError('NotAllowedError')) })
    expect(await share(content, n)).toBe('copied')
    expect(n.clipboard.writeText).toHaveBeenCalledWith('x\nhttps://x/')
  })

  test('공유 창이 이미 떠 있으면(InvalidStateError) 복사하지 않는다', async () => {
    const n = nav({ share: vi.fn().mockRejectedValue(domError('InvalidStateError')) })
    expect(await share(content, n)).toBe('cancelled')
    expect(n.clipboard.writeText).not.toHaveBeenCalled()
  })

  test('공유 창이 없으면 복사한다', async () => {
    const n = nav()
    expect(await share(content, n)).toBe('copied')
  })

  test('이 내용을 공유할 수 없다고 하면(canShare) 복사한다', async () => {
    const n = nav({ share: vi.fn(), canShare: () => false })
    expect(await share(content, n)).toBe('copied')
    expect(n.share).not.toHaveBeenCalled()
  })

  test('복사도 안 되면 failed', async () => {
    const n = nav({ writeText: vi.fn().mockRejectedValue(domError('NotAllowedError')) })
    expect(await share(content, n)).toBe('failed')
  })
})

describe('linkedPlace', () => {
  test('공유 링크의 가게를 찾는다', () => {
    expect(linkedPlace(new URLSearchParams('place=hetssal'))?.name).toBe('햇쌀')
  })
  test.each(['', 'place=', 'place=no-such-place', 'other=hetssal'])('없거나 모르는 가게면 undefined: "%s"', (q) => {
    expect(linkedPlace(new URLSearchParams(q))).toBeUndefined()
  })
})
