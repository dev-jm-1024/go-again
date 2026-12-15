const MINUTE = 60_000

/** 다음 분(0초)이 될 때까지 남은 ms. 서울은 UTC와 정시 단위로만 차이 나므로 분 경계가 같다. */
export const msToNextMinute = (ms: number): number => MINUTE - (ms % MINUTE)

/**
 * 매 분 0초에 callback을 부른다. 취소 함수를 돌려준다.
 * 화면에 나타난 시점부터 60초씩 세면 분이 바뀐 뒤 최대 59초 늦고, 부품마다 바뀌는 때가 달라진다.
 * 매번 남은 시간을 다시 재므로 타이머가 조금 일찍·늦게 울려도 어긋남이 쌓이지 않는다.
 */
export function everyMinute(callback: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>
  const schedule = () => {
    timer = setTimeout(() => {
      callback()
      schedule()
    }, msToNextMinute(Date.now()))
  }
  schedule()
  return () => clearTimeout(timer)
}
