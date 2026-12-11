import math
from fastapi.testclient import TestClient
from main import app, Point, haversine

client = TestClient(app)

def test_zero():
    a = Point(lat=37.39, lng=126.64)
    assert haversine(a,a) == 0

def test_known_distance():
    a = Point(lat=37, lng=127)
    b = Point(lat=38, lng=127)
    assert math.isclose(haversine(a,b), 111.195, abs_tol=.01)

def test_calculate():
    r = client.post('/api/calculate', json={'start':{'lat':37.39,'lng':126.64}, 'end':{'lat':37.4,'lng':126.65}, 'resolution':9, 'speed_kmh':30})
    assert r.status_code == 200
    data = r.json()
    assert data['distance_km'] > 0
    assert math.isclose(data['duration_min'], data['distance_km']*2)
    assert data['geometry']['coordinates'][0] == [126.64,37.39]
    assert len(data['start_cell']) == 15

def test_validation():
    r = client.post('/api/calculate', json={'start':{'lat':0,'lng':0}, 'end':{'lat':37.4,'lng':126.65}})
    assert r.status_code == 422
