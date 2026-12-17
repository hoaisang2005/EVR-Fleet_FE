import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { stationService } from '@services/station.service';
import MainLayout from '@components/layout/MainLayout/MainLayout';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';

import './NearbyStationsPage.css';

// Haversine formula returning exact distance in kilometers
const calculateDistanceKm = (lat1, lng1, lat2, lng2) => {
  if (
    lat1 == null ||
    lng1 == null ||
    lat2 == null ||
    lng2 == null ||
    Number.isNaN(Number(lat1)) ||
    Number.isNaN(Number(lng1)) ||
    Number.isNaN(Number(lat2)) ||
    Number.isNaN(Number(lng2))
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLng = toRad(Number(lng2) - Number(lng1));
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(Number(lat1))) *
      Math.cos(toRad(Number(lat2))) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const formatDistance = (km) => {
  if (km == null) return 'Chưa có tọa độ';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
};

const estimateDriveMinutes = (km) => {
  if (km == null) return null;
  return Math.max(2, Math.round((km / 30) * 60));
};

// Quick area presets (fallback when user denies GPS or wants to browse another area without typing lat/lng)
const QUICK_AREAS = [
  { id: 'haichau', label: 'Trung tâm Hải Châu', lat: 16.0678, lng: 108.2208 },
  { id: 'airport', label: 'Sân bay Đà Nẵng', lat: 16.0539, lng: 108.2028 },
  { id: 'thanhkhe', label: 'Quận Thanh Khê', lat: 16.0719, lng: 108.1965 },
  { id: 'sontra', label: 'Cầu Rồng / Sơn Trà', lat: 16.0611, lng: 108.2275 },
  { id: 'mykhe', label: 'Biển Mỹ Khê', lat: 16.0593, lng: 108.2465 },
];

const NearbyStationsPage = () => {
  const [allStations, setAllStations] = useState([]);
  const [loadingStations, setLoadingStations] = useState(true);
  const [locating, setLocating] = useState(false);
  const [locationSource, setLocationSource] = useState('detecting'); // detecting | gps | preset | unavailable
  const [activePresetId, setActivePresetId] = useState('');
  const [userCoords, setUserCoords] = useState(null);
  const [radiusKm, setRadiusKm] = useState('all'); // all | 5 | 10 | 20
  const [searchText, setSearchText] = useState('');
  const [geoNotice, setGeoNotice] = useState(null);
  const [error, setError] = useState(null);

  const detectCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationSource('preset');
      setActivePresetId(QUICK_AREAS[0].id);
      setUserCoords({ lat: QUICK_AREAS[0].lat, lng: QUICK_AREAS[0].lng });
      setGeoNotice('Trình duyệt không hỗ trợ GPS. Đang tự động sắp xếp theo khu vực Trung tâm Hải Châu.');
      return;
    }

    setLocating(true);
    setGeoNotice(null);
    setLocationSource('detecting');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setLocationSource('gps');
        setActivePresetId('');
        setLocating(false);
      },
      () => {
        // Fallback smoothly to Da Nang center preset instead of forcing manual lat/lng entry
        setUserCoords({ lat: QUICK_AREAS[0].lat, lng: QUICK_AREAS[0].lng });
        setLocationSource('preset');
        setActivePresetId(QUICK_AREAS[0].id);
        setGeoNotice(
          'Chưa cấp quyền định vị GPS trên trình duyệt. Hệ thống tự chọn khu vực Trung tâm Hải Châu — bạn có thể chọn nhanh khu vực khác bên dưới hoặc bật định vị lại.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
    );
  }, []);

  // Automatically fetch all stations AND auto-detect location on mount
  useEffect(() => {
    let active = true;
    setLoadingStations(true);
    stationService
      .getStations()
      .then((data) => {
        if (active) setAllStations(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Không thể tải danh sách trạm EVR.');
      })
      .finally(() => {
        if (active) setLoadingStations(false);
      });

    detectCurrentLocation();
    return () => {
      active = false;
    };
  }, [detectCurrentLocation]);

  const handleSelectPreset = (area) => {
    setUserCoords({ lat: area.lat, lng: area.lng });
    setLocationSource('preset');
    setActivePresetId(area.id);
    setGeoNotice(null);
  };

  // Rank stations automatically by Haversine distance from detected/selected location
  const rankedStations = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    const withDist = allStations.map((st) => {
      const distanceKm = userCoords
        ? calculateDistanceKm(userCoords.lat, userCoords.lng, st.latitude, st.longitude)
        : null;
      return { ...st, distanceKm };
    });

    withDist.sort((a, b) => {
      if (a.distanceKm == null && b.distanceKm == null) return 0;
      if (a.distanceKm == null) return 1;
      if (b.distanceKm == null) return -1;
      return a.distanceKm - b.distanceKm;
    });

    return withDist.filter((st) => {
      if (keyword) {
        const hay = `${st.name || ''} ${st.address || ''}`.toLowerCase();
        if (!hay.includes(keyword)) return false;
      }
      if (radiusKm !== 'all' && st.distanceKm != null) {
        return st.distanceKm <= Number(radiusKm);
      }
      return true;
    });
  }, [allStations, userCoords, radiusKm, searchText]);

  const nearestOverall = useMemo(() => {
    if (!allStations.length || !userCoords) return null;
    const sorted = [...allStations]
      .map((st) => ({
        ...st,
        distanceKm: calculateDistanceKm(userCoords.lat, userCoords.lng, st.latitude, st.longitude),
      }))
      .filter((st) => st.distanceKm != null)
      .sort((a, b) => a.distanceKm - b.distanceKm);
    return sorted[0] || null;
  }, [allStations, userCoords]);

  const activeAreaLabel = useMemo(() => {
    if (locationSource === 'gps') return 'Vị trí hiện tại của bạn (GPS tự động)';
    if (locationSource === 'detecting') return 'Đang tự động xác định vị trí...';
    const preset = QUICK_AREAS.find((a) => a.id === activePresetId);
    return preset ? `Khu vực: ${preset.label}` : 'Tất cả trạm EVR';
  }, [locationSource, activePresetId]);

  return (
    <MainLayout>
      <div className="nearby-stations-page">
        <div className="nearby-stations-page__container">
          <section className="nearby-stations-page__hero">
            <div>
              <span className="nearby-stations-page__eyebrow">Tự động định vị trạm EVR</span>
              <h1>Trạm sạc & thuê xe gần bạn nhất</h1>
              <p>
                Hệ thống tự động xác định vị trí và sắp xếp các trạm EVR theo khoảng cách gần nhất — không cần nhập tọa độ thủ công.
              </p>
            </div>
            <div className="nearby-stations-page__hero-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={detectCurrentLocation}
                disabled={locating}
              >
                {locating ? 'Đang định vị...' : '📍 Dò lại vị trí của tôi'}
              </button>
              <Link to="/stations" className="btn btn-outline-secondary">
                Tất cả trạm
              </Link>
            </div>
          </section>

          {/* Compact Location & Filter Bar */}
          <section className="nearby-stations-page__controls">
            <div className="nearby-stations-page__status-row">
              <div className="nearby-stations-page__location-pill">
                <span className={`nearby-dot nearby-dot--${locationSource}`} />
                <span>{activeAreaLabel}</span>
                {nearestOverall && (
                  <strong className="nearby-nearest-hint">
                    • Gần nhất: {nearestOverall.name} ({formatDistance(nearestOverall.distanceKm)})
                  </strong>
                )}
              </div>

              <div className="nearby-stations-page__filter-inputs">
                <input
                  type="text"
                  className="nearby-input"
                  placeholder="Tìm tên trạm, đường, quận..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
                <select
                  className="nearby-select"
                  aria-label="Phạm vi khoảng cách"
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(e.target.value)}
                >
                  <option value="all">Tất cả (xếp gần nhất trước)</option>
                  <option value="5">Trong bán kính 5 km</option>
                  <option value="10">Trong bán kính 10 km</option>
                  <option value="20">Trong bán kính 20 km</option>
                </select>
              </div>
            </div>

            <div className="nearby-stations-page__presets">
              <span className="nearby-presets-label">Hoặc chọn nhanh khu vực:</span>
              {QUICK_AREAS.map((area) => (
                <button
                  key={area.id}
                  type="button"
                  className={`nearby-preset-btn ${activePresetId === area.id ? 'nearby-preset-btn--active' : ''}`}
                  onClick={() => handleSelectPreset(area)}
                >
                  {area.label}
                </button>
              ))}
            </div>
          </section>

          {geoNotice && <div className="nearby-notice">{geoNotice}</div>}
          <ErrorMessage message={error} onDismiss={() => setError(null)} />

          {loadingStations ? (
            <div className="nearby-stations-page__loading">
              <LoadingSpinner />
              <p>Đang tải và sắp xếp các trạm gần nhất...</p>
            </div>
          ) : rankedStations.length === 0 ? (
            <div className="nearby-stations-page__empty">
              <h3>Không có trạm nào trong bán kính {radiusKm} km</h3>
              <p>
                {nearestOverall
                  ? `Trạm EVR gần vị trí hiện tại nhất là ${nearestOverall.name} (cách ${formatDistance(nearestOverall.distanceKm)}).`
                  : 'Thử mở rộng phạm vi tìm kiếm hoặc xóa từ khóa lọc.'}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setRadiusKm('all');
                  setSearchText('');
                }}
              >
                Hiển thị tất cả trạm theo thứ tự gần nhất
              </button>
            </div>
          ) : (
            <section className="nearby-stations-grid">
              {rankedStations.map((station, idx) => {
                const isClosest = idx === 0 && station.distanceKm != null;
                const driveMin = estimateDriveMinutes(station.distanceKm);
                const mapsUrl =
                  station.latitude != null && station.longitude != null
                    ? `https://www.google.com/maps/dir/?api=1&destination=${station.latitude},${station.longitude}`
                    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(station.address || station.name)}`;

                return (
                  <article
                    key={station.stationId}
                    className={`nearby-station-card ${isClosest ? 'nearby-station-card--closest' : ''}`}
                  >
                    <div className="nearby-station-card__head">
                      <div>
                        <div className="nearby-station-card__tags">
                          {isClosest && <span className="nearby-tag nearby-tag--best">★ Gần bạn nhất</span>}
                          {station.distanceKm != null && (
                            <span className="nearby-tag nearby-tag--dist">
                              📍 {formatDistance(station.distanceKm)}
                              {driveMin ? ` (~${driveMin} phút)` : ''}
                            </span>
                          )}
                        </div>
                        <h3>{station.name || 'Trạm EVR'}</h3>
                      </div>
                      <span className="nearby-slot-badge">
                        {station.availableSlots ?? 0} / {station.totalSlots ?? 0} trụ trống
                      </span>
                    </div>

                    <div className="nearby-station-card__body">
                      <div className="nearby-kv">
                        <span>Địa chỉ</span>
                        <strong>{station.address || 'Chưa cập nhật'}</strong>
                      </div>
                      <div className="nearby-kv">
                        <span>Giờ mở cửa</span>
                        <strong>{station.operatingHours || '24/7'}</strong>
                      </div>
                      <div className="nearby-kv">
                        <span>Hotline</span>
                        <strong>{station.contactNumber || '—'}</strong>
                      </div>
                    </div>

                    <div className="nearby-station-card__actions">
                      <Link
                        to={`/stations/${station.stationId}/charging-ports`}
                        className="btn btn-primary btn-sm"
                      >
                        ⚡ Xem trụ sạc
                      </Link>
                      <Link
                        to={`/vehicles/available?stationId=${station.stationId}`}
                        className="btn btn-outline-primary btn-sm"
                      >
                        Xem xe thuê
                      </Link>
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline-secondary btn-sm"
                      >
                        Chỉ đường
                      </a>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </div>
      </div>
    </MainLayout>
  );
};

export default NearbyStationsPage;
