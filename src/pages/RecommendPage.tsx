import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { ChoiceSheet } from '../components/ChoiceSheet'
import { KindPickSheet } from '../components/KindPickSheet'
import { KIND_QUESTION } from '../kinds'
import { PlaceSheet } from '../components/PlaceSheet'
import { PlaceTile } from '../components/PlaceTile'
import { ShareButton } from '../components/ShareButton'
import { useNow } from '../hooks/useNow'
import { toSeoulTime } from '../openStatus'
import { placeStatus } from '../placeStatus'
import { publicPath } from '../publicPath'
import { pickPlace, reactionFor, reasonsFor, remainingQuestions, toFixedTab, type Answer, type Option, type Pick } from '../recommend'
import { KINDS, type Audience, type Kind } from '../types'


/** 목록에서 올 때 navigate state로 넘기는 값 */
export interface RecommendLocationState {
  /** 목록에서 보고 있던 종류. 첫 질문 카드에 테두리로 표시만 한다. */
  listKind?: Kind
}

const toAudience = (v: string | null): Audience => (v === 'friends' ? 'friends' : 'solo')
const toKind = (v: string | null): Kind | null => (KINDS.includes(v as Kind) ? (v as Kind) : null)

/*
 * 말풍선이 차례로 올라오는 시간(ms). 내 답 → 반응 → 다음 질문 → 선택 카드 순서.
 * 요소마다 처음 그려질 때 한 번만 쓰이고, 움직임 줄이기 설정에서는 CSS가 지연을 없앤다.
 */
const STEP = 260
const delay = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` })

/**
 * 추천 채팅. /recommend?tab=solo|friends&kind=식당|카페
 * 목록에서 들어오면 tab만 정해져 있고, 식당·카페는 채팅의 첫 질문으로 묻는다(목록에서 보던 종류는 표시만 한다).
 * 질문과 고르는 방법은 recommend.ts.
 */
export function RecommendPage() {
  const [params, setParams] = useSearchParams()
  const tab = toAudience(params.get('tab'))
  // 목록의 탭에서 들어왔으면 "누구랑"을 묻지 않고 그 탭을 따른다. tab이 없거나 틀린 값이면 묻는다.
  const fixedTab = toFixedTab(params.get('tab'))
  const kind = toKind(params.get('kind'))
  const navigate = useNavigate()
  const location = useLocation()
  const now = toSeoulTime(useNow())

  // 식당·카페를 이 채팅 안에서 골랐는지(그러면 그 질문과 답도 대화에 남긴다)
  const [kindAsked, setKindAsked] = useState(false)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [pick, setPick] = useState<Pick | null>(null)
  // "자세히 보기" 시트. 채팅 위에 띄워서 닫으면 보던 결과가 그대로 있다
  const [detailOpen, setDetailOpen] = useState(false)
  // "다른 곳 보기"마다 카드를 새로 그려 다시 올라오게 한다
  const [round, setRound] = useState(0)
  // 답을 고른 뒤에만 결과로 스크롤·초점을 옮긴다(처음 열 때는 옮기지 않는다)
  const [moved, setMoved] = useState(0)
  const tailRef = useRef<HTMLDivElement>(null)
  // 선택 카드 시트. 닫히는 동안 내용이 바뀌지 않게, 열 때의 질문과 단계를 따로 둔다.
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetFor, setSheetFor] = useState<{ key: string; step?: string } | null>(null)
  // 사용자가 시트를 닫았으면 다시 띄우지 않고 "답 고르기" 버튼을 보여 준다
  const [dismissed, setDismissed] = useState(false)

  const question = kind ? remainingQuestions(kind, answers, fixedTab)[0] : undefined
  const total = kind ? answers.length + remainingQuestions(kind, answers, fixedTab).length : 0
  // 단계 표시. 식당·카페를 이 채팅에서 물으면 그것도 한 단계로 센다(모든 질문을 같은 모양으로 보여 주려고).
  // 종류를 고르기 전에는 질문 수를 모르므로 3개로 본다.
  const offset = !kind || kindAsked ? 1 : 0
  const shownTotal = (kind ? total : 3) + offset
  const stepOf = (index: number) => `${index + 1 + offset}/${shownTotal}`
  const done = !!kind && !question
  // 지금 답을 기다리는 질문. 'kind'는 식당·카페 고르기
  const pendingKey = !kind ? 'kind' : (question?.id ?? null)

  // 마지막 답의 반응이 있으면 그만큼 다음 말풍선이 늦게 올라온다
  const last = answers[answers.length - 1]
  const nextDelay = answers.length === 0 ? (kindAsked ? STEP : 0) : last?.reaction ? STEP * 2 : STEP

  // 새 질문 말풍선이 올라온 뒤 선택 카드 시트를 띄운다
  useEffect(() => {
    if (!pendingKey) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // 식당·카페를 고르기 전에는 전체 단계 수를 몰라(식당 3, 카페 3~4) 단계를 보이지 않는다
    const step = pendingKey === 'kind' ? undefined : `${answers.length + 1 + offset}/${shownTotal}`
    const timer = window.setTimeout(() => {
      setSheetFor({ key: pendingKey, step })
      setSheetOpen(true)
    }, reduce ? 0 : nextDelay + STEP * 2)
    return () => window.clearTimeout(timer)
    // 질문이나 답 수가 바뀔 때 띄운다(nextDelay, 단계 수도 답이 바뀔 때만 바뀐다)
  }, [pendingKey, answers.length, nextDelay, shownTotal, offset])

  useEffect(() => {
    if (!moved || !done) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const focusResult = () => {
      const tail = tailRef.current
      if (!tail) return
      tail.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
      // 결과가 나오면 키보드로 쓰는 사람이 바로 누를 수 있게 결과의 첫 버튼에 초점을 둔다
      tail.querySelector('button')?.focus({ preventScroll: true })
    }
    let closing: HTMLDialogElement | null = null
    const timer = window.setTimeout(() => {
      // 선택 카드 시트(모달)가 아직 닫히는 중이면 뒤 페이지에 초점을 둘 수 없다. 다 닫힌 뒤에 옮긴다.
      // (움직임 줄이기에서는 이 타이머가 바로 울려서 자주 생긴다)
      closing = document.querySelector<HTMLDialogElement>('dialog[open]')
      if (closing) closing.addEventListener('close', focusResult, { once: true })
      else focusResult()
    }, reduce ? 0 : nextDelay + STEP)
    return () => {
      window.clearTimeout(timer)
      closing?.removeEventListener('close', focusResult)
    }
  }, [moved, done, nextDelay])

  // 앱 안에서 왔으면 이전 페이지로, 주소로 바로 들어왔으면 목록으로.
  // 처음 열 때 한 번만 본다. 채팅 중 주소(kind)를 replace로 바꾸면 key가 새로 생기기 때문이다.
  const [fromApp] = useState(() => location.key !== 'default')
  const [listKind] = useState(() => (location.state as RecommendLocationState | null)?.listKind ?? null)
  const goBack = () => (fromApp ? navigate(-1) : navigate('/', { replace: true }))

  const chooseKind = (k: Kind) => {
    setSheetOpen(false)
    setDismissed(false)
    setKindAsked(true)
    setParams(fixedTab ? { tab: fixedTab, kind: k } : { kind: k }, { replace: true })
    setMoved((m) => m + 1)
  }

  const answer = (option: Option) => {
    if (!kind || !question) return
    setSheetOpen(false)
    setDismissed(false)
    const draft: Answer = { question, option, reaction: null }
    const next = [...answers, { ...draft, reaction: reactionFor(kind, [...answers, draft], option, now, fixedTab) }]
    setAnswers(next)
    if (remainingQuestions(kind, next, fixedTab).length === 0) {
      setPick(pickPlace(kind, next, now, fixedTab))
      setRound((r) => r + 1)
    }
    setMoved((m) => m + 1)
  }

  /** 앞서 고른 답을 누르면 그 질문부터 다시 고른다 */
  const rewind = (index: number) => {
    setDismissed(false)
    setAnswers(answers.slice(0, index))
    setPick(null)
    setMoved((m) => m + 1)
  }

  /** 식당·카페 고르기부터 다시 */
  const restart = () => {
    setDismissed(false)
    setAnswers([])
    setPick(null)
    setKindAsked(false)
    setParams(fixedTab ? { tab: fixedTab } : {}, { replace: true })
    setMoved((m) => m + 1)
  }

  const again = () => {
    if (!kind) return
    setPick(pickPlace(kind, answers, now, fixedTab, pick?.seen))
    setRound((r) => r + 1)
  }

  // 질문을 마치고 처음 보여 주는 카드만 말풍선 뒤에 올라온다. "다른 곳 보기"는 바로 바뀐다.
  const firstShow = !!pick && pick.seen.length === 1 && !pick.restarted
  const status = pick ? placeStatus(pick.place, now) : null
  // 카드 아래 안내. 조건이 일부만 맞는 곳이면 그렇다고 알려 준다(체크 색만으로는 알아채기 어렵다).
  const notes = !pick
    ? []
    : [
        pick.restarted
          ? `${pick.fromOpen ? '지금 연 곳은' : '추천할 곳은'} 다 봤어요. 처음부터 다시 보여 드릴게요.`
          : !pick.fromOpen
            ? '지금 주문할 수 있는 곳이 없어서, 문 닫은 곳도 보여 드려요.'
            : null,
        !pick.only && pick.seen.length >= pick.total ? `${pick.total}곳을 다 봤어요.` : null,
        pick.full
          ? null
          : pick.fullCount > 0
            ? `조건이 다 맞는 곳은 ${pick.fullCount}곳이에요. 여기는 일부만 맞아요.`
            : '조건이 다 맞는 곳이 없어서, 가장 비슷한 곳을 골랐어요.',
      ].filter((s) => s !== null)
  const note = notes.length > 0 ? notes.join(' ') : null

  // 시트에 보일 질문. 닫히는 동안에도 열 때의 질문을 그대로 보여 준다.
  const sheetQuestion = kind && sheetFor && sheetFor.key !== 'kind' ? [...answers.map((a) => a.question), question].find((q) => q?.id === sheetFor.key) : undefined
  const sheetOptions: Option[] = sheetQuestion ? sheetQuestion.options(answers, tab) : []

  const log: ReactNode[] = []
  if (!kind || kindAsked) {
    log.push(
      <p key="s-kind" className="chat-step chat-in" aria-hidden="true">
        {/* 고르기 전에는 빈칸(줄 높이는 유지해 고른 뒤 말풍선이 밀리지 않게) */}
        {kind ? `1/${shownTotal}` : String.fromCharCode(160)}
      </p>,
      <p key="q-kind" className="bubble bubble-bot chat-in">
        {KIND_QUESTION}
      </p>,
    )
  }
  if (kind && kindAsked) {
    log.push(
      <button key="a-kind" type="button" className="bubble bubble-me chat-in" aria-label={`${kind}, 다시 고르기`} onClick={restart}>
        {kind}
      </button>,
    )
  }
  answers.forEach((a, i) => {
    const prev = i === 0 ? (kindAsked ? STEP : 0) : answers[i - 1].reaction ? STEP * 2 : STEP
    log.push(
      <p key={`s-${a.question.id}`} className="chat-step chat-in" style={delay(prev)} aria-hidden="true">
        {stepOf(i)}
      </p>,
      <p
        key={`q-${a.question.id}`}
        className="bubble bubble-bot chat-in"
        style={delay(prev)}
      >
        {a.question.text}
      </p>,
      <button
        key={`a-${a.question.id}`}
        type="button"
        className="bubble bubble-me chat-in"
        aria-label={`${a.option.label}, 다시 고르기`}
        onClick={() => rewind(i)}
      >
        {a.option.label}
      </button>,
    )
    if (a.reaction) {
      log.push(
        <p key={`r-${a.question.id}`} className="bubble bubble-bot chat-in" style={delay(STEP)}>
          {a.reaction}
        </p>,
      )
    }
  })
  if (question) {
    log.push(
      <p key={`s-${question.id}`} className="chat-step chat-in" style={delay(nextDelay)} aria-hidden="true">
        {stepOf(answers.length)}
      </p>,
      <p
        key={`q-${question.id}`}
        className="bubble bubble-bot chat-in"
        style={delay(nextDelay)}
      >
        {question.text}
      </p>,
    )
  }
  if (done) {
    log.push(
      <p key="result" className="bubble bubble-bot chat-turn chat-in" style={delay(nextDelay)}>
        {pick ? '여기 어때요?' : '추천할 곳이 아직 없어요.'}
      </p>,
    )
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <button type="button" className="back-button" aria-label="뒤로 가기" onClick={goBack}>
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h1 className="brand">추천</h1>
        </div>
      </header>

      <main className="main chat">
        {/* 추천해 주는 상대. 대화 맨 위 가운데에 한 번만 보여 준다(말풍선에는 사진을 달지 않는다) */}
        <div className="chat-profile">
          <img src={publicPath('ai-profile.png')} alt="" width="88" height="88" />
          <p className="chat-profile-name">Selia</p>
          <p className="chat-profile-desc">몇 가지만 물어보고 갈 곳을 골라 드릴게요</p>
        </div>

        {/* 말풍선을 한 배열로 그린다. 질문 말풍선이 답을 받은 뒤에도 같은 요소로 남아 다시 올라오지 않게 하려는 것이다. */}
        <div className="chat-log" role="log">
          {log}
        </div>

        <div ref={tailRef} className="chat-tail">
          {pendingKey && dismissed && (
            <button
              type="button"
              className="chat-open"
              onClick={() => {
                setDismissed(false)
                setSheetFor({ key: pendingKey, step: pendingKey === 'kind' ? undefined : stepOf(answers.length) })
                setSheetOpen(true)
              }}
            >
              답 고르기
            </button>
          )}

          {done && pick && (
            <div className="chat-result">
              <div key={round} className="rec-card chat-in" style={delay(firstShow ? nextDelay + STEP / 2 : 0)}>
                <PlaceTile place={pick.place} size="l" />
                <div className="rec-card-text">
                  <p className="rec-name">{pick.place.listName ?? pick.place.name}</p>
                  <p className="rec-sub">
                    {pick.place.category} · {pick.place.where}
                  </p>
                  {status && (
                    <p className="status" data-state={status.state}>
                      <strong>{status.label}</strong>
                      {status.detail && <span> · {status.detail}</span>}
                    </p>
                  )}
                  <ul className="rec-reasons">
                    {reasonsFor(pick.place, answers, fixedTab).map((r) => (
                      <li key={r.text} data-ok={r.ok || undefined}>
                        <span className="visually-hidden">{r.ok ? '맞아요: ' : '참고: '}</span>
                        {r.text}
                      </li>
                    ))}
                  </ul>
                  {pick.place.memo && <p className="rec-memo">{pick.place.memo}</p>}
                </div>
              </div>
              {note && <p className="rec-note">{note}</p>}
              <div className="rec-actions chat-in" style={delay(firstShow ? nextDelay + STEP : 0)} data-single={pick.only || undefined}>
                {!pick.only && (
                  <button type="button" className="rec-again" onClick={again}>
                    {/* 후보를 다 봤으면 다음은 처음으로 돌아간다는 것을 버튼에서 알려 준다 */}
                    {pick.seen.length >= pick.total ? '처음부터 다시 보기' : '다른 곳 보기'}
                  </button>
                )}
                <button
                  type="button"
                  className="rec-detail"
                  aria-haspopup="dialog"
                  onClick={() => setDetailOpen(true)}
                >
                  자세히 보기
                </button>
              </div>
              <ShareButton place={pick.place} className="rec-share">
                친구에게 보내기
              </ShareButton>
            </div>
          )}

          {done && (
            <button type="button" className="chat-restart chat-in" style={delay(nextDelay + STEP)} onClick={restart}>
              처음부터 다시
            </button>
          )}
        </div>
      </main>

      {/* 한 곳만 보여 주므로 이전·다음과 밀기 안내는 없다 */}
      <PlaceSheet
        place={pick?.place ?? null}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        position={null}
        onPrev={() => {}}
        onNext={() => {}}
        hint={false}
        onHintEnd={() => {}}
        dir={null}
      />

      {sheetFor?.key === 'kind' ? (
        <KindPickSheet
          open={sheetOpen}
          onClose={() => {
            setSheetOpen(false)
            setDismissed(true)
          }}
          onPick={chooseKind}
          current={listKind}
          step={sheetFor.step}
        />
      ) : (
        <ChoiceSheet
          open={sheetOpen}
          title={sheetQuestion?.text ?? ''}
          step={sheetFor?.step}
          choices={sheetOptions.map((o) => ({ id: o.id, label: o.label, desc: o.desc }))}
          onPick={(id) => {
            const o = sheetOptions.find((x) => x.id === id)
            if (o && sheetQuestion === question) answer(o)
          }}
          onClose={() => {
            setSheetOpen(false)
            setDismissed(true)
          }}
        />
      )}
    </div>
  )
}
