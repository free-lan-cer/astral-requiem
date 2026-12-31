# astral-requiem

## ASTRAL REQUIEM · 마녀의 종언

세렌이 별의 기억을 되찾기 위해 여섯 결계를 돌파하는 세로 스크롤 탄막 슈팅 게임입니다. 세 난이도, 보스 6종과 19페이즈, 스테이지별 음악과 보스 테마, 연습 모드와 음악실을 포함합니다.

### 바로 플레이

Windows에서 [release/Astral-Requiem.html](release/Astral-Requiem.html)을 더블클릭해 Chrome에서 여세요. 게임, 글꼴, 이미지, 음악, 효과음이 한 파일에 들어 있습니다. 첫 클릭이나 키 입력 후 소리가 납니다. 인터넷, 모델, 별도 설치가 필요 없습니다. 이 파일은 로컬 빌드 산출물입니다. 소스만 받은 경우 아래의 `npm run portable`로 다시 만들 수 있습니다.

| 입력 | 동작 |
| --- | --- |
| 방향키 또는 WASD | 이동. 연습 메뉴의 좌우 키는 스테이지 변경 |
| Z | 연사. 메뉴에서는 Enter와 함께 선택에 사용 |
| Shift | 저속 이동과 집중 사격. 가운데 흰 점이 반경 3px의 피격점 |
| X | 길게 눌러 충전하고 떼면 마력 25~100을 소비해 지속 포격 |
| C | 필살기 레퀴엠. 적탄과 레이저를 지우고 잠시 무적 상태로 대형 포격 |
| Esc | 일시정지, 재개, 메뉴에서 뒤로 |

- 탄에 스치거나 적을 처치해 마력을 얻습니다. 같은 탄은 한 번만 그레이즈 점수를 줍니다. X 포격 중에도 적탄을 피하세요.
- 보스 체력을 모두 깎거나 제한시간까지 생존하면 다음 페이즈로 넘어갑니다. 일찍 격파할수록 점수가 높습니다. 마지막 보스의 핵이 금색으로 변하면 포격이 더 강해집니다.
- 중간 보스를 격파하면 필살기 한 회를 얻습니다. 다음 스테이지에 진입하면 잔기와 필살기가 한 개씩 회복됩니다. 잔기는 초기 수치 +2, 필살기는 스테이지 진입 시 최대 4회입니다. 재도전은 해당 스테이지에 처음 진입한 점수와 자원으로 시작합니다.
- 연습은 모든 스테이지와 개별 보스 페이즈에 바로 접근할 수 있습니다. 연습 점수는 최고 기록에 포함되지 않습니다. 브라우저에 설정, 난이도별 최고 점수와 도달 기록을 저장합니다. 도중 저장은 지원하지 않습니다.
- Esc, 일시정지 버튼, 창 또는 탭 전환으로 전투와 음악이 함께 멈춥니다. 일시정지 중 환경 설정을 열어도 음악은 멈춰 있고, 계속하기를 선택하면 같은 위치에서 이어집니다.

### 전투 음악

각 스테이지에서 일반전과 보스전은 별개의 곡을 한 번씩 재생합니다. 일반전에는 중간 보스와 경고 시간이 포함됩니다. 보스전은 등장부터 마지막 결계 해방까지 한 곡이 이어집니다. 페이즈마다 제한 시간을 전부 썼을 때의 길이이며, 일찍 격파하면 결과 화면으로 바로 넘어갑니다. 메뉴 대기와 일시정지 시간은 제외했습니다.

| 스테이지 | 일반전 | 보스전 | 최대 합계 |
| --- | ---: | ---: | ---: |
| 1 | 1:30 | 2:15.1 | 3:45.1 |
| 2 | 5:30 | 2:57.1 | 8:27.1 |
| 3 | 6:00 | 3:16.1 | 9:16.1 |
| 4 | 6:30 | 3:34.1 | 10:04.1 |
| 5 | 7:00 | 3:53.1 | 10:53.1 |
| 6 | 7:30 | 5:34.7 | 13:04.7 |
| 전체 | 34:00 | 21:30.2 | 55:30.2 |

타이틀과 엔딩 음악은 반복 재생합니다. 음악실에서는 전투곡을 포함한 14곡 모두 반복해서 들을 수 있습니다.

### 개발 및 테스트

확인 환경은 Windows, Node 26.15.1, npm 11.21.3입니다. 개발 도구는 최초 설치에만 네트워크를 사용합니다.

```powershell
npm install
npm run dev
npm run test
npm run balance
npm run assets:check
npm run build
npm run preview
npm run portable
```

`dist/`는 상대 경로를 사용하는 정적 웹 빌드입니다. HTTP 서버에서 사용하세요. `release/`의 단일 HTML은 파일로 직접 실행할 수 있습니다. 패키지 라이선스는 `public/THIRD_PARTY_NOTICES.txt`와 단일 HTML에 포함됩니다.

브라우저 검사는 설치된 Chrome을 별도 헤드리스 세션에서 실행합니다. 웹 빌드와 단일 파일 검사는 각 산출물을 만든 후 실행하세요.

```powershell
npm run test:browser -- dev
npm run test:browser -- build
npm run test:browser -- portable
```

개발 모드 검사는 게임 내부 타이머를 단축해 결과와 엔딩까지 확인하며 탄 1천·2천·4천 개를 측정합니다. 화면 캡처는 `.local/screens/`, 측정값은 `.local/performance.json`에 남습니다. [PROGRESS.md](PROGRESS.md)에 측정 조건과 남은 점검 항목을 기록했습니다.

### 콘텐츠 구성

- `src/data/stages.ts`에 결계, 악곡, 보스 대사와 페이즈를 정의합니다. `src/game/stages/waves.ts`의 편대 악보 한 글자는 30초입니다.
- `src/data/patterns.ts`에 난이도와 패턴을 정의하고 수치를 검증합니다. 시간은 60Hz 틱, 각도는 도, 속도는 초당 픽셀입니다. 로직은 `src/game/core/world.ts`, 그리기는 `src/game/render/`에서 담당합니다.
- `src/app/`의 React 메뉴와 HUD는 시뮬레이션에서 분리돼 있습니다. 그래픽 초기화에 실패하면 2D 캔버스를 사용하고, 전투 이미지나 소리가 누락되면 대체 텍스처 또는 무음으로 진행합니다.

### 로컬 에셋

배포용 에셋은 이미 `public/assets/`에 있습니다. 생성 과정은 개발·실행과 분리돼 있습니다. [assets-manifest.json](assets-manifest.json)에 모델명, 시드, 프롬프트, 출력 위치, 루프 여부와 오디오 측정값을 기록했습니다.

인접 폴더 `../local-llm-asset`의 설치된 Asset Forge를 실행한 상태에서 아래 명령으로 재생성할 수 있습니다. GPU를 사용하므로 새로 제작할 때만 실행하세요. 기존 모델을 사용하며 모델을 다운로드하지 않습니다.

```powershell
$python = '..\local-llm-asset\.runtime\venv\Scripts\python.exe'
& $python -B -X utf8 scripts/lore.py
& $python -B -X utf8 scripts/forge.py
npm run score:measure
& $python -B -X utf8 scripts/battle_music.py
& $python -B -X utf8 scripts/master.py
npm run assets:check
```

`scripts/recipes.py`의 생성 설정을 사용합니다. `forge.py`는 개별 ID도 받습니다. 예를 들어 `scripts/forge.py sprite/iris`는 해당 보스만 처리합니다. Asset Forge의 이미지 워크플로, 배경 제거, ACE-Step, Stable Audio와 로컬 ComfyUI 큐를 사용합니다. 원본·메타데이터는 `.local/originals/`에 보관하고, `master.py`에서 채택한 시안과 음량·반복 구간을 반영합니다. 대사 초안은 검수 후 직접 게임 데이터에 반영합니다.

모델 가중치와 생성 도구는 게임에 포함하지 않습니다. 전투용 탄·입자와 UI 선 장식은 코드로 그립니다. 생성물의 상업 이용 조건과 개별 결과물 유사성 검토는 별도 출시 점검 항목입니다.

전투곡만 갱신할 때는 다음 명령을 사용합니다. `score:measure`는 피격과 사격을 끄고 모든 페이즈를 시간 초과로 끝내 `scripts/score.json`에 60Hz 기준 프레임 수를 기록합니다. `battle_music.py`는 각 곡의 긴 원본을 `.local/score/`에 저장합니다. 개별 생성은 `road1`, `witch1`과 같은 ID를 사용하며 다른 시드는 `witch1-2`처럼 지정합니다. 채택할 번호는 `PICKS`에 기록합니다.

```powershell
$python = '..\local-llm-asset\.runtime\venv\Scripts\python.exe'
npm run score:measure
& $python -B -X utf8 scripts/battle_music.py
& $python -B -X utf8 scripts/score_export.py --publish
npm run assets:check
npm run test
npm run build
npm run portable
```

`score_export.py`는 선택한 음원에서 필요한 길이를 추출해 음량과 끝부분을 다듬고 Ogg Vorbis로 저장합니다. 압축 결과를 다시 읽어 음량, 긴 무음 구간 및 샘플 수를 검사합니다. `--publish`는 검사를 통과한 12곡을 로컬 `public/assets/bgm/`과 에셋 목록에 반영합니다.
