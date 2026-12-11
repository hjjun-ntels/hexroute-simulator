# ⬡ HexRoute Simulator

> H3-based Geospatial Delivery Simulator for South Korea

![Version](https://img.shields.io/badge/version-0.1.0-087f70?style=flat-square)
![Phase](https://img.shields.io/badge/phase-01-087f70?style=flat-square)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel)
![Render](https://img.shields.io/badge/Render-46E3B7?style=flat-square&logo=render&logoColor=black)

## 1. Project Overview

HexRoute는 Uber의 H3 공간 인덱싱 기술을 활용하여 실제 대한민국 지도 위에서 배송 거리, 예상 이동 시간 및 배송 권역을 분석하기 위한 개인 사이드 프로젝트임.

쿠팡의 H3 기반 배송 영역 관리 기술에서 아이디어를 얻었으며, 향후 다중 배송지 및 차량 경로 최적화 시뮬레이터로 발전시키는 것을 목표로 함. 쿠팡의 내부 시스템이나 실제 배송 데이터를 사용하지 않는 독립적인 학습 프로젝트임.

- 개발 및 최초 배포: 2026.12.11
- 현재 버전: `v0.1.0` (Phase 1 MVP)
- 운영 형태: 개인 학습용, 무료 클라우드 호스팅

## 2. Live Demo

| Service | URL |
| --- | --- |
| Frontend (Vercel) | [HexRoute Simulator](https://hexroute-simulator.vercel.app/) |
| Backend (Render) | [FastAPI Swagger](https://hexroute-api.onrender.com/docs) |
| Health Check | [API Health](https://hexroute-api.onrender.com/api/health) |
| Source Code | [GitHub Repository](https://github.com/hjjun-ntels/hexroute-simulator) |

> Render 무료 인스턴스는 유휴 상태에서 절전 모드로 전환될 수 있으므로 최초 API 요청이 지연될 수 있음.

## 3. Features

| 기능 | 구현 상태 |
| --- | --- |
| OpenStreetMap 기반 대한민국 지도 | ✅ 구현 |
| 국내 6개 주요 지역 이동 및 지도 탐색 | ✅ 구현 |
| H3 Resolution 7~12 조절 | ✅ 구현 |
| 지도 중심 주변 H3 육각형 및 선택 셀 표시 | ✅ 구현 |
| 지도 클릭을 통한 출발지 및 도착지 지정 | ✅ 구현 |
| H3 Cell ID 및 Grid Distance 조회 | ✅ 구현 |
| Haversine 기반 직선거리 계산 | ✅ 구현 |
| 평균 이동 속도 및 예상 이동 시간 계산 | ✅ 구현 |
| OSRM 기반 실제 도로 경로 계산 | 🧪 실험 기능 (기본 비활성화) |
| 다중 배송지 및 차량 배정 | 📋 예정 |
| TSP / VRP 기반 배송 경로 최적화 | 📋 예정 |
| 배송 차량 이동 애니메이션 | 📋 예정 |

기본 테스트 지역은 인천 송도, 서울 강남, 부산 해운대, 대전, 광주, 제주로 구성함. 격자 렌더링 부하를 줄이기 위해 지도 중앙 주변 최대 169개 셀을 표시함.

## 4. Tech Stack

| Category | Technology |
| --- | --- |
| Frontend | React, JavaScript, Vite |
| Backend | Python 3.12, FastAPI, Uvicorn |
| Map | Leaflet, OpenStreetMap |
| Spatial Index | H3, h3-js |
| Distance | Haversine, H3 Grid Distance |
| Road Routing | OSRM (Optional) |
| API Documentation | Swagger UI / OpenAPI |
| Version Control | Git, GitHub |
| Deployment | Vercel, Render |

Phase 1은 DB, 회원가입, 유료 지도 API Key 없이 동작하도록 구성함.

## 5. System Architecture

```mermaid
flowchart TD
    DEV[Developer] -->|Commit / Push| GIT[GitHub Repository]
    GIT -->|Git Integration| VERCEL[Vercel - React / Vite]
    GIT -->|Git Integration| RENDER[Render - Python / FastAPI]
    USER[Web Browser] -->|HTTPS| VERCEL
    USER -->|REST API| RENDER
    USER -->|Map Tiles| OSM[OpenStreetMap]
    RENDER --> H3[H3 / Haversine Calculation]
    RENDER -. Optional .-> OSRM[OSRM Routing API]
```

Frontend와 Backend를 단일 GitHub Repository에서 관리하는 Monorepo 구조로 설계함. React는 지도 및 사용자 인터페이스를 담당하며, FastAPI는 거리와 이동 시간 계산을 처리함. Git 연동 자동 배포가 활성화되어 있으면 `main` 브랜치 변경 시 각 호스팅 서비스에서 재배포됨.

## 6. Calculation Logic

- **H3**: 위도와 경도를 고유한 Cell ID로 변환하고, 동일한 Resolution의 셀 사이 격자 이동 횟수를 계산함. 일부 셀 조합에서는 Grid Distance를 계산할 수 없어 결과가 비어 있을 수 있음.
- **Haversine**: 두 좌표 사이의 지구 표면 직선거리(대권거리)를 근사 계산함.
- **Estimated Time**: `이동 거리(km) / 평균 속도(km/h) × 60`으로 예상 이동 시간(분)을 계산함.
- **OSRM**: 선택적으로 도로망 기반 거리, 경로 및 예상 주행 시간을 조회함.

> H3 Grid Distance는 도로 이동 거리가 아님. 기본 모드의 이동 시간은 직선거리와 가정 속도를 이용한 추정값이며, 교통량·신호·주차·배송 작업 시간은 반영하지 않음. OSRM 실험 모드 역시 실시간 교통을 반영하지 않음.

## 7. Project Structure

```text
hexroute-simulator/
├── frontend/
│   ├── src/
│   │   ├── main.jsx
│   │   └── style.css
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── tests/
│   │   └── test_main.py
│   ├── .python-version
│   ├── main.py
│   └── requirements.txt
├── render.yaml
├── .gitignore
└── README.md
```

## 8. REST API

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | 서버 상태 및 도로 경로 기능 활성화 여부 확인 |
| POST | `/api/calculate` | H3 Cell ID, Grid Distance, 이동 거리 및 시간 계산 |

### Request Example

```json
{
  "start": { "lat": 37.391, "lng": 126.639 },
  "end": { "lat": 37.398, "lng": 126.650 },
  "resolution": 9,
  "speed_kmh": 30,
  "mode": "straight"
}
```

주요 응답 필드: `start_cell`, `end_cell`, `grid_steps`, `straight_km`, `distance_km`, `duration_min`, `geometry`, `mode`, `snapped_waypoints`.

API 상세 명세는 [Swagger UI](https://hexroute-api.onrender.com/docs)에서 확인할 수 있음.

## 9. Getting Started

### Requirements

- Node.js 22 LTS
- Python 3.12
- Git

```bash
git clone https://github.com/hjjun-ntels/hexroute-simulator.git
cd hexroute-simulator
```

### Backend — Windows PowerShell

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

Linux / macOS:

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend

별도의 터미널에서 프로젝트 루트 기준으로 실행함.

```bash
cd frontend
npm install
npm run dev
```

- Frontend: http://localhost:5173
- Swagger: http://localhost:8000/docs

로컬 개발 환경에서는 Vite Proxy를 통해 `/api` 요청을 Python Backend로 전달함.

### Usage

1. 지도 지역 및 H3 Resolution 선택
2. 지도에서 출발지(A)와 도착지(B)를 순서대로 선택
3. 평균 이동 속도 설정
4. 직선거리 계산 버튼 클릭
5. 이동 거리, 예상 시간 및 H3 Grid Distance 확인

### Tests

Backend 가상환경 활성화 후:

```bash
cd backend
python -m pip install pytest
python -m pytest -q
```

Frontend 디렉터리에서 `npm run build`로 빌드 확인.

## 10. Cloud Deployment

### Backend — Render

| Configuration | Value |
| --- | --- |
| Service | Web Service |
| Runtime | Python |
| Branch | `main` |
| Root Directory | `backend` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Instance Type | Free |
| Health Check Path | `/api/health` |

환경변수 권장값:

```dotenv
CORS_ORIGINS=https://hexroute-simulator.vercel.app
ROAD_ENABLED=false
```

최초 연결 테스트에서는 `CORS_ORIGINS=*`를 사용할 수 있으나, 배포 후에는 실제 Frontend 주소로 제한하는 것을 권장함. CORS는 인증이나 API 접근 제한을 대체하지 않음. 로컬 접속도 허용하려면 허용할 Origin을 쉼표로 구분하여 추가함. `render.yaml`을 이용한 Blueprint 배포도 가능하며, 수동 Web Service 생성과 중복하여 사용할 필요는 없음.

### Frontend — Vercel

| Configuration | Value |
| --- | --- |
| Framework | Vite |
| Branch | `main` |
| Root Directory | `frontend` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Plan | Hobby |

Environment Variables:

```dotenv
VITE_API_BASE_URL=https://hexroute-api.onrender.com
```

Vite 환경변수는 빌드 시 반영되므로 변경 후 재배포가 필요함.

### Deployment History

| Date | Task | Result |
| --- | --- | --- |
| 2026.12.11 | Phase 1 소스코드 작성 및 GitHub 업로드 | 완료 |
| 2026.12.11 | Render Python Backend 배포 | Swagger UI 확인 |
| 2026.12.11 | Vercel React Frontend 배포 | Production 배포 성공 (21초) |
| 2026.12.11 | 실제 지도 및 H3 격자 출력 | 배포 미리보기 확인 |

전체 API 통합 테스트, 모바일 호환성, 부하 및 보안 검증은 별도 확인 필요함.

## 11. Operating Cost

| Service | Plan | Estimated Monthly Cost |
| --- | --- | ---: |
| GitHub | Free | $0 |
| Vercel | Hobby | $0 |
| Render | Free | $0 |
| OpenStreetMap | Public Tiles (정책 범위 내) | $0 |
| **Total** | | **$0** |

무료 사용 한도 및 비상업적 이용 조건을 충족하는 경우의 예상 비용임. 실제 결제 설정이나 청구 내역을 확인한 값은 아님. 유료 인스턴스, 상업적 호스팅, 사용량 초과, 자체 OSRM 서버, DB, 개인 도메인 등을 도입할 경우 추가 비용이 발생할 수 있음.

## 12. Development Roadmap

| Phase | Description | Status |
| --- | --- | --- |
| Phase 1 | 한국 지도, H3 격자, 두 지점 거리 및 시간 계산, 무료 배포 | ✅ 배포 완료 |
| Phase 2 | 물류센터 및 다중 배송지 생성 | 📋 Planned |
| Phase 3 | 배송 차량 배정 및 H3 기반 권역 분할 | 📋 Planned |
| Phase 4 | TSP / VRP 및 OR-Tools 기반 경로 최적화 | 📋 Planned |
| Phase 5 | 차량 이동 애니메이션 | 📋 Planned |
| Phase 6 | 알고리즘 성능 비교 Dashboard | 📋 Planned |
| Phase 7 | 자체 OSRM 기반 실제 도로 경로 계산 | 📋 Planned |
| Phase 8 | Docker Compose, AWS, Ansible, CI/CD 고도화 | 📋 Planned |

향후 기능 및 단계는 개발 진행 상황에 따라 변경될 수 있음.

## 13. Optional Road Routing & Limitations

실제 도로 경로 기능은 공개 서비스에서 기본 비활성화함. 로컬에서만 소규모 실험을 진행하려면 Backend 환경변수 `ROAD_ENABLED=true` 설정 후 재실행함. 자체 OSRM 서버를 구성한 경우 `OSRM_BASE`로 서버 주소를 변경할 수 있음.

기본 외부 경로 서버는 FOSSGIS 공개 데모이며 요청 간격 제한, 1시간 메모리 캐시 및 타임아웃을 적용함. 대량 요청이나 공개 운영용으로 사용하지 않으며, 실제 개인 주소 등 민감 위치를 입력하지 않도록 주의함. 지도 타일 대량 다운로드 및 오프라인 프리페치도 금지됨.

현재 좌표 검증은 한반도 주변 사각형 범위만 검사하며 실제 행정구역이나 육지 여부를 판별하지 않음. 본 프로젝트는 실제 물류 운영을 위한 SLA, 보안 및 부하 검증을 완료한 제품이 아닌 학습용 MVP임.

## 14. References

- [H3 Documentation](https://h3geo.org/)
- [Uber H3 GitHub](https://github.com/uber/h3)
- [Leaflet](https://leafletjs.com/)
- [OpenStreetMap](https://www.openstreetmap.org/)
- [OpenStreetMap Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/)
- [OSRM](https://project-osrm.org/)
- [FOSSGIS Routing Service Policy](https://routing.openstreetmap.de/about.html)
- [Google OR-Tools](https://developers.google.com/optimization/routing)
- [FastAPI](https://fastapi.tiangolo.com/)

---

Developed as a personal project for learning Geospatial Engineering, Backend Development, and DevOps.
