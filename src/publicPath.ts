/**
 * public/ 폴더 파일의 주소. 배포 주소가 하위 경로(예: /go-again/)여도 맞게 나오도록 base를 붙인다.
 * 예: publicPath('tossface/u2615.svg') → '/go-again/tossface/u2615.svg'
 */
export function publicPath(path: string): string {
  return import.meta.env.BASE_URL + path.replace(/^\//, '')
}
