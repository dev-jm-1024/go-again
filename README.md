<p align="center">
  <img src="public/img/icon-192.png" alt="아이콘: 파란 바탕 위 김이 나는 밥그릇" width="96" height="96" />
</p>

<h1 align="center">모란 맛집</h1>

<p align="center">살면서 N번째 가도 괜찮은 식당과 카페를 모아 두는 웹사이트예요.</p>

<p align="center"><a href="https://dev-jm-1024.github.io/go-again/">https://dev-jm-1024.github.io/go-again/</a></p>

## 할 수 있는 것

- **목록:** "혼자 가기"·"친구랑 가기"로 나눠 보고, 식당·카페로 한 번 더 걸러요.
- **검색:** 탭·종류와 상관없이 가게 이름으로 찾아요. 초성(예: ㅂㄷㅉㄱ)으로도 찾을 수 있어요.
- **시간으로 찾기:** 검색에서 지금·점심·저녁·밤이나 날짜와 시간을 고르면, 그때 가서 주문할 수 있는 곳을 보여 줘요.
- **즐겨찾기:** 상세에서 별을 누르면 저장하고, 위쪽 별 버튼에서 모아 봐요. "편집"에서 여러 곳을 골라 한 번에 해제하고, 휴대폰에서는 줄을 왼쪽으로 밀어 바로 뺄 수도 있어요. 서버로 보내지 않고 쓰고 있는 브라우저에만 저장해요(로컬 스토리지). 그래서 다른 기기나 브라우저에서는 보이지 않고, 브라우저 데이터를 지우면 함께 사라져요.
- **영업 상태:** 서울 시각 기준으로 영업 중, 주문 마감, 브레이크타임, 휴무를 보여 줘요. 라스트오더가 있는 가게는 언제까지 주문할 수 있는지도 알려 줘요.
- **가게 정보:** 가까운 역 출구와 걷는 시간, 영업시간, 자리, 메모. 가격은 네이버 지도로 안내하고, 네이버 지도로 바로 길을 찾을 수 있어요.
- **추천:** 몇 가지 질문에 답하면 지금 주문할 수 있는 곳 중에서 한 곳을 골라 줘요.

지금은 모란역 근처만 있어요. 다른 지역은 준비하고 있어요.

## 실행하기

Node 26.15.0, pnpm 12가 필요해요.

```bash
pnpm install
pnpm dev      # http://localhost:5173
pnpm build    # 타입 검사 + 빌드
pnpm lint
pnpm test     # 테스트(가게 데이터 규칙 검사 포함)
pnpm e2e      # 브라우저 테스트(처음 한 번: pnpm exec playwright install chromium)
```

GitHub Pages처럼 하위 경로(`아이디.github.io/저장소/`)에 올릴 때는 경로를 넣어 빌드해요.

```bash
BASE_PATH=/저장소/ pnpm build
pnpm preview  # 빌드 결과 확인
```

서버 없는 정적 사이트예요. 가게 데이터는 `src/data/places.ts`에 있어요. 가게를 추가하는 방법과 규칙은 그 파일 맨 위 주석에 있어요. 정보를 조사하고 출처를 적는 규칙은 [AGENTS.md](AGENTS.md)에 있어요. 규칙은 `pnpm test`가 검사해요.

## 알아 둘 점

- 가게 좌표는 공공데이터포털의 [소상공인시장진흥공단 상가(상권)정보](https://www.data.go.kr/data/15083033/fileData.do)(2026년 9월 30일 기준)예요.
- 상호와 주소는 [성남시 음식점 현황](https://www.data.go.kr/data/15076265/fileData.do)(2026년 11월 12일 기준)과 대조했어요. 가게별 결과는 `src/data/places.ts`의 `sources`에 있어요.
- 상호·주소·영업시간·전화번호·위치는 네이버 지도 등록 정보를 참고했어요(2026년 12월 기준). 가게별로 영업시간을 확인한 날짜와 출처는 상세 화면 아래에 있어요. 바뀌었을 수 있으니 가기 전에 한 번 더 확인해 주세요.
- 개인이 만든 기록이며 네이버와는 관계없어요.
- 정보가 틀렸거나 내려야 할 가게가 있으면 [Issues](https://github.com/dev-jm-1024/go-again/issues)에 남겨 주세요.

## 출처

- 아이콘·프로필 이미지: OpenAI로 생성
- 이모지: [Twemoji](https://github.com/jdecked/twemoji) (CC BY 4.0. [라이선스](public/emoji/LICENSE.txt))
- 글꼴: [Noto Sans KR](https://fonts.google.com/noto/specimen/Noto+Sans+KR) (SIL OFL 1.1). 외부 서버를 거치지 않고 직접 제공해요.
- 만든 도구: React, TypeScript, Vite, React Router, oxlint. 배포본에 묶인 라이브러리의 저작권 고지는 빌드할 때 `licenses.txt`로 만들어요.

## 라이선스

코드는 [MIT](LICENSE)예요. 아래는 대상이 아니에요.

- `src/data/`의 가게 정보와 메모
- `public/`의 이미지 (`public/emoji/`는 그 폴더의 라이선스를 따라요)
- `design/`의 원본 이미지
