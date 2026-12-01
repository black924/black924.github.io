# 앱 수익 대시보드 (HNH Labs)

개발자 본인 전용 웹 대시보드. 구글 로그인 후 **AdMob 광고 수익(Unity Ads 미디에이션 포함)**, **Google Play / App Store의 인앱·구독·유료앱 결제 금액**을 한 화면에서 본다.

이 문서는 Claude Code가 이 저장소에서 작업할 때 따르는 기준이다. 결정이 바뀌면 이 문서를 먼저 고친다.

---

## 1. 핵심 원칙

1. **브라우저는 Firestore에 저장된 데이터만 읽는다.** 외부 API(AdMob, Play, App Store)는 서버(Cloud Functions)만 호출한다.
2. **키·토큰은 서버에만 둔다.** OAuth refresh token, 서비스 계정 키, App Store `.p8` 키는 Secret Manager에 보관한다. 프론트 코드, `.env`, Git에 절대 넣지 않는다.
3. **본인 계정만 접속 가능.** 허용 이메일 목록(allowlist)으로 막고, Firestore 보안 규칙에서도 같은 조건을 건다.
4. **2층 구조로 데이터를 다룬다.**
   - 실시간 층: 결제 알림(웹훅)과 AdMob 폴링 → 금액을 "추정치(estimated)"로 즉시 기록
   - 보정 층: 하루 1회 공식 리포트 → 같은 날짜 데이터를 "확정치(final)"로 덮어쓰기
5. **Unity Ads는 따로 연동하지 않는다.** AdMob 미디에이션 리포트에 이미 포함되어 있어서, Unity API를 붙이면 이중 집계된다. (나중에 정산 비교용으로만 추가 가능)

---

## 2. 기술 스택

| 영역 | 선택 |
|---|---|
| 프론트 | React + Vite + TypeScript |
| 스타일 | CSS Modules 또는 Tailwind (디자인 토큰은 아래 7장) |
| 차트 | 직접 만든 SVG/div 막대 + 도넛 (가벼운 라이브러리 사용 시 Recharts 허용) |
| 인증 | Firebase Authentication — Google 로그인 |
| DB | Cloud Firestore |
| 서버 | Cloud Functions for Firebase (2nd gen, **Node 22**, TypeScript, 리전 `asia-northeast3`). Node 20은 2026-10-30 지원 종료 |
| 예약 작업 | Cloud Scheduler (Functions `onSchedule`) |
| 비밀값 | Google Secret Manager (`defineSecret`) |
| 호스팅 | Firebase Hosting |
| 시간대 | 모든 날짜 집계 기준은 `Asia/Seoul` |
| Firebase 프로젝트 | `auto-posting-a970b` (기존 프로젝트 재사용, Firestore `asia-northeast3`). 에뮬레이터는 `demo-hnh-dashboard` |

---

## 3. 데이터 출처와 연동 방법

### 3-1. AdMob (광고, Unity 미디에이션 포함)
- API: **AdMob API v1**
  - `accounts.mediationReport.generate` → 광고 소스(ad source)별 수익 (AdMob 네트워크 / Unity Ads / 기타)
  - `accounts.networkReport.generate` → 필요 시 AdMob 자체 네트워크 상세
- 인증: OAuth 2.0, 스코프 `https://www.googleapis.com/auth/admob.readonly`
  - Firebase 로그인 토큰으로는 서버가 계속 호출할 refresh token을 얻기 어렵다. **최초 1회 연결용 OAuth 플로우**(Functions `admobOauthStart` → `admobOauthCallback`)로 받은 refresh token을 Secret Manager `ADMOB_REFRESH_TOKEN`에 저장한다. 콜백은 allowlist 계정만 받아들인다.
  - refresh token은 재연결 때마다 바뀌므로 `defineSecret`(재배포해야 반영)이 아니라 **실행 시 Secret Manager API로 읽는다.** OAuth 클라이언트 ID/시크릿은 `defineSecret`.
  - OAuth 동의 화면이 "테스트" 상태면 refresh token이 7일 뒤 만료된다. 본인만 쓰더라도 **게시 상태를 "프로덕션"**으로 둔다(검증 없이 사용 가능, 미확인 앱 경고만 표시).
- 차원(dimensions): `DATE`, `APP`, `AD_SOURCE`. **`HOUR` 차원은 없다** → 오늘의 시간대별 광고 막대는 폴링 사이 오늘 누적액의 증가분을 현재 시(KST)에 더해 근사한다(하루 첫 폴링은 경과 시간에 균등 분배).
- 리포트 날짜는 AdMob 계정의 `reportingTimeZone` 기준(`timeZone` 지정은 America/Los_Angeles만 허용). 서울이 아니면 연동 상태 카드에 경고를 띄운다.
- 앱 매칭: `accounts.apps.list`의 `linkedAppInfo.appStoreId`(Android 패키지명 / iOS 숫자 ID)를 `apps`의 `playPackage`/`appStoreAppId`와 맞춘다. 매칭 안 된 AdMob 앱은 `admob_{id}`로 따로 보인다.
- 지표(metrics): `ESTIMATED_EARNINGS` (`localizationSettings.currencyCode: "KRW"`로 원화 micros 수신)
- 광고 단위 리포트(별도 호출): 차원 `DATE`, `AD_UNIT`(APP 자동 포함), `FORMAT` / 지표 `AD_REQUESTS`, `MATCHED_REQUESTS`, `IMPRESSIONS`, `CLICKS`, `ESTIMATED_EARNINGS` → `daily.ad.units`
  - 일치율 = matchedRequests / requests, 노출률 = impressions / matchedRequests, eCPM = earnings / impressions × 1000
- 주기: **30분마다** 오늘·어제 데이터 재조회, 결과로 해당 날짜 문서를 덮어쓴다. (AdMob 웹페이지와 같은 수준의 준실시간)
- 금액은 micros 단위로 내려온다 → 정수 micros로 저장하고 화면에서만 변환.

### 3-2. Google Play (인앱·구독·유료앱)
- 실시간: **Real-time Developer Notifications (RTDN)** → Pub/Sub 토픽 → `onMessagePublished` Function
  - 알림에는 금액이 없다. `purchaseToken`으로 주문 번호를 찾고, **금액은 Orders API `orders.get`**에서 얻는다
    - 구독: `purchases.subscriptionsv2.get` → `lineItems[].latestSuccessfulOrderId`
    - 인앱: `purchases.products.get` → `orderId` (`purchaseState` 0만). `purchaseType` 0(테스트)·구독 `testPurchase`는 `test: true`로 피드에만 기록하고 `daily`·`hourly`에는 더하지 않는다 (테스트 주문의 금액을 못 받으면 0원으로 기록)
    - 주문: `orders.get` → `total`, `tax`, `developerRevenueInBuyerCurrency`, `createTime`, 환불은 `orderHistory.refundEvent`/`partialRefundEvents`
  - 매출로 기록하는 알림: 구독 1 RECOVERED · 2 RENEWED · 4 PURCHASED, 인앱 1 PURCHASED, `voidedPurchaseNotification`(환불, 음수)
  - 금액 기준: **gross = total − tax** (세금 제외, 스토어 수수료 포함). net(`developerRevenueInBuyerCurrency`)도 거래에 함께 저장
  - Pub/Sub 토픽 `play-rtdn`, 함수는 `retry: true`. 401/403/5xx는 재시도, 잘못된 토큰(400/404)은 오류 기록 후 종료
  - Play API 인증: Functions 런타임 서비스 계정을 Play Console 사용자로 초대(재무 데이터 보기, 주문·구독 관리 권한), 스코프 `androidpublisher`
- 확정(보정): Play Console **Sales 리포트** `gs://{config/app.playReportBucket}/sales/salesreport_YYYYMM.zip`(월 단위 CSV, 3~7일 지연)을 매일 읽어 덮어쓰기. 구현: `functions/src/googlePlay/salesReport.ts`, `functions/src/reconcile/googlePlay.ts`, ZIP·CSV는 `shared/files.ts`(의존성 없음, UTF-16/8 자동 판별)
  - 열은 헤더 이름으로 찾는다. gross = `Item Price`(세금 제외, 비어 있으면 Charged Amount − Taxes Collected). `Financial Status` charged → +, refund·partial refund → −(파일 부호와 무관), 그 외는 건너뛰고 로그
  - 날짜 = `Order Charged Timestamp`(UNIX 초)의 KST. `Product Type` "Paid app" → paid, 나머지 → inapp. 앱 매칭 `Package ID` → `apps.playPackage`(없으면 RTDN과 같은 `gp_{package}`)
  - D-10~D-1 중 **파일의 가장 최근 주문 시각보다 앞선 KST 날짜만** 확정한다(아직 안 채워진 날을 0으로 덮지 않기 위해). net(수수료 차감)은 Sales 리포트에 없어 저장하지 않는다
- 인증: 서비스 계정 (Play Console에서 권한 부여)
- 유료앱(다운로드 결제)은 RTDN이 오지 않으므로 **보정 층에서만** 집계된다.

### 3-3. App Store (인앱·구독·유료앱)
- 실시간: **App Store Server Notifications V2** → HTTPS Function `appStoreWebhook`
  - `signedPayload`(JWS)는 반드시 Apple 인증서 체인으로 **서명 검증** 후 처리 (`@apple/app-store-server-library` `SignedDataVerifier`, 루트 인증서 `functions/certs/AppleRootCA-G3.cer`). 검증 실패는 400, Firestore에 쓰지 않는다
  - 서명 전 페이로드에서 bundleId·environment만 읽어 검증기를 고르고, 검증기가 서명된 값과 일치하는지 다시 확인한다. Production·Sandbox만 받는다
  - 금액 이벤트: `SUBSCRIBED`, `DID_RENEW`, `ONE_TIME_CHARGE` → 결제, `REFUND` → 환불(음수, `revocationPercentage` 반영). 나머지(`DID_FAIL_TO_RENEW`, `EXPIRED` 등)는 무시
  - 금액: `price`(밀리 단위) × 1000 = micros. Apple은 세금 필드를 주지 않아 부가세 포함일 수 있다 → 보정 층에서 바로잡는다
  - **Sandbox 환경 = 테스트 결제** → `test: true`로 피드에만 기록
  - 중복 방지: `asnEvents/{notificationUUID}`, 거래 문서 `transactions/as_{transactionId}`
  - 앱 매칭: `apps.appStoreBundleId`
- 확정(보정): **App Store Connect API — `GET /v1/salesReports`** (SALES / SUMMARY / DAILY, version `1_0`, gzip TSV). 구현: `functions/src/appStore/{connect,salesReport}.ts`, `functions/src/reconcile/appStore.ts`
  - 보통 하루 늦게 나온다. 리포트가 없으면 404 → 3일 이상 지난 날짜면 매출 0으로 확정, 아니면 다음 실행에 다시 시도
  - 열은 헤더 이름으로 찾는다. 금액 = `Developer Proceeds`(단위당, 세금·수수료 제외) × `Units`(환불은 음수)
  - gross(세금 제외·수수료 포함) = proceeds ÷ 0.70, `Proceeds Reason` "Rate After One Year" 또는 `config/app.appleSmallBusiness == true`면 ÷ 0.85. net은 proceeds 그대로 `reconciled.apple`에 저장
  - `Parent Identifier`가 있으면 인앱·구독(부모 앱 SKU), 없으면 유료앱 다운로드. 앱 매칭: SKU → `GET /v1/apps`의 bundleId → `apps.appStoreBundleId` (없으면 웹훅과 같은 `as_{bundleId}`, 그것도 없으면 `as_sku_{SKU}`)
  - 리포트 날짜 D는 KST 키 D에 그대로 쓴다(리포트에 시간이 없음). 환율은 리포트 날짜의 `fx`
- 인증: App Store Connect API 팀 키(Sales 권한, ES256 JWT, 15분 만료) → Secret `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_PRIVATE_KEY`(.p8 내용), `ASC_VENDOR_NUMBER`

### 3-4. 환율
- 기준 통화: KRW. 원 통화 금액도 함께 저장한다.
- 환율 출처: **Frankfurter v2** (`https://api.frankfurter.dev/v2/rates?base=usd`, 키 불필요). `syncFx`가 매일 07:00 KST에 받아 `fx/{YYYY-MM-DD}`에 "1 단위당 KRW"로 저장. 응답은 `[{date, base, quote, rate}]` 배열
- 원화 환산은 결제일(KST) 기준 가장 최근 `fx` 문서(최대 10일 전까지)를 쓰고, 없으면 즉시 받아 저장한다. 환산은 정수 연산(BigInt)으로 한다
- 표시 기준은 설정값 `revenueBasis: "gross" | "net"`. 기본 `gross` = **세금 뺀 판매액(수수료 미차감)**

### 3-5. Google Analytics 4 (사용자 화면)
- Firebase Analytics가 쌓는 GA4 속성들을 서버가 읽는다. Firebase 프로젝트마다 속성이 하나라 여러 개일 수 있다 → `config/app.ga4PropertyIds`(배열) 또는 `ga4PropertyId`(쉼표 구분). 다른 Google 계정에 있어도 됨. 속성별로 받아 합친다(속성끼리는 사용자가 겹치지 않음). 구현: `functions/src/analytics/`
- 인증: Functions 런타임 서비스 계정을 GA4 속성의 **뷰어**로 추가, 스코프 `analytics.readonly`. 대시보드 프로젝트에서 Analytics Data API·Analytics Admin API 사용 설정. 새 Secret 없음
- 실시간: Data API `runRealtimeReport`(지난 30분) — 전체(차원 없음, 중복 제거), `minutesAgo`, `streamId × countryId`, `streamId × minutesAgo`, `countryId` → `realtime/now`
- 일별: `runReport` 최근 60일 `date`(+`streamId`) × `activeUsers`(DAU)·`active28DayUsers`(MAU로 표시)·`newUsers` → `analytics/daily`. 날짜는 GA4 속성 시간대(`timeZone` 함께 저장)
- 앱 매칭: Admin API `dataStreams.list`의 Android `packageName` / iOS `bundleId` → `apps.playPackage` / `apps.appStoreBundleId`. 매칭 안 된 스트림은 `ga_{streamId}`. 앱별 값은 Android·iOS 스트림의 합(전체 합계와 다를 수 있음)
- 호출: 사용자 화면이 열려 있고 보이는 동안 1분마다 Callable `requestAnalytics`. 서버는 실시간 50초, 일별 30분 간격 이내면 건너뜀(스케줄 없음 — 아무도 안 볼 때 호출하지 않는다)

---

## 4. Firestore 데이터 모델

```
config/app
  allowedEmails: string[]
  timezone: "Asia/Seoul"
  revenueBasis: "gross" | "net"
  baseCurrency: "KRW"
  playReportBucket?: string            // Play 재무 리포트 버킷 (gs://pubsite_prod_rev_… 또는 id)
  ga4PropertyIds?: string[]            // Firebase Analytics가 쌓는 GA4 속성 ID들 (숫자 문자열). ga4PropertyId(쉼표 구분)도 읽음
  appleSmallBusiness?: boolean          // App Store Small Business Program (수수료 15%) — Sales 리포트 gross 계산용

apps/{appId}
  name, platform: ("android"|"ios")[], admobAppIds?: string[], playPackage?, appStoreAppId?, appStoreBundleId?, iconColor, iconUrl?
  // 앱 목록 원본: web/src/data/apps.json → scripts/set-apps.mjs 로 반영. iconUrl은 hnh-labs.com/assets/apps/*.png
  // apps.json 배열 순서 = 모든 화면의 앱 표시 순서(수익 앱 표, 사용자 드롭다운·막대·표, Fun). 금액·인원으로 재정렬하지 않는다 (data/appOrder.ts)

daily/{YYYY-MM-DD}_{appId}
  date, appId
  ad:     { totalMicros, bySource: { admob, unity, other },     // KRW micros
            units?: { [adUnitKey]: { name, format, platform: "android"|"ios"|"", requests, matchedRequests, impressions, clicks, earningsMicros } } }
            // 광고 단위별 원본 카운트. 일치율·노출률·eCPM은 비율이라 합산하지 않고 화면에서 계산한다
  inapp:  { google, apple }                                   // KRW micros
  paid:   { google, apple }                                   // KRW micros
  status: "estimated" | "final"
  reconciled?: { apple?: { at, reportDate, inappNet, paidNet } }   // 스토어 리포트로 보정된 날. 이후 같은 날의 결제 알림은 daily에 더하지 않는다
  updatedAt

hourly/{YYYY-MM-DD}_{HH}            // 오늘·어제 화면의 시간대별 차트용 (최근 3일만 유지)
  date, hour (0-23)                   // 날짜 범위 조회용
  ad, inapp, paid                     // KRW micros 합계

transactions/{id}                   // 실시간 결제 피드
  store: "google"|"apple", appId, productId, productName
  type: "subscription"|"inapp"|"paid"|"refund"
  amountMicros, currency, amountKrwMicros            // gross (세금 제외)
  netMicros?, netKrwMicros?, orderId?
  occurredAt, source: "rtdn"|"asn"|"report"
  test?: true                                       // 라이선스 테스터 결제: 피드에만 표시, 수익·환불 집계 제외

rtdnEvents/{messageId}              // Play 알림 중복 처리 방지 (처리 완료 표시)
  receivedAt, txId

asnEvents/{notificationUUID}        // App Store 알림 중복 처리 방지
  receivedAt, txId

subscribers/{store}                 // google | apple — 스토어별 결제 카드의 활성 구독자 수
  active: number, updatedAt

sync/{source}                       // admob | google_play | app_store | reconcile
  state: "ok"|"error"|"scheduled", lastRunAt, lastError?, warning?
  // admob 전용: connected, hourlyBase {date, totalMicros}, account {publisherId, reportingTimeZone, currencyCode}
  // reconcile 전용: appStore { [date]: "reconciled" | "zeroed" | "not-ready" }, googlePlay { reconciled: [dates], pending: [dates] }

fx/{YYYY-MM-DD}
  USD, JPY, ... (1 단위당 KRW)

realtime/now                        // GA4 지난 30분
  activeUsers, perMinute: number[30]  // [0] = 지금
  android, ios, perMinuteAndroid, perMinuteIos     // 플랫폼별 (앱 스트림 합)
  apps: [{ appId, name, users, android, ios, countries: [{ name: ISO 국가 코드, users }], perMinute, perMinuteAndroid, perMinuteIos,
          crowd: [{ country, platform: "android"|"ios"|"web", users }] }]   // 국가 × 플랫폼 (스트림별이라 정확), 최대 60개 — Fun 화면 아바타
  countries: [{ name, users }], state: "ok"|"error", error, updatedAt

analytics/daily                     // GA4 최근 60일
  timeZone, total: [{ date, dau, mau, newUsers }], apps: { [appId]: 같은 배열 }, names: { [appId]: 스트림 이름 }
  platforms: { [appId]: { android?: 같은 배열, ios?: 같은 배열 } }
  streams: [{ propertyId, id, name, platform, appKey, appId }]   // 앱 매칭 확인용
  state, error, updatedAt
```

- 보안 규칙: 읽기는 `request.auth.token.email in get(/config/app).allowedEmails` 이고 `email_verified == true`일 때만. **쓰기는 클라이언트 전부 금지** (Functions는 Admin SDK로 씀).
- 같은 날짜를 다시 받아도 결과가 같도록(멱등) 문서 ID를 날짜·앱 기준으로 고정한다.
- 결제 알림은 `notificationUUID` / `messageId`로 중복 처리 방지.
- 환불(`type: "refund"`)의 `amountMicros`·`amountKrwMicros`는 음수로 저장한다.
- 웹은 `daily`를 `date` 범위(지난달 1일 또는 D-13 중 이른 날 ~ 오늘)로 한 번에 구독하고, 기간 토글은 클라이언트에서 집계한다.

---

## 5. Cloud Functions 목록

| 이름 | 트리거 | 역할 |
|---|---|---|
| `admobOauthStart` / `admobOauthCallback` | HTTPS | 최초 1회 AdMob 연결, refresh token 저장 |
| `syncAdmob` | 스케줄 30분 | 오늘·어제 미디에이션 리포트 → `daily`, `hourly` |
| `requestSync` | Callable (HTTPS) | 헤더 새로고침 버튼. allowlist·이메일 인증 재확인 후 AdMob 동기화 즉시 실행. 직전 실행 60초 이내면 건너뜀 |
| `onPlayRtdn` | Pub/Sub | Play 결제 알림 → `transactions`, `daily`(estimated) |
| `appStoreWebhook` | HTTPS | ASN V2 서명 검증 → `transactions`, `daily`(estimated) |
| `reconcileDaily` | 스케줄 매일 04:00 KST | App Store Sales 리포트(D-1~D-3) + Play Sales 리포트(D-10~D-1 중 리포트가 다 채운 날) 보정. 스토어별로 따로 실행 |
| `syncFx` | 스케줄 매일 | 환율 저장 |
| `requestAnalytics` | Callable (HTTPS) | 사용자 화면이 1분마다 호출. allowlist 확인 후 GA4 실시간·일별 → `realtime/now`, `analytics/daily` |

공통: 실패 시 `sync/{source}`에 에러 기록, 재시도 가능하게 작성. 로그에 토큰·결제 원문을 남기지 않는다.

---

## 6. 화면 (디자인 시안 기준)

### 6-1. 로그인 `/login`
- **누구나 볼 수 있는 화면이므로 수익·앱·연동 소스 관련 내용을 노출하지 않는다.** 관리자 콘솔 입구로만 보이게 한다
- 중앙 카드: HNH 로고 마크 + "ADMIN · RESTRICTED" 표시, 제목 "HNH Labs 관리자 콘솔", 안내 "승인된 관리자 계정으로 로그인하세요."
- 흰색 "Google 계정으로 로그인" 버튼, 하단에 자물쇠 아이콘과 "이 페이지는 관리자 전용입니다. 승인되지 않은 계정은 접속할 수 없습니다."
- allowlist에 없는 계정 → 로그아웃 후 "접근 권한이 없는 계정입니다" 표시
- 브라우저 탭 제목은 "HNH Labs Admin" (로그인 후에도 동일). `noindex, nofollow` 메타 + `robots.txt` 전체 차단

### 6-2. 대시보드 `/`
위에서 아래 순서:
1. **헤더**: 로고·"수익 대시보드"·날짜 / LIVE 점(깜빡임) + "HH:MM 동기화" + 새로고침 아이콘 버튼(누르면 `requestSync`, 도는 동안 아이콘 회전) / 기간 토글 `오늘 | 어제 | 7일 | 이번 달` / 계정 pill + 로그아웃 아이콘 버튼
2. **히어로 카드(넓게)**: 기간 총수익(56px 숫자) + 증감 칩(▲/▼ %) + 비교 기준 문구 / 오른쪽에 광고·인앱·구독·유료앱 KPI 3개 / 그 아래 **누적 막대 차트**(아래부터 광고·인앱·유료앱) + 마우스 올린 막대의 항목별 금액을 보여주는 표시줄. 오늘·어제=시간대별(0~23시), 7일=일별, 이번 달=이달 전체 일자. 집계 중인 막대는 "(집계 중)"
   - **비교 막대(톤 다운)**: 각 막대 왼쪽에 비교 기간을 광고·인앱·유료앱 누적으로 함께 그린다. 색은 같은 색을 표면색에 45% 섞은 `--ad-prev`/`--inapp-prev`/`--paid-prev`(항목별 값이 없는 기간만 회색 `--prev`). 오늘↔어제 같은 시, 어제↔그제 같은 시, 7일↔이전 7일 같은 순번, 이번 달↔지난달 같은 일. 아직 오지 않은 시간·날짜는 비교 막대만 보인다
3. **오른쪽 열**: 수익 구성 도넛(가운데 광고 비중 %) + 범례 / **실시간 결제 피드**(최근 4~10건, 스토어 마크 GP/AS, 앱·상품·금액·몇 분 전)
4. **3열 카드**: 광고 소스별(AdMob 네트워크·Unity Ads·기타 막대 + "Unity는 별도 합산 안 함" 안내) / 스토어별 결제(Google Play·App Store + 활성 구독자·이번 달 환불) / 데이터 연동 상태(소스별 상태 점, 방식, 마지막 갱신)
5. **앱별 수익 표**: 앱(아이콘 마크·이름·플랫폼) / 광고 / 인앱·구독 / 유료앱 / 합계 / 비중 막대. 좁은 화면에서는 가로 스크롤
   - 앱 행을 누르면 펼쳐져서 광고 단위별 표(형식·요청·일치율·노출·노출률·eCPM·수익)와 스토어별 결제를 보여준다
   - 펼친 영역은 `전체 | Android | iOS` 탭으로 나눈다(플랫폼이 둘 이상인 앱만). 광고 단위 플랫폼은 AdMob 앱의 `platform`에서 온다
6. **하단 안내**: 환율 가정, 수수료 기준, 오늘 수치는 추정치라는 문구

- `status: "estimated"` 데이터는 숫자 옆에 작은 "추정" 표시 또는 흐린 처리
- Firestore `onSnapshot`으로 구독해서 새 결제가 들어오면 새로고침 없이 반영
- 반응형: 1280px 이상 2열, 그 아래는 카드가 한 줄씩 쌓임. 모바일 폭에서 가로 스크롤이 생기면 안 됨 (표 영역 제외)

### 6-3. 사용자 분석 `/analytics`
- 헤더의 `수익 | 사용자` 메뉴로 수익 대시보드(`/`)와 오간다. 기간 토글·LIVE 동기화는 수익 화면에만
- 맨 위 앱 선택 드롭다운(`전체 앱` + 앱)이 아래 전부를 바꾼다
- 실시간 사용자 카드: 지난 30분 합계 + Android·iOS 누적 분당 막대(범례 포함) + 오른쪽 `국가별 | 앱별` 탭(국가명은 `Intl.DisplayNames` 한국어, 앱별 행을 누르면 그 앱 선택). 앱을 고르면 그 앱의 값
- 수치의 플랫폼 나눔은 `--android`/`--ios`(글자는 `--android-text`/`--ios-text`) 색으로 "Android n · iOS n" 표시
- KPI 3개(DAU·MAU(28일)·신규, 어제 기준, 7일 전 같은 요일 대비 증감) + DAU·MAU·새 사용자 꺾은선 그래프 3개(최근 30일, 호버 시 값·전일 대비·7일 전 대비)
- 앱별 표: 실시간(두 플랫폼 모두 있으면 아래에 "Android n · iOS n"), 실시간 국가 상위 3, DAU·MAU와 증감, DAU 14일 스파크라인

### 6-4. Fun `/fun` (실시간 놀이터)
- 헤더 메뉴 `수익 | 사용자 | Fun`. 데이터는 사용자 화면과 같은 `realtime/now`(같은 1분 갱신)
- 앱마다 카드 하나: 앱 특색에 맞춘 도트(픽셀) 장면 + 지난 30분 실시간 사용자 수만큼 아바타가 돌아다닌다. 앱 순서는 apps.json 순서(고정)
  - 장면은 `web/src/features/fun/scenes.ts`(192×108 논리 픽셀, 캔버스에 정수 배율 없이 스냅해서 확대). 새 앱은 여기 장면을 추가, 없으면 공원
  - 아바타는 `crowd`(국가 × 플랫폼)대로 만들고 머리 위에 국기 + Apple/Android 도트 마크. 데이터가 바뀌면 기존 아바타는 남고 새 사람은 가장자리에서 걸어 들어오고, 줄어든 만큼 걸어 나간다(`sim.ts`)
  - 카드당 아바타 최대 40명(넘으면 국가·플랫폼 비율대로 줄임). 국기는 이모지 국기 문자(이모지 아이콘 금지 규칙의 예외 — 데이터 표시), 지원 안 하는 OS에서는 국가 코드 글자로 보인다
  - 화면 밖 카드는 애니메이션을 멈추고, `prefers-reduced-motion`이면 정지 화면만 그린다
  - GA4 스트림이 없는 앱은 "Analytics 미연결"로 빈 장면만 보인다

---

## 7. 디자인 토큰 (다크 테마)

```css
:root {
  --bg:            #07080B;  /* 페이지 배경 */
  --surface:       #0F1218;  /* 카드 */
  --surface-sunk:  #0A0C11;  /* 카드 안 작은 박스 */
  --border:        #1E232D;
  --divider:       #1A1F28;  /* 목록 구분선, 막대 트랙 */
  --text:          #ECEFF4;
  --text-2:        #C9CFDA;
  --text-3:        #A8B0BE;
  --text-muted:    #8A93A3;
  --text-faint:    #7D8696;  /* 이보다 어두운 글자색 금지 (대비 4.5:1) */

  --ad:            #4F7DFF;  /* 광고 */
  --ad-light:      #8EAEFF;  /* Unity, App Store 보조 */
  --inapp:         #FFB547;  /* 인앱·구독, Google Play */
  --paid:          #3DD6C4;  /* 유료앱 */
  --other:         #4A5468;
  --ad-prev: #2C4280;  --inapp-prev: #7B5B2D;  --paid-prev: #246A65;  /* 비교 기간 막대 */

  --up:            #3FD68F;  --up-bg:   rgba(63,214,143,.12);
  --down:          #FF7A7A;  --down-bg: rgba(255,122,122,.12);

  --radius-card: 20px;  --radius-box: 12px;  --radius-pill: 999px;
}
```

- 글꼴: 본문 `Noto Sans KR`(400/500/700), **숫자는 `Space Grotesk`(500/600) + `font-variant-numeric: tabular-nums`**
- 카드: `background: var(--surface); border: 1px solid var(--border); box-shadow: inset 0 1px 0 rgba(255,255,255,.04)`
- 차트 격자선: `1px dashed var(--border)`, 막대 끝 둥글게 `7px 7px 3px 3px`, 세그먼트 사이 2px 간격, 선택 안 된 막대 opacity .42
- 그라데이션 배경, 이모지 아이콘 사용 금지. 아이콘은 선(stroke) SVG
- 버튼·토글 최소 높이 38~44px, 아이콘 버튼에는 `aria-label`

---

## 8. 폴더 구조

```
/
├─ CLAUDE.md
├─ firebase.json, .firebaserc, firestore.rules, firestore.indexes.json
├─ web/                    # React 앱
│  └─ src/
│     ├─ app/              # 라우팅, AuthGuard
│     ├─ features/dashboard/  (HeroCard, StackedBars, DonutMix, LiveFeed, AdSources, Stores, SyncStatus, AppTable)
│     ├─ features/auth/       (LoginPage)
│     ├─ lib/              # firebase 초기화, format(₩, %), 날짜(KST)
│     ├─ data/             # Firestore 구독 훅, 목업 데이터
│     └─ styles/tokens.css
└─ functions/
   └─ src/
      ├─ admob/  ├─ googlePlay/  ├─ appStore/  ├─ reconcile/  ├─ fx/
      └─ shared/ (money.ts, kst.ts, firestore.ts, secrets.ts)
```

---

## 9. 작업 순서 (마일스톤)

1. **UI + 목업 데이터**: `web/`에서 6·7장대로 화면 구현. `data/mock.ts`로 기간 토글·막대 호버까지 동작. Firebase 없이 `npm run dev`로 확인 가능해야 함
2. **인증**: Firebase Google 로그인 + allowlist + 보안 규칙 + AuthGuard
3. **Firestore 연결**: 목업 대신 4장 스키마를 읽도록 훅 교체 (에뮬레이터에 시드 데이터)
4. **AdMob 연동**: OAuth 연결 플로우 → `syncAdmob` → 히어로·광고 소스 카드에 실제 값
5. **Google Play 연동**: RTDN + Developer API → 피드·결제 카드
6. **App Store 연동**: ASN V2 웹훅(서명 검증) → 피드·결제 카드
7. **보정 작업**: `reconcileDaily` + 환율 + estimated/final 표시
8. **배포**: Hosting + Functions, 연동 상태 카드에 실제 `sync` 값 표시

각 단계가 끝나면 동작을 확인하고 다음으로 넘어간다. 한 번에 여러 단계를 섞지 않는다.

---

## 10. 작업 규칙 (Claude Code용)

- 코드·주석·커밋 메시지는 영어, 화면 문구는 한국어.
- 금액은 **정수 micros**로 계산·저장하고, 부동소수점 원화 계산을 하지 않는다. 표시 직전에만 `₩1,234` 형식으로 변환 (`Intl.NumberFormat('ko-KR')`).
- 날짜 경계는 항상 KST. `new Date()`를 그대로 날짜 키로 쓰지 말고 `shared/kst.ts` 유틸을 쓴다.
- 비밀값이 필요한 코드를 만들면 README에 "어느 콘솔에서 무엇을 발급해 어떤 Secret 이름으로 넣는지"를 함께 적는다.
- 외부 API 응답 형식은 추측하지 말고 공식 문서를 확인한 뒤 타입을 작성한다. 확인하지 못한 필드는 `TODO(verify)` 주석을 남긴다.
- 테스트: 금액 변환, KST 날짜 계산, 알림 중복 처리, ASN 서명 검증 실패 케이스는 단위 테스트 필수 (Vitest).
- 로컬 개발은 Firebase Emulator Suite(Auth, Firestore, Functions, Pub/Sub) 기준.

---

## 11. 아직 정하지 않은 것

- 국가별 수익, 월 목표 진행률 화면 추가 여부
