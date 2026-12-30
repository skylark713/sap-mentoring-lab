# SAP ABAP Dictionary Mentoring Lab

SAP CODE ACADEMY 2기 교육생을 위한 한국어 실습 웹사이트다. 8개 Chapter의 Q001–Q097에서 관계형 데이터 모델링, 키와 참조 무결성, ERD, ABAP Dictionary, JOIN을 학습한다. 항공 예약, 사원, 수강 신청, ERP 판매 데이터를 사용한다. 샘플 데이터는 독립적으로 만들었으며 모든 Z 테이블은 교육용 가상 테이블이다.

React·TypeScript·Vite 앱과 SQLite WASM이 브라우저에서 실행된다. 학습 기록과 작성 중인 답안은 해당 브라우저의 LocalStorage에 저장된다. 로그인, 백엔드, DB 서버 및 API 키가 필요 없다.

## 로컬 실행

Node.js 24를 권장한다.

```bash
npm ci
npm run dev
```

Vite가 안내하는 주소를 브라우저에서 연다. 배포용 빌드를 확인하려면 다음을 실행한다.

```bash
npm run build
npm run preview
```

## 실습과 학습 기록

- 데스크톱에서는 왼쪽 문제·자료와 오른쪽 실습을 따로 스크롤한다. 오른쪽 실습 패널 하단에서 채점하고, 별도 이동 영역에서 이전·다음 문제로 넘어갈 수 있다. 자료 너비 조절, 실습 확장, 참고 테이블 확대를 제공한다.
- 실습 문제에 쓰이는 표는 자료 영역에 함께 표시한다. 학습자가 키나 관계를 설계하는 문제에서는 해당 정보를 숨긴다. 정답과 풀이 사례는 **정답 및 해설 보기**에서 확인한다. 행 등록 시나리오는 후보 행을 비교하고, 부분 ERD와 DDIC는 빈 설정만 결정한다.
- **초기화**는 현재 문제의 풀이, 표시된 힌트와 채점을 지우고 제공된 시작값을 복원한다. 시도 횟수, 완료 및 정답 열람 이력은 계속 유지된다. 전체 기록은 메뉴의 **전체 학습 기록 초기화**에서 지울 수 있다.
- 화면의 Q001–Q097은 이전 Q009–Q105에 대응한다. 저장 키에는 기존 ID를 그대로 사용하므로 답안과 학습 상태가 같은 문제에 남는다. 이전 Q001–Q008은 집계 범위에서 제외한다. 4차에서 평가 유형이 바뀐 문제의 이전 답안·완료는 별도로 보관하며 새 답안으로 채점한다. [Chapter 및 번호 대응표](VALIDATION_REPORT.md#3차-문제-구성-및-번호-대응)

## 교육용 시뮬레이터 범위

- 행 등록 문제에서는 표시된 후보의 키와 필수 FK를 샘플과 비교한다. SQL NULL은 값 부재이며 DDIC의 자료형별 ABAP 초기값과 구분한다.
- ERD에서 카드, 필드, PK 및 FK를 구성하고 카드를 이동할 수 있다. Q094에서는 두 가지 키 설계와 UNIQUE 관계를 채점한다.
- DDIC의 설정 선택 문제에서는 업무 조건을 후보와 비교한다. 설정 실습에서는 이미 제공된 필드에서 필요한 값을 선택한 뒤 **설정 검사 및 활성화**로 SE11의 저장·검사·활성화 흐름을 연습한다.
- SQL 편집기는 브라우저에서 SELECT 한 문장을 실행한다. 이전 스타일의 공백 구분 투영과 `INTO TABLE itab`, 쉼표 구분 투영과 `INTO TABLE @itab` 및 `@DATA(itab)`를 지원한다. INNER·LEFT·RIGHT JOIN, WHERE, GROUP BY, HAVING, ORDER BY와 기본 집계를 지원한다. 클라이언트 의존 테이블은 100으로 제한한다. 결과의 열 위치와 중복 행 수, 필요한 JOIN 방향과 ON 조건을 비교한다. 행 순서와 별칭은 자유다. 정답 해설의 구문법과 신문법은 각각 복사할 수 있다. [SQL 문법과 기술 검증 범위](VALIDATION_REPORT.md)
- 실습 피드백은 교육용이다. DDIC 외래 키와 카디널리티 메타데이터를 실제 SAP 시스템의 DB 제약 또는 쓰기 경로 검사로 해석해서는 안 된다.

## 문제은행 수정 및 새 문제 추가

1. [Chapter별 문제은행](src/bank)을 연다. 공통 타입과 생성 함수는 [schema.ts](src/bank/schema.ts), 테이블 정의는 [models.ts](src/models.ts)에 있다.
2. 기존 내부 ID와 난이도는 유지하고 업무 요구사항, 수행 과제, 단계별 힌트, 정답·대표 오답, 피드백, 해설을 입력한다. 자료 정의와 샘플 행은 `tables` 목록에서 참조한다. 필요하면 `extraData`로 이 문제에 맞는 반례를 지정한다.
3. 새 파일의 Chapter를 [문제은행 진입점](src/bank/index.ts)에 등록한다. 동등한 ERD의 경우 `alternatives`에 답안을 선언한다. SQL의 경우 구문법·신문법 예제와 조건 및 해설을 [sqlLessons.ts](src/bank/sqlLessons.ts)에 등록하고 추가 데이터에서도 정답과 오답을 구별하는지 확인한다.
4. 문제 수나 배분을 바꾸는 경우 [은행 검증 테스트](tests/bank.test.ts)의 분포 표와 [검증 보고서](VALIDATION_REPORT.md)를 함께 수정한다.

[문제은행 개편 보고서](QUESTION_BANK_REPORT.md)에서 97문항의 유형과 변경 사유를 확인할 수 있다.

## 테스트

```bash
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Playwright는 빌드된 앱을 `/sap-mentoring-lab/` 아래에서 제공하고 데스크톱 및 모바일 화면을 테스트한다. 데스크톱 1366×768, 1440×900, 1680×900, 1920×1080과 태블릿 768×1024, Pixel 7 412×839를 사용한다. 설치된 Chromium을 쓰려면 `SAP_CHROMIUM_PATH`에 해당 실행 파일 경로를 지정한다.

## GitHub Pages 배포

GitHub 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택한다. `main` 브랜치에 변경이 반영되면 [Pages 워크플로](.github/workflows/pages.yml)가 테스트와 빌드를 실행하고 정적 산출물을 배포한다. **Actions → Test and deploy GitHub Pages → deploy** 또는 **Settings → Pages**에서 실제 URL을 확인할 수 있다. 기본 프로젝트 URL은 `https://skylark713.github.io/sap-mentoring-lab/`이다. Vite는 상대 경로로 자산을 생성하고 앱은 단일 페이지 경로를 사용한다.

## 3주차 ABAP 종합 실습

상단의 **학습 과정**에서 3주차를 선택하거나 주소에 `#week-3`을 붙이면 15개 Chapter의 67문항을 열 수 있다. 기존 2주차와 과정별 진행 기록을 각각 저장한다. 문제 구성, 원본 코드 대조 및 ABAP 구문 채점의 범위는 [3주차 구현 보고서](WEEK3_REPORT.md)에 정리되어 있다.

## 6주차 필드심볼(Field Symbol)

기본 주소로 새로 접속하면 F01을 연다. 주차를 지정한 `#week-2`, `#week-3`, `#week-6`에서는 해당 과정의 마지막 문제를 연다. 6주차 기록은 `sap-mentoring-lab-week-6-v1`에 따로 저장한다.

[6주차 문제](src/abap/fieldSymbols.ts)는 기초(F01–05), 구조체(F06–07), 내부 테이블(F08–12), 동적 접근(F13–16), 월별 집계와 상위 5명 배치(F17–18) 순이다. 제공 코드에 이어 쓸 부분만 에디터에 입력하고 Ctrl+Enter로 채점한다.

[구문 비교](src/abap/fieldForm.ts)는 주석, 키워드 대소문자, 들여쓰기, 직접 선언한 필드심볼 이름과 일부 동등 표현을 허용한다. 예를 들어 두 배 계산은 곱셈, MULTIPLY, *=, 같은 값끼리의 덧셈으로 작성할 수 있다. 제공 코드에서 이미 선언한 이름은 그대로 사용한다. 실제 SAP 실행이나 모든 ABAP 문법의 동등성 검사는 지원하지 않는다.

## 코드 읽기와 편집

- 제공 코드는 내부에서 스크롤한다. **전체 코드 보기**로 높이 제한을 풀거나 **접기**로 잠시 숨길 수 있다. 복사 버튼은 줄 번호를 제외하고 원문 전체를 복사한다.
- 실습 입력란에서 Tab과 Shift+Tab으로 한 줄이나 선택한 여러 줄의 들여쓰기를 조절한다. 다른 버튼으로 이동하려면 Esc를 누른 다음 Tab을 누른다. Ctrl+Enter로 채점한다.
- 데스크톱에서는 입력란 오른쪽 아래를 끌어 높이를 조절한다. **실습 확장**으로 자료를 숨겨도 작성한 답안과 선택 범위가 유지된다.
- [JetBrains Mono](public/licenses/jetbrains-mono.txt)를 앱과 함께 제공한다. 글꼴을 불러오지 못하면 시스템의 고정폭 글꼴을 사용한다.
