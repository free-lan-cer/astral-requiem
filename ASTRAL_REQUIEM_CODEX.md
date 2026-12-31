# ASTRAL REQUIEM — 마녀의 종언

## 0. Codex 실행 지침
이 문서는 신규 게임의 구현 명세이자 작업 계획이다. 설명만 작성하지 말고 실제 로컬 프로젝트를 구현하라. 기존 NOVA 및 local-llm-asset 저장소는 변경하지 않는다. 현재 작업 디렉터리와 설치 환경을 먼저 확인하고, 기존 파일이 있으면 보존한다. 신규 저장소 이름은 `astral-requiem`을 기본값으로 한다. 유료 API, 외부 서버, DB, 계정, 런타임 LLM 의존성 없이 구현한다. 의존성은 무료이며 배포 가능한 라이선스를 확인한다. 사용자 승인 없이 시스템 설정 변경, 모델 대량 다운로드, 외부 배포 또는 git push를 하지 않는다.

첫 작업의 목표는 1스테이지 완성형 데모와 6스테이지 확장 기반이다. 여유가 있으면 나머지 스테이지의 임시 에셋 버전까지 구현한다. 5시간 사용량 창은 고정 토큰 예산이나 실제 작업 시간 보장이 아니다. 각 단계 완료 시 빌드와 테스트를 실행하고 `PROGRESS.md`에 완료 사항, 실패 사항, 다음 작업, 실행 명령을 기록한다. 한도에 가까워지면 새 기능보다 실행 가능한 상태 보존을 우선한다. 확인하지 않은 테스트 성공을 기록하지 않는다.

## 1. 게임 비전
- 장르: 세로 스크롤 2D 탄막 슈팅, 싱글 플레이.
- 영감: 동방프로젝트의 정교한 탄막, 마도카 마기카의 초현실적 마녀 결계와 거대한 재앙, 나노하의 압도적인 마력 포격.(물론 동방처럼 기본 공격에 bomb개념이긴함.)
- 독자적 캐릭터, 명칭, 음악, 보스 실루엣을 제작한다. 원작 이미지·음원·캐릭터를 그대로 사용하지 않는다.
- 핵심 재미: 탄막에 근접하여 마력을 축적하고, 마법진과 거대한 빔으로 결계를 붕괴시킨다.
- 목표: 6스테이지, 쉬움/보통/어려움, 전체 45~60분(초기 POC는 15~25분), 보스 6종, 총 19페이즈, 패턴 조합 30~50종.
- 세계관: 별의 기억을 먹는 여섯 마녀가 현실을 결계로 변형한다. 마법소녀는 마력포를 이용해 결계를 해체하고 마지막 재앙에 맞선다. 대사는 짧게, 전투 중심으로 구성한다.

## 2. 기술 구조
- Vite + TypeScript + React(메뉴/HUD) + PixiJS(WebGL 전투). 설치된 버전에 맞는 API 사용.
- 게임 로직은 React 렌더 루프와 분리한다. 고정 60Hz 시뮬레이션, 프레임 보간 또는 제한된 catch-up, 탭 비활성화 시 일시정지.
- 논리 전장 480×640, 화면 비율 유지 스케일링. 데스크톱 우선, 모바일은 후순위.
- 오브젝트 풀, 텍스처 재사용, 화면 밖 탄 제거, 공간 분할은 필요 시 적용. 매 프레임 React 상태 업데이트 금지.
- localStorage: 설정, 최고 점수, 해금 정보만. 저장 스키마 버전 및 오류 복구.
- Web Audio 또는 HTMLAudio 기반 BGM/SFX, 최초 사용자 입력 후 재생, 볼륨 분리.
- GitHub Pages 호환 상대 경로 및 정적 빌드. Electron 패키징은 후속 단계.

```text
src/
  app/                 # 메뉴, HUD, 설정, 결과
  game/
    core/              # loop, input, rng, scene, pool
    entities/          # player, enemy, boss, bullet
    systems/           # collision, graze, scoring, audio, effects
    combat/            # weapons, beam, spell, pattern interpreter
    stages/            # timeline, boss phase controller
    render/            # Pixi renderer, particles, shaders
  data/                # typed JSON schemas, difficulty, stages, patterns
  tests/
public/assets/         # player, bosses, backgrounds, bullets, vfx, bgm, sfx
scripts/               # asset import, validation, optional local generation
assets-manifest.json
AGENTS.md
PROGRESS.md
README.md
```

## 3. 조작과 전투
| 입력 | 동작 |
|---|---|
| 방향키/WASD | 이동 |
| Z | 일반 마력탄 연사 |
| Shift | 저속 이동, 히트박스 표시, 집중 공격 |
| X 누르기/떼기 | 마력 차지/포격 발사 |
| C | 필살기: 탄막 소거 + 대형 포격 |
| Esc | 일시정지 |

키 재설정은 후속 단계. 플레이어 1명으로 시작하고 추가 캐릭터는 핵심 게임 완성 이후 검토한다.
- 플레이어 충돌 반경 3px, 그레이즈 반경 16px(초기값). 탄 하나당 그레이즈 보상 한 번.
- 마력 게이지 0~100. 그레이즈 및 적 격파로 충전. X 차지 후 최소 25 이상일 때 소비하여 발사. 차지량에 따라 폭·지속시간·피해 증가. 차지 중 이동 가능하되 느려진다.
- 포격은 지속 피해, 발사 전 마법진, 광원, 발사 반동, 화면 흔들림, 잔광을 표현. 포격 자체는 적탄을 지우지 않으며 C 필살기만 탄막 소거(밸런스 초기안).
- 피격 시 잔기 감소, 2초 무적. 잔기 0이면 게임오버. 필살기 횟수 제한. 스테이지 클리어/재시작/전체 진행 지원.
- 점수: 적 격파, 그레이즈, 보스 페이즈 클리어, 노미스 보너스. 난이도별 최고점 분리.
- 연출: 적탄과 플레이어 빔의 색/명도 차이를 유지하고, 화면 흔들림·섬광 감소 옵션 제공.

## 4. 탄막 엔진
기본 패턴을 조합하는 선언형 시스템을 구현한다. 임의 코드 실행(eval 등) 금지. 각 패턴은 발사 주기, 탄 수, 각도, 속도, 가속, 회전, 수명, 시작 지연, 반복, 조준 방식, 탄 타입을 가진다.

기본 패턴: 직선, 조준, 부채꼴, 원형, 다중 링, 나선, 역나선, 교차, 파동, 지연 가속, 정지 후 재발사, 분열, 궤도 회전, 예고 레이저, 소환체 발사. 레이저는 예고선→활성→소멸 상태를 구분한다. 실제 화면 반사/시간 정지는 기본 엔진이 안정된 후 추가한다.

```json
{
  "id": "spiral_01",
  "type": "radial",
  "intervalMs": 180,
  "count": 12,
  "speed": 110,
  "angleOffsetDeg": 0,
  "rotationPerVolleyDeg": 13,
  "durationMs": 8000,
  "bulletLifetimeMs": 7000,
  "bulletType": "orb"
}
```

스키마 검증: 알 수 없는 패턴, 음수 주기, 비정상 수치, 누락 에셋, 과도한 탄 수를 거부한다. 난이도별 상한과 최소 발사 간격을 적용한다. RNG 시드 고정으로 재현 가능한 테스트를 지원한다. 패턴 프리뷰/디버그 모드에서 보스 페이즈를 즉시 선택할 수 있도록 한다.

## 5. 스테이지 및 보스
각 스테이지는 배경, BGM, 적 웨이브 타임라인, 중간 보스(선택), 최종 보스, 페이즈 데이터로 구성한다. 페이즈 종료 조건은 HP 또는 제한시간이며 전환 시 이전 탄막 정리, 짧은 예고, 새 패턴 시작을 보장한다.

| Stage | 결계 / 보스 | 페이즈 | 전투 특징 |
|---|---|---:|---|
| 1 망각의 결계 | 폐허 도시 / 눈동자의 마녀 | 3 | 원형 링, 조준 부채꼴, 눈동자 회전탄 |
| 2 거울의 미궁 | 유리 미궁 / 환영의 마녀 | 3 | 대칭탄, 분신, 교차 레이저 |
| 3 멈춰버린 시간 | 시계탑 / 시간의 마녀 | 3 | 정지 후 가속, 톱니바퀴 회전, 시간차 탄막 |
| 4 인형들의 진혼곡 | 기괴한 극장 / 꼭두각시의 마녀 | 3 | 소환체, 실 형태 레이저, 교차 이동 |
| 5 추락한 별의 성역 | 붕괴 천상계 / 타락의 마녀 | 3 | 유성우, 거대 마법진, 복합 나선 |
| 6 종말의 밤 | 뒤집힌 도시와 폭풍 / 재앙의 마녀 | 4 | 거대 기계형 결계, 소환체, 다중 레이저, 최종 포격전 |

### Stage 1 수직 슬라이스 상세
- 0~30초: 기본 적 편대, 조작과 그레이즈 안내.
- 30~60초: 좌우 교차 편대, 조준탄.
- 60~90초: 중형 적과 원형 탄막, 보스 등장 예고.
- 보스 P1: 느린 원형 링 + 조준탄.
- P2: 회전 나선 + 부채꼴 교대.
- P3: 예고 레이저 + 다중 링, 결계 붕괴 연출.
- 페이즈당 초기 30~45초, HP와 시간 제한을 데이터화. POC에서 3~5분 내 클리어를 목표로 한다.

### 최종 보스 연출
거대한 뒤집힌 왕관, 검은 천체, 회전하는 기계 고리와 도시 잔해를 결합한 독자적 마녀. 배경 레이어와 보스 본체를 분리하고 단계별 색상·회전·부품 파괴로 변신을 구현한다. 마지막 페이즈는 탄막 회피와 포격 타이밍의 결합으로 구성하되 회피 불가능한 공격은 금지한다.

## 6. 난이도
| 파라미터 | 쉬움 | 보통 | 어려움 |
|---|---:|---:|---:|
| 탄 밀도 | 0.60 | 1.00 | 1.50 |
| 탄 속도 | 0.75 | 1.00 | 1.20 |
| 보스 HP | 0.80 | 1.00 | 1.25 |
| 초기 잔기 | 5 | 3 | 2 |
| 마력 획득 | 1.30 | 1.00 | 0.85 |

난이도는 별도 코드 복제 없이 설정과 패턴 오버라이드로 구현한다. 쉬움은 복합 패턴 일부 제거, 어려움은 추가 패턴을 허용한다. 탄 밀도와 속도를 단순 곱한 결과가 회피 불가능하지 않은지 직접 검증한다. 수치는 초기값이며 테스트 결과에 따라 조정한다.

## 7. 로컬 AI 에셋 파이프라인
기존 `local-llm-asset`의 실제 README, CLI, API, 출력 포맷을 로컬에서 확인할 수 있을 때만 연동한다. 경로를 추측하거나 없는 API를 호출하지 않는다. 접근 불가 시 독립적인 manifest/import 스크립트와 수동 복사 방식으로 진행한다. 게임 실행 중 모델 호출은 없다.

| 담당 | 역할 |
|---|---|
| Codex | 엔진, 데이터 스키마, 검증, 테스트, 연출 |
| 로컬 LLM | 세계관/대사 초안, 스테이지 JSON, 패턴 조합, 에셋 프롬프트 |
| ComfyUI | 캐릭터, 마녀, 배경, 마법진 이미지 |
| ACE-Step | 오리지널 전투 BGM |
| Stable Audio 등 | 포격, 충돌, 차지, 폭발 효과음 |

초기에는 도형과 절차적 파티클, 임시 음원 또는 무음으로 전체 게임 루프를 구현한다. GPU 작업은 코딩과 분리하고 기존 생성 도구의 큐를 활용한다. 생성 실패가 게임 빌드를 막지 않도록 fallback을 제공한다. 원본 생성물은 별도 보관하고 배포용은 최적화한다.

### 에셋 목표
- 플레이어: 전신 일러스트 1, 투명 스프라이트 1~3, 마법포/마법진 레이어.
- 보스: 6종 투명 본체, 필요 시 분리 부품과 변신 레이어.
- 배경: 6종, 스크롤 가능한 2~3개 패럴랙스 레이어(가능할 때).
- 탄/이펙트: 절차적 생성 우선, 텍스처 아틀라스 활용.
- BGM: 스테이지 6 + 보스 6 + 타이틀/엔딩 2 = 최종 14곡. 초기에는 2곡 또는 무음.
- SFX: 일반탄, 차지, 빔 발사/루프, 그레이즈, 피격, 폭발, 페이즈 전환, UI 등.
- 이미지 WebP/PNG, 음악 OGG/MP3, 짧은 효과음 OGG/WAV. 루프 지점과 볼륨 정규화 확인.

### 생성 프롬프트 기본안
**Player:** original adult magical heroine, silver lavender hair, elegant white and midnight blue combat dress, luminous arcane cannon staff, celestial motifs, full body, clean anime game sprite, isolated transparent background, readable silhouette, no text.

**Witch:** original surreal gothic cosmic witch, impossible geometry, floating mechanical rings, torn velvet and stained glass, eerie theatrical silhouette, layered 2D game boss art, isolated background, no text, no existing franchise character.

**Final boss:** colossal inverted celestial crown, shattered clockwork halos, black star core, floating fragments of a ruined city, apocalyptic storm, surreal gothic theatrical horror, original design, separable layers, strong silhouette.

**BGM:** original instrumental Japanese arcade bullet hell soundtrack, energetic melodic piano and synth leads, driving drums, orchestral gothic strings, dramatic harmonic progression, 150–175 BPM, memorable original melody, seamless loop arrangement, no vocals.

**Final BGM:** original apocalyptic gothic orchestral electronic battle music, ominous choir textures without words, pipe organ, rapid melodic piano, escalating percussion, heroic counter-melody, dramatic final phase, no existing melody.

**Beam SFX:** layered magical energy cannon, rising crystalline charge, powerful low frequency impact, sustained bright plasma resonance, short clean tail, no music. Generate charge, shot, loop and end separately.

Manifest에는 id, type, relativePath, source/model, license, generation prompt, fallback, loop 여부를 기록한다. 로컬 모델 및 생성 에셋의 상업적 사용 가능 여부는 별도 확인한다.

## 8. UI/UX
타이틀 → 난이도 선택 → 시작/연습 → 전투 → 결과 → 다음 스테이지/재도전. HUD는 잔기, 마력, 필살기, 점수, 보스 HP, 페이즈 이름, 제한시간을 표시한다. 설정은 BGM/SFX, 화면 흔들림, 섬광 감소. 전투 중 불필요한 팝업 금지. 스테이지 연습은 초기 개발에서 디버그 메뉴로 제공하고 공개 버전에서는 해금 정책을 적용할 수 있다.

## 9. 구현 순서와 사용량 관리
| 작업 창(추정) | 우선 결과 |
|---|---|
| 1 | 엔진, 입력, 탄막, 충돌, 그레이즈, 포격, 난이도, Stage 1 플레이 가능 |
| 2 | 패턴 데이터화, 프리뷰, Stage 2~6 임시 버전 |
| 3 | 6스테이지 연결, 보스 페이즈 19개, 전체 진행/결과, 기본 밸런스 |
| 4~5 | 로컬 에셋 연동, 음악, 마법진/포격 연출, UI 개선 |
| 6~8+ | 플레이 테스트, 난이도 조정, 최적화, 공개 빌드 |

이는 공식 사용량 수치가 아닌 계획용 추정이다. 실제 사용량, 에셋 생성 시간, 수정 횟수에 따라 달라진다. 첫 작업 창에서는 Stage 1 완료 전 나머지 콘텐츠 제작을 우선하지 않는다. 컨텍스트 절약을 위해 `AGENTS.md`에는 변경 금지 조건과 실행 명령만 간결하게 유지하고, 진행 상황은 `PROGRESS.md`로 관리한다. 대용량 바이너리/로그를 모델 컨텍스트에 넣지 않는다.

## 10. 테스트 및 완료 기준
- `npm install`, `npm run dev`, `npm run build`, `npm run test` 실행 경로를 제공한다. lockfile 유지.
- 단위 테스트: 충돌, 그레이즈 중복 방지, 마력 소비, 무적, 페이즈 전환, 패턴 수치 검증, 난이도 적용, RNG 재현.
- 통합 테스트: 시작→전투→클리어/게임오버→재시작, 일시정지/재개, 스테이지 이동, 저장 복구.
- 가능하면 브라우저 자동 테스트 및 스크린샷. 불가능하면 수동 테스트 항목과 미검증 상태 명시.
- 일반적인 데스크톱에서 60FPS 목표. 탄 1000/2000/4000개 스트레스 테스트로 실제 프레임 시간 측정, 기기와 결과 기록. 무조건 60FPS 보장하지 않는다.
- Stage 1 완료: 세 난이도 선택 가능, 보스 3페이즈, 포격/필살기 작동, 클리어/실패/재시작 가능, 빌드 성공, 치명적 오류 없음.
- 전체 POC 완료: 6스테이지 연속 진행, 모든 보스 페이즈와 난이도 데이터 존재, 누락 에셋 fallback, 테스트 통과.
- 공개 버전 완료: 직접 플레이를 통한 회피 가능성 및 재미 확인, 오디오/이미지 라이선스 확인, 정적 배포 빌드 검증. 실제 공개는 사용자 승인 후.

## 11. 지금 시작할 작업
1. 현재 디렉터리, Node 환경, 기존 에셋 도구 접근 가능 여부를 확인한다.
2. 신규 프로젝트와 최소 AGENTS.md/PROGRESS.md를 만든다.
3. Stage 1 수직 슬라이스를 실제 구현한다. 임시 에셋 허용.
4. 빌드/테스트 후 오류를 수정한다.
5. 여유가 있으면 Stage 2~6 데이터와 연습 모드를 추가한다.
6. 마지막에 실행 방법, 구현된 기능, 실제 테스트 결과, 미완료 항목, 다음 작업을 한국어로 보고한다.

기획 문서만 생성하고 종료하지 말 것. 단, 환경 접근이나 필수 의존성 설치가 막히면 원인을 명시하고 가능한 범위까지 진행한다.
