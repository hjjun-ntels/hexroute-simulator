# HexRoute — Phase 01

React + FastAPI + H3 기반 한국 지도 배송 시뮬레이터. 개인 학습용 MVP. 
( 쿠팡 에서 해당 알고리즘으로 최적 루트 계산한다길래 시뮬레이터 만들어봄 )


## 구현 기능
- OpenStreetMap / Leaflet 실제 지도, 국내 6개 지역 이동 및 자유 탐색
- H3 Resolution 7–12 선택, 지도 중앙 주변 격자 최대 169개 및 선택 셀 표시
- 지도에서 A/B 지점 선택, H3 ID 및 격자 거리 표시
- Haversine 직선거리와 가정 속도에 따른 이동 시간
- 선택적으로 OSRM 도로 거리/경로/예상 소요 시간 (실시간 교통 미반영)
- DB, 회원가입, 유료 API 키 불필요. 배송 차량 최적화와 다중 배송지는 다음 단계.

## 1. 로컬 실행 (Windows PowerShell)

Node.js 22 LTS, Python 3.12, Git 설치 후 프로젝트 루트에서 터미널 2개 사용.

### 터미널 1 — Backend
```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```
Linux/macOS에서는 `python3.12 -m venv .venv`, `source .venv/bin/activate`, `pip install -r requirements.txt`, `uvicorn main:app --reload --port 8000` 사용.

API 문서: http://127.0.0.1:8000/docs
상태 확인: http://127.0.0.1:8000/api/health

### 터미널 2 — Frontend
```powershell
cd frontend
npm install
npm run dev
```
http://localhost:5173 접속 (Vite 개발 서버가 `/api` 요청을 백엔드로 프록시함). 기본 포트가 사용 중이면 터미널에 표시되는 주소로 접속.

지도에서 A/B를 순서대로 선택하고 직선거리 계산 버튼 클릭. 두 지점이 이미 있으면 새 클릭은 새로운 출발지로 처리. 격자가 너무 많아지지 않도록 지도 중앙 주변만 표시하며 확대/축소 및 이동에 맞춰 다시 그림. 입력 좌표는 한반도 주변 사각형 범위 검사만 하며 실제 행정구역이나 육지 여부를 검사하지 않음.

## 2. 실제 도로 경로 (선택, 로컬 실험)
기본 비활성화. 백엔드를 종료하고 PowerShell에서:
```powershell
$env:ROAD_ENABLED="true"
.\.venv\Scripts\python.exe -m uvicorn main:app --port 8000
```
Linux/macOS: `ROAD_ENABLED=true uvicorn main:app --port 8000`.
브라우저 새로고침 후 '실제 도로 경로 (실험)' 버튼 사용.

기본 OSRM 주소는 FOSSGIS의 공개 데모이며, 소량의 비상업적 실험에만 사용. 요청 간격 1.1초 제한(단일 프로세스), 1시간 메모리 캐시, 요청 타임아웃 적용. 대규모/공개 서비스에서는 비활성 상태를 유지하거나 자체 OSRM을 설정할 것. 자체 서버를 사용할 때는 `OSRM_BASE=http://localhost:5000`처럼 `/route/v1/driving` 이전까지 입력. 선택 좌표는 외부 경로 서버에 전송되므로 실제 개인 주소 등 민감 위치를 입력하지 말 것. 차량 경로가 도로에 보정될 수 있고 실시간 교통, 주차, 배송 작업시간 미반영. 경로 서버 장애는 오류로 표시하며 직선거리로 몰래 대체하지 않음.

정책: https://routing.openstreetmap.de/about.html
지도 타일 정책: https://operations.osmfoundation.org/policies/tiles/ (대량 다운로드, 오프라인 프리페치 금지; 이용량이 커지면 다른 제공자 또는 자체 서버 사용).

## 3. GitHub 업로드
GitHub에서 빈 `hexroute-simulator` 저장소를 만든 후 프로젝트 루트에서:
```bash
git init
git add .
git commit -m "feat: initial HexRoute MVP"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/hexroute-simulator.git
git push -u origin main
```
YOUR_USERNAME을 본인 계정으로 바꿀 것. 저장소를 생성할 때 README 등을 자동 생성하지 않으면 편함. `npm install`로 생성된 package-lock.json도 커밋 권장.

## 4. Render 무료 배포 (먼저 Backend)
https://render.com/ → New → Web Service → GitHub 저장소 선택.

| 설정 | 값 |
|---|---|
| Name | hexroute-api (중복 시 다른 이름) |
| Root Directory | backend |
| Runtime | Python |
| Build Command | pip install -r requirements.txt |
| Start Command | uvicorn main:app --host 0.0.0.0 --port $PORT |
| Instance Type | Free |
| Health Check Path | /api/health |

Environment: `ROAD_ENABLED=false` (공개 데모 기본값), `CORS_ORIGINS=*` (초기 연결 테스트용). 루트에 `render.yaml`도 포함되어 있어 Blueprint를 사용하는 경우 위 설정을 대체할 수 있음. 두 방식 중 하나만 선택.
배포 후 생성된 실제 HTTPS URL 복사. `https://<실제이름>.onrender.com/api/health`에서 JSON 확인. 무료 서비스는 15분간 유휴 시 절전되며 첫 요청이 느릴 수 있음.

## 5. Vercel 무료 배포 (Frontend)
https://vercel.com/ → Add New → Project → 같은 GitHub 저장소 Import.

| 설정 | 값 |
|---|---|
| Framework Preset | Vite |
| Root Directory | frontend |
| Build Command | npm run build |
| Output Directory | dist |
| Plan | Hobby (개인 비상업적 용도) |

Environment Variables에서 `VITE_API_BASE_URL` = 4단계 Render HTTPS URL (`/api` 없이) 입력. Deploy 클릭. 변수 변경 후에는 재배포 필요.

Vercel 실제 URL을 확보한 후 Render의 `CORS_ORIGINS`를 해당 HTTPS 주소로 변경하고 재배포 권장. 로컬과 함께 쓰려면 쉼표로 구분. CORS는 접근 제어/인증 수단이 아니며, 공개 API의 악용 방지는 향후 인증/요청 제한으로 보완.

## 6. 테스트
```bash
cd backend
python -m pip install pytest
python -m pytest -q
```
프론트엔드: `cd frontend` 후 `npm run build`. 지도/두 지점/해상도/속도/초기화/오류 처리 확인. 배포 후 개발자 도구 Network 탭에서 API 호출 확인.

## 검증 상태
제작 환경에서 외부 npm/PyPI 네트워크 연결이 제한되어 전체 의존성 설치, 브라우저 통합 실행, 실제 Render/Vercel 배포는 검증하지 못했음. Python 및 JSX 문법 검사, 거리 계산의 독립 테스트 수행. 본 프로젝트는 공개 서비스 규모의 부하·보안 검증을 거치지 않은 초기 버전임.
