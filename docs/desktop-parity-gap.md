# Desktop (Tauri + React) 패리티 갭 분석

작성: 2026-12-03 · 기준 커밋: `e44e5c5`

목표: PySide 경로(`main.py`, `ui/`)를 걷어내고 Tauri + React를 기본 앱으로 전환(컷오버).
이 문서는 **컷오버 전에 React로 옮겨야 하는 것**과 **이미 옮겨진 것**을 나눈다.

규모 표기: **S** 반나절 이하 · **M** 1–2일 · **L** 1주 이상 (대략치)

---

## 요약

| 구분 | 상태 | 규모 |
|------|------|------|
| A. 다중 플롯(비교) 모드 | React 없음. `open_compare`가 PySide 창을 띄움 | **L** |
| B. 단일 플롯 잔여 갭 | 소수 기능만 남음 → "PySide 고급 편집" 버튼 제거 가능 | **M** |
| C. 앱 인프라 (업데이트·로그·Sentry·경로 기억) | Tauri 경로에 전부 없음 | **M** |
| D. 컷오버·패키징 | sidecar가 아직 QApplication + PySide6 번들 | **M** |
| 이미 패리티 | 디자인·레이어·그리기·눈금자·내보내기·메인 창 설정 등 | — |

A가 남은 일의 절반 이상이다. A가 늦어지면 **중간 컷오버**(아래 "일정 메모")가 가능하다.

---

## A. 다중 플롯(비교) 모드 — L

현재: 플롯 창의 "다중 플롯 모드" 버튼
(`desktop/src/components/interactivePlot/usePlotWindowActions.ts` `openComparePlot`)
→ sidecar `open_compare` → PySide `ui/windows/compare_plot.py` (2,101줄).

**백엔드는 이미 Qt 없이 동작한다.** `core/compare_series.py`, `core/compare_runtime.py`,
`core/compare_render_service.py`, `core/compare_settings.py`, `engine/plot_engine.py`
(`draw_compare_plot*`)에 PySide import가 없다. `docs/compare-nway-foundation.md` 참고.
즉 남은 일은 **IPC 명령 추가 + React UI**다.

필요 작업:

- [ ] **IPC**: 단일 플롯의 `update_interactive_session` / `render_interactive_preview` /
      `export_interactive_preview`에 대응하는 compare 세션 명령
      (`scripts/generate_ipc_contract.py`로 `desktop/ipc/` 재생성)
- [ ] **비교 데이터 선택 대화상자** (`SelectCompareDialog`)
  - 그룹 A/B 각각 파일 선택, 파일명 필터, 모두 선택, 초기화, 선택 개수
  - 정규화 선택과 전제 조건 검사: 2mW/F는 양 그룹 모두 i·a, Bigham은 i·a·o·u 필요
  - pre-Lobanov 데이터면 Lobanov 고정
- [ ] **비교 플롯 창**
  - 시리즈별(기준/비교) 레이어 패널: 표시·반투명, 순서, 레이어 디자인 오버라이드, 스크롤 동기화
  - 데이터 범례 + 그룹 이름 편집 (`add_compare_legend_name_widgets`, Combined 구성원 표시)
  - 광역 디자인의 기준 데이터 / 비교 데이터 색상
  - 그리기: 시리즈별 객체, 라벨 접미사 규칙 (`compare_draw_suffix`, `docs/compare-draw-migration-checklist.md`)
  - 라벨 이동(시리즈별), 눈금자, 좌표축 범위, 신뢰 타원 σ
  - 모음 상세 분석(시리즈별)
  - JPG / PNG / SVG 저장
- [ ] `AGENTS.md` 배치 표에 compare 모듈 행 추가 (오케스트레이터에 직접 넣지 않기)

N-way(3개 이상 그룹)는 백엔드만 준비돼 있고, 컷오버 범위에서는 제외해도 된다.

---

## B. 단일 플롯 잔여 갭 — M

이것을 끝내면 "PySide 고급 편집" 버튼
(`PlotWindowHeader.tsx` `onOpenLegacyPlot` → sidecar `open_single_plot`
→ PySide `ui/windows/popup_plot.py`)을 제거할 수 있다.

- [ ] **영역 넓이 / 넓이 텍스트 레이어** — M
  - PySide: 영역 선택 시 "영역 넓이 : N" 표시, "넓이 텍스트 레이어 켜기" 토글,
    넓이 라벨 드래그·중심으로 리셋 (`popup_plot.py` `_area_label_*`,
    `draw/draw_common.py` `show_area_label`, `draw/draw_layer_render.py` `_render_area_label`)
  - React: 영역 생성 시 `show_area_label: false` 고정 (`useDrawSession.ts`), UI 없음
- [ ] **누락 단축키** — S
  - `L` 설정 유지 토글, `Ctrl+Shift+S` 일괄 저장, `Ctrl+B` / `Ctrl+I` 굵게·기울임
- [ ] **단축키 의미 차이 결정** — S
  - `Ctrl+S`: PySide는 이미지(JPG) 저장, React는 프로젝트 저장
  - 그리기 `4`/`5`: PySide는 수평/수직 참조선, React는 기준선/범례
  - 패널 접기: PySide `Tab`, React `` ` ``
  - 의도된 변경이면 단축키 도움말에만 반영, 아니면 맞추기
- [ ] **일괄 저장 진행률·취소** — M
  - PySide: "저장 중... (n/총)" + 현재 파일 후 취소
  - React: `export_interactive_batch` 한 번 호출로 끝까지 대기 (`useBatchExportSession.ts`)
  - 진행 이벤트가 필요하므로 sidecar 쪽 변경 포함
- [ ] **모음 상세 분석 마감** — M
  - 분석표 엑셀/CSV 저장: 버튼이 비활성 "곧 지원 예정" (`VowelAnalysisShell.tsx`)
  - 유클리드 거리 표시 단위(Hz/Bark) 전환 없음 (PySide `vowel_analysis_dialog.py` `distance_unit_switch`)
  - 거리 페이지 소개 문구가 "준비 중입니다"로 남아 있음

---

## C. 앱 인프라 — M

PySide `main.py`가 하던 일 중 Tauri 경로에 없는 것.

- [ ] **자동 업데이트** (결정 2026-12-03: 자동 업데이트로 간다) —
      PySide는 `utils/update_manager.py` + `ui/dialogs/update_dialog.py`로 확인·링크만 제공.
      Tauri는 `tauri-plugin-updater`로 다운로드·설치·재시작까지 처리한다.
  - 서명 키 쌍 생성, 개인 키는 코드 레포 Secrets(`TAURI_SIGNING_PRIVATE_KEY`)에만 보관
  - `tauri.conf.json`: 공개 키, 배포 레포 Releases의 `latest.json` 엔드포인트,
    `bundle.createUpdaterArtifacts`
  - `release.yml`: 설치기 `.sig`와 `latest.json`을 배포 레포 Release에 함께 업로드
  - React: 새 버전 알림 → 다운로드 진행률 → 재시작
  - **순서 주의**: updater가 들어간 버전부터만 자동 업데이트된다.
    그 전에 설치한 사용자는 한 번 수동으로 새로 설치해야 하므로, Desktop을 기본 앱으로
    배포하기 **전에** 넣는다.
- [ ] **Sentry 동의·크래시 리포트** (결정 2026-12-03: 유지) —
      PySide `main.py` `init_sentry` + `utils/sentry_consent.py`. sidecar·React 모두 없음.
      sidecar에서 같은 동의 파일(`config.SENTRY_FLAG_PATH`)을 읽어 `sentry_sdk`를 켜고,
      React에 동의 화면(토글 스위치, 체크박스 금지)을 만든다.
- [ ] **파일 로그** — PySide `utils/logger_setup.py`. sidecar는 로그 설정 없음.
      사용자 문의 대응에 필요.
- [ ] **마지막 폴더 기억** — PySide `utils/path_prefs.py`.
      React 대화상자는 고정 `defaultPath`만 사용.
- [ ] (선택) 창 크기·위치 기억 — `tauri-plugin-window-state`

---

## D. 컷오버·패키징 — M

- [ ] A·B 완료 후 legacy 진입점 제거: sidecar `open_single_plot`, `open_compare`(PySide 창),
      `open_guide`(React `DataGuide.tsx`가 대체, React 호출부 없음)
- [ ] `sidecar/desktop.py`(QApplication 호스트) 제거, sidecar 번들에서 PySide6 제외
      (`desktop/scripts/prepare-sidecar.mjs`) → 설치본 크기 감소.
      `tests/test_import_boundaries.py`로 core가 PySide를 끌어오지 않는지 확인
- [ ] `.gfproj` 호환: PySide에서 저장한 프로젝트가 React에서 열리는지 확인 (미검증)
- [ ] `docs/desktop-tauri-verification.md` 수동 스모크 전부 통과
- [ ] `release.yml`: Desktop을 기본 산출물로, PySide 빌드는 끄거나 선택 사항으로
- [ ] 기존 PySide 사용자 전환 경로: PySide 업데이트 알림이 새 Desktop 설치기를 가리키도록
- [ ] `README.md`, `BUILD.md`, `desktop/README.md`의 "전환기" 문구 정리

---

## 이미 패리티 (재확인 불필요)

- **광역 디자인**: 글꼴, 라벨 색·굵게·기울임·슬래시, 중심점·원자료 모양/색,
  신뢰 타원 선·채우기·불투명도, 격자·불투명도, 테두리, 축 단위, 보조 눈금,
  축 위치 반전, 세로축 라벨 회전, 설정 유지, 전체 초기화
- **레이어**: 표시/숨김/반투명, 드래그 순서·순서 초기화, 레이어 디자인 오버라이드·초기화,
  다중 선택 일괄 적용, 레이어 잠금, 디자인 복사/붙여넣기(React 신규)
- **그리기**: 선(화살표 위치·모양)·영역·텍스트·수평/수직 기준선·범례(배경 불투명도 포함),
  다중 선택 삭제, Enter 완료, Ctrl+Z 점 되돌리기, Esc 취소
- **도구**: 눈금자(설정 포함), 라벨 이동(T), Hz↔Bark 변환기
- **내보내기**: 단일 JPG/PNG/SVG, 일괄 저장 옵션(광역·레이어 디자인, 표시 상태, 라벨 위치,
  범례, 그리기), Combined TXT 저장, 프로젝트 저장/열기
- **탐색**: ←/→, Home/End, 파일 카운터
- **메인 창**: 파일 추가·드래그앤드롭·삭제·초기화, Combined 표시, 플롯 유형, F1 눈금,
  Praat/수학 좌표, Bark 표시, 이상치 처리·적용 범위, 화자 정규화, pre-Lobanov 고정,
  데이터 가이드, 테마 전환
- **모음 상세 분석**: 모음별 통계, Euclidean / Mahalanobis, Pillai Score

## 범위 밖 (컷오버 이후)

- `.gftheme` 디자인 프리셋 파일 — 사양만 있음 (`docs/theme-file-format.md`), 어느 쪽에도 구현 없음
- N-way 비교 UI (3개 이상 그룹)

---

## 일정 메모 (2026-12-03 기준, 연말까지 약 4주)

1. **1주차**: B 전체 → "PySide 고급 편집" 버튼 제거
2. **2–3주차**: A 비교 모드 (IPC → 선택 대화상자 → 비교 창)
3. **4주차**: C 인프라, D 컷오버, 수동 스모크, 릴리스

**중간 컷오버 대안**: A가 늦어지면 Desktop을 기본 앱으로 먼저 배포하고
비교 모드만 PySide 창으로 남겨 둘 수 있다. 이 경우 sidecar의 PySide6 번들과
QApplication 호스트는 A 완료 때까지 유지된다.
