import asyncio
import math
import os
import time
from collections import OrderedDict
from typing import Literal

import h3
import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="HexRoute API", version="0.1.0")
origins = [s.strip() for s in os.getenv("CORS_ORIGINS", "*").split(",") if s.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=False,
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

# Optional light-use demo routing. Replace with your own OSRM for a public service.
ROAD_ENABLED = os.getenv("ROAD_ENABLED", "false").lower() == "true"
OSRM_BASE = os.getenv("OSRM_BASE", "https://routing.openstreetmap.de/routed-car").rstrip("/")
road_lock = asyncio.Lock()
last_request = 0.0
cache = OrderedDict()

class Point(BaseModel):
    lat: float = Field(ge=33, le=39)
    lng: float = Field(ge=124, le=132)

class Calculation(BaseModel):
    start: Point
    end: Point
    resolution: int = Field(default=9, ge=7, le=12)
    speed_kmh: float = Field(default=30, ge=1, le=120)
    mode: Literal["straight", "road"] = "straight"

def haversine(a: Point, b: Point) -> float:
    p1, p2 = math.radians(a.lat), math.radians(b.lat)
    dp = p2 - p1
    dl = math.radians(b.lng - a.lng)
    x = math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 6371.0088 * 2 * math.asin(math.sqrt(min(1, max(0, x))))

def h3_info(a: Point, b: Point, resolution: int) -> dict:
    start = h3.latlng_to_cell(a.lat, a.lng, resolution)
    end = h3.latlng_to_cell(b.lat, b.lng, resolution)
    try:
        steps = h3.grid_distance(start, end)
    except h3.H3BaseException:
        steps = None
    return {"start_cell": start, "end_cell": end, "grid_steps": steps}

@app.get("/api/health")
def health():
    return {"status": "ok", "road_enabled": ROAD_ENABLED}

async def get_road(a: Point, b: Point):
    global last_request
    if not ROAD_ENABLED:
        raise HTTPException(503, "도로 경로 기능이 비활성화되어 있습니다. 서버 설정 ROAD_ENABLED를 확인하세요.")
    key = tuple(round(v, 6) for v in (a.lng, a.lat, b.lng, b.lat))
    async with road_lock:
        if key in cache:
            created, result = cache[key]
            if time.monotonic() - created < 3600:
                cache.move_to_end(key)
                return result
            del cache[key]
        if time.monotonic() - last_request < 1.1:
            raise HTTPException(429, "도로 경로 요청 간격을 1초 이상 유지해 주세요.")
        last_request = time.monotonic()
        coords = f"{key[0]},{key[1]};{key[2]},{key[3]}"
        try:
            async with httpx.AsyncClient(timeout=15, headers={"User-Agent": "HexRoute-Educational-MVP/0.1"}) as client:
                response = await client.get(f"{OSRM_BASE}/route/v1/driving/{coords}", params={"overview": "full", "geometries": "geojson", "steps": "false"})
            if response.status_code == 429:
                raise HTTPException(429, "경로 제공 서버의 요청 한도에 도달했습니다.")
            data = response.json()
            if data.get("code") in ("NoRoute", "NoSegment"):
                raise HTTPException(422, "자동차 경로를 찾지 못했습니다. 도로 가까운 지점을 선택하세요.")
            response.raise_for_status()
            if data.get("code") != "Ok" or not data.get("routes"):
                raise ValueError("Invalid routing response")
            route = data["routes"][0]
            result = {"distance_km": route["distance"]/1000, "duration_min": route["duration"]/60,
                      "geometry": route["geometry"], "snapped_waypoints": [w["location"] for w in data.get("waypoints", [])]}
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
            raise HTTPException(502, "도로 경로 서버에 연결하지 못했습니다. 잠시 후 다시 시도하거나 직선거리 모드를 이용하세요.")
        cache[key] = (time.monotonic(), result)
        if len(cache) > 128:
            cache.popitem(last=False)
        return result

@app.post("/api/calculate")
async def calculate(req: Calculation):
    a, b = req.start, req.end
    straight = haversine(a, b)
    result = {**h3_info(a, b, req.resolution), "straight_km": straight, "mode": req.mode,
              "distance_km": straight, "duration_min": straight/req.speed_kmh*60,
              "geometry": {"type": "LineString", "coordinates": [[a.lng,a.lat],[b.lng,b.lat]]},
              "snapped_waypoints": []}
    if req.mode == "road":
        result.update(await get_road(a, b))
    return result
