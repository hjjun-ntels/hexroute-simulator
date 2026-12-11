import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import L from 'leaflet';
import {latLngToCell, gridDisk, cellToBoundary, getHexagonAreaAvg, UNITS} from 'h3-js';
import 'leaflet/dist/leaflet.css';
import './style.css';

const API = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const cities = { '인천 송도': [37.391,126.639], '서울 강남': [37.498,127.027], '부산 해운대': [35.163,129.163], '대전': [36.351,127.385], '광주': [35.160,126.851], '제주': [33.499,126.531] };
const zooms = {7:11,8:12,9:14,10:15,11:17,12:18};
const fmt = (n, digits=2) => n == null ? '—' : Number(n).toLocaleString('ko-KR',{maximumFractionDigits:digits});
const inside = p => p.lat >= 33 && p.lat <= 39 && p.lng >= 124 && p.lng <= 132;
const markerIcon = (letter, color) => L.divIcon({className:'custom-pin',html:`<span style="background:${color}">${letter}</span>`,iconSize:[32,32],iconAnchor:[16,16]});

function MapView({resolution, showGrid, city, points, route, onPick}) {
  const element = useRef(null), map = useRef(null), grid = useRef(null), overlay = useRef(null);
  const pickRef = useRef(onPick); pickRef.current = onPick;
  useEffect(() => {
    const m = L.map(element.current,{maxBounds:[[32.5,123.5],[39.5,132.5]],maxBoundsViscosity:0.8,minZoom:6,maxZoom:19,preferCanvas:true}).setView(cities['인천 송도'],14);
    map.current=m;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(m);
    grid.current=L.layerGroup().addTo(m); overlay.current=L.layerGroup().addTo(m);
    m.on('click',e=>pickRef.current({lat:e.latlng.lat,lng:e.latlng.lng}));
    const observer=new ResizeObserver(()=>m.invalidateSize()); observer.observe(element.current);
    return ()=>{observer.disconnect();m.remove();map.current=null;};
  },[]);
  useEffect(()=>{if(map.current) map.current.setView(cities[city],zooms[resolution]);},[city]);
  useEffect(()=>{if(map.current) map.current.setZoom(zooms[resolution]);},[resolution]);
  useEffect(()=>{
    const m=map.current;
    if(!m) return;
    function draw(){
      grid.current.clearLayers(); if(!showGrid) return;
      const center=m.getCenter();
      const cell=latLngToCell(center.lat,center.lng,resolution);
      // Bounded number of polygons: 169 cells around current center (k=7).
      for(const id of gridDisk(cell,7)){
        L.polygon(cellToBoundary(id),{color:'#087f70',weight:1,opacity:.7,fillColor:'#28a88d',fillOpacity:.12,interactive:false}).addTo(grid.current);
      }
    }
    draw();m.on('moveend',draw);return ()=>m.off('moveend',draw);
  },[resolution,showGrid]);
  useEffect(()=>{
    if(!overlay.current) return;
    overlay.current.clearLayers();
    points.forEach((p,i)=>{
      const color=i?'#e87834':'#1769d2';
      if(showGrid) L.polygon(cellToBoundary(latLngToCell(p.lat,p.lng,resolution)),{color,weight:3,fillOpacity:.25,interactive:false}).addTo(overlay.current);
      L.marker([p.lat,p.lng],{icon:markerIcon(i?'B':'A',color),interactive:false}).addTo(overlay.current);
    });
    if(route){
      L.geoJSON(route.geometry,{style:{color:route.mode==='road'?'#1165cf':'#e87834',weight:4,opacity:.9,dashArray:route.mode==='straight'?'7 7':undefined},interactive:false}).addTo(overlay.current);
      if(route.mode==='road') route.snapped_waypoints?.forEach(([lng,lat],i)=>{if(points[i])L.polyline([[points[i].lat,points[i].lng],[lat,lng]],{color:'#64748b',dashArray:'3 5',weight:2,interactive:false}).addTo(overlay.current);});
      const bounds=L.latLngBounds(route.geometry.coordinates.map(([lng,lat])=>[lat,lng]));
      points.forEach(p=>bounds.extend([p.lat,p.lng]));
      if(bounds.isValid())map.current.fitBounds(bounds,{padding:[45,45],maxZoom:17});
    }
  },[points,route,resolution,showGrid]);
  return <div ref={element} className="map" aria-label="한국 지도. 클릭하여 출발지와 도착지를 선택하세요."/>;
}

function App(){
  const [city,setCity]=useState('인천 송도'), [resolution,setResolution]=useState(9), [showGrid,setShowGrid]=useState(true), [speed,setSpeed]=useState(30), [points,setPoints]=useState([]), [route,setRoute]=useState(null), [error,setError]=useState(''), [busy,setBusy]=useState(false), [roadEnabled,setRoadEnabled]=useState(false), [apiState,setApiState]=useState('확인 중');
  const request=useRef(null), generation=useRef(0);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(`${API}/api/health`,{signal:controller.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{setApiState(d.status==='ok'?'연결됨':'연결 실패');setRoadEnabled(Boolean(d.road_enabled));}).catch(e=>{if(e.name!=='AbortError')setApiState('연결 실패');});
    return ()=>controller.abort();
  },[]);
  function invalidate(){generation.current++;request.current?.abort();setBusy(false);setRoute(null);setError('');}
  function pick(p){if(!inside(p)){setError('대한민국 주변 좌표 범위 내에서 선택하세요.');return;}invalidate();setPoints(prev=>prev.length===2?[p]:[...prev,p]);}
  function reset(){invalidate();setPoints([]);}
  async function calculate(mode){
    if(points.length!==2||busy)return;
    invalidate();const current=generation.current;const ctrl=new AbortController();request.current=ctrl;setBusy(true);
    const timer=setTimeout(()=>ctrl.abort(),90000);
    try{
      const response=await fetch(`${API}/api/calculate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({start:points[0],end:points[1],resolution,speed_kmh:speed,mode}),signal:ctrl.signal});
      const data=await response.json();if(!response.ok)throw Error(typeof data.detail==='string'?data.detail:`요청 오류 (${response.status})`);
      if(current===generation.current){setRoute(data);setApiState('연결됨');}
    }catch(e){if(current===generation.current)setError(e.name==='AbortError'?'요청 시간이 초과되었습니다. 다시 시도하세요.':e.message==='Failed to fetch'?'API 연결 실패. 백엔드 주소와 서버 상태를 확인하세요.':e.message);}
    finally{clearTimeout(timer);if(current===generation.current)setBusy(false);}
  }
  return <><header><div className="brand"><div className="logo">⬡</div><div><h1>HexRoute<span> / PHASE 01</span></h1><p>H3 기반 배송 경로 시뮬레이터</p></div></div><div className="status"><i className={apiState==='연결됨'?'ok':''}/> API {apiState}</div></header>
  <main><aside><section><div className="eyebrow">01 / MAP SETTINGS</div><h2>지도 설정</h2><label>테스트 지역<select value={city} onChange={e=>{reset();setCity(e.target.value);}}>{Object.keys(cities).map(c=><option key={c}>{c}</option>)}</select></label><label className="slider-label">H3 해상도 <strong>{resolution}</strong></label><input type="range" min="7" max="12" value={resolution} onChange={e=>{invalidate();setResolution(+e.target.value);}}/><div className="range-label"><span>넓은 권역 · 7</span><span>세밀한 구역 · 12</span></div><p className="muted">평균 셀 면적: {fmt(getHexagonAreaAvg(resolution,UNITS.m2),0)} m²</p><label className="check"><input type="checkbox" checked={showGrid} onChange={e=>setShowGrid(e.target.checked)}/> H3 격자 표시</label></section>
  <section><div className="eyebrow">02 / DELIVERY POINTS</div><h2>배송 지점 <button className="text-button" onClick={reset}>초기화</button></h2>{['출발지','도착지'].map((name,i)=><div className="point" key={name}><span className={'point-badge '+(i?'b':'a')}>{i?'B':'A'}</span><div><b>{name}</b><small>{points[i]?`${points[i].lat.toFixed(5)}, ${points[i].lng.toFixed(5)}`:'지도에서 선택하세요'}</small>{points[i]&&<code>{latLngToCell(points[i].lat,points[i].lng,resolution)}</code>}</div></div>)}<label className="slider-label">가정 평균 속도 <strong>{speed} km/h</strong></label><input type="range" min="5" max="100" step="5" value={speed} onChange={e=>{invalidate();setSpeed(+e.target.value);}}/><button className="primary" disabled={points.length!==2||busy} onClick={()=>calculate('straight')}>{busy?'계산 중…':'직선거리 계산'}</button><button className="secondary" disabled={points.length!==2||busy||!roadEnabled} onClick={()=>calculate('road')}>실제 도로 경로 (실험)</button><p className="muted">{roadEnabled?'도로 모드는 외부 OSRM에 선택 좌표를 전송합니다. 실시간 교통은 반영하지 않습니다.':'도로 모드는 기본 비활성화. README의 실험 설정을 참고하세요.'}</p>{error&&<div className="error" role="alert">{error}</div>}</section></aside>
  <div className="workspace"><div className="map-panel"><div className="map-top"><span><b>{city}</b> · OpenStreetMap</span><span className="map-hint">{points.length===0?'① 출발지 클릭':points.length===1?'② 도착지 클릭':'계산 버튼을 누르세요 (새 클릭은 다시 시작)'}</span></div><MapView {...{resolution,showGrid,city,points,route}} onPick={pick}/></div><section className="results"><div className="eyebrow">03 / SIMULATION RESULT</div><h2>계산 결과 <span className="mode">{route?.mode==='road'?'도로 경로':route?'직선거리':'대기 중'}</span></h2><div className="metrics"><div><small>이동 거리</small><strong>{fmt(route?.distance_km)} <em>km</em></strong></div><div><small>예상 이동 시간</small><strong>{fmt(route?.duration_min,1)} <em>분</em></strong></div><div><small>H3 격자 거리</small><strong>{fmt(route?.grid_steps,0)} <em>칸</em></strong></div></div><p className="muted">{route?.mode==='road'?`직선거리 ${fmt(route.straight_km)} km · OSRM 도로망 추정치 (실시간 교통 미반영). 점선은 도로에 보정된 위치까지의 연결선이며 거리·시간에 포함되지 않습니다.`:'직선거리 / 평균 속도로 계산한 추정 시간입니다. 실제 도로 거리 및 교통 상황과 다릅니다.'} H3 격자 거리는 도로 거리가 아니며 계산 불가 시 —로 표시합니다.</p></section></div></main><footer>HexRoute · 교육용 MVP · 지도 © OpenStreetMap contributors · H3 spatial index</footer></>;
}
createRoot(document.getElementById('root')).render(<App/>);
