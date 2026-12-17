import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import MainLayout from '@components/layout/MainLayout/MainLayout';
import { stationService } from '@services/station.service';
import { bookingService } from '@services/booking.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import { CHARGER_TYPE_LABELS, CHARGING_PORT_STATUS_LABELS } from '@utils/constants';

import '@pages/customer/Charging/ChargingPages.css';

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`;

const StationChargingPortsPage = () => {
  const { id } = useParams();
  const [station, setStation] = useState(null);
  const [ports, setPorts] = useState([]);
  const [chargerTypeFilter, setChargerTypeFilter] = useState('');
  const [connectorFilter, setConnectorFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [stationsData, portsData] = await Promise.all([
          stationService.getStations(),
          bookingService.getStationPorts(id),
        ]);
        const list = Array.isArray(stationsData) ? stationsData : [];
        setStation(list.find((s) => String(s.stationId) === String(id)) || null);
        setPorts(Array.isArray(portsData) ? portsData : []);
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải danh sách trụ sạc của trạm.');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const filteredPorts = useMemo(() => {
    return ports.filter((port) => {
      if (chargerTypeFilter && port.chargerType !== chargerTypeFilter) return false;
      if (connectorFilter && port.connectorType !== connectorFilter) return false;
      return true;
    });
  }, [ports, chargerTypeFilter, connectorFilter]);

  const availableCount = useMemo(
    () => ports.filter((p) => p.status === 'AVAILABLE').length,
    [ports]
  );

  return (
    <MainLayout>
      <div className="evr-charging-page">
        <section className="evr-charging-hero">
          <div>
            <span className="evr-charging-hero__eyebrow">Trụ sạc điện tại trạm</span>
            <h1>{station?.name || `Trạm sạc #${id}`}</h1>
            <p>
              {station?.address || 'Xem tình trạng các cổng sạc thời gian thực và đặt lịch sạc (Booking) trước khi đến trạm.'}
              {station?.operatingHours ? ` • Giờ mở cửa: ${station.operatingHours}` : ''}
            </p>
          </div>
          <div className="evr-charging-actions">
            <Link to={`/bookings/create?stationId=${id}`} className="btn btn-primary">
              ⚡ Đặt lịch sạc tại trạm này
            </Link>
            <Link to="/stations" className="btn btn-outline-secondary">
              ← Danh sách trạm
            </Link>
          </div>
        </section>

        <section className="evr-charging-metrics">
          <div className="evr-charging-metric">
            <span>Tổng số trụ sạc</span>
            <strong>{ports.length}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Trụ đang sẵn sàng</span>
            <strong>{availableCount}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Đang sử dụng / Đã đặt</span>
            <strong>{ports.filter((p) => p.status === 'OCCUPIED' || p.status === 'RESERVED').length}</strong>
          </div>
        </section>

        <section className="evr-charging-toolbar">
          <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'var(--evr-text)' }}>
            Danh sách trụ sạc ({filteredPorts.length})
          </h2>
          <div className="evr-charging-toolbar__filters">
            <div className="evr-charging-field" style={{ minWidth: 180 }}>
              <select
                id="chargerType"
                aria-label="Lọc loại sạc"
                value={chargerTypeFilter}
                onChange={(e) => setChargerTypeFilter(e.target.value)}
              >
                <option value="">Tất cả loại sạc</option>
                <option value="AC_STANDARD">AC Standard</option>
                <option value="DC_FAST">DC Fast</option>
                <option value="DC_ULTRA_FAST">DC Ultra-Fast</option>
              </select>
            </div>
            <div className="evr-charging-field" style={{ minWidth: 170 }}>
              <select
                id="connectorType"
                aria-label="Lọc chuẩn đầu nối"
                value={connectorFilter}
                onChange={(e) => setConnectorFilter(e.target.value)}
              >
                <option value="">Tất cả chuẩn cổng</option>
                <option value="TYPE_2">Type 2</option>
                <option value="CCS2">CCS2</option>
                <option value="CHADEMO">CHAdeMO</option>
                <option value="GB_T">GB/T</option>
              </select>
            </div>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <LoadingSpinner />
          </div>
        ) : filteredPorts.length === 0 ? (
          <div className="evr-charging-empty">
            <h3>Không tìm thấy trụ sạc phù hợp</h3>
            <p>Thử bỏ bộ lọc hoặc chọn một trạm sạc khác trong hệ thống EVR.</p>
          </div>
        ) : (
          <section className="evr-charging-grid">
            {filteredPorts.map((port) => {
              const badgeKey = (port.status || 'AVAILABLE').toLowerCase();
              const bookable = port.status === 'AVAILABLE' || port.status === 'RESERVED';
              return (
                <article key={port.portId} className="evr-charging-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <div>
                      <strong style={{ fontSize: '1.15rem', color: 'var(--evr-text)' }}>
                        {port.portCode}{port.portName ? ` — ${port.portName}` : ''}
                      </strong>
                      <div style={{ fontSize: '0.85rem', color: 'var(--evr-muted)' }}>
                        {CHARGER_TYPE_LABELS[port.chargerType] || port.chargerType}
                      </div>
                    </div>
                    <span className={`evr-badge evr-badge--${badgeKey}`}>
                      {CHARGING_PORT_STATUS_LABELS[port.status] || port.status}
                    </span>
                  </div>

                  <div className="evr-charging-kv">
                    <span>Chuẩn cổng</span>
                    <strong>{port.connectorType}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Công suất tối đa</span>
                    <strong>{port.maxPowerKw} kW</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Phí giữ trụ</span>
                    <strong>{formatCurrency(port.hourlyRate)} / giờ</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Đơn giá điện</span>
                    <strong>{formatCurrency(port.pricePerKwh)} / kWh</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Phí quá giờ (ân hạn {port.overtimeGraceMinutes ?? 15}p)</span>
                    <strong>{formatCurrency(port.idleFeePerMinute)} / phút</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Tiền cọc trụ (tách riêng)</span>
                    <strong style={{ color: 'var(--evr-primary)' }}>{formatCurrency(port.depositAmount ?? 100000)}</strong>
                  </div>
                  {port.notes && (
                    <p style={{ margin: '8px 0 0', fontSize: '0.82rem', color: 'var(--evr-muted)' }}>{port.notes}</p>
                  )}

                  <div style={{ marginTop: 16 }}>
                    {bookable ? (
                      <Link
                        to={`/bookings/create?stationId=${id}&portId=${port.portId}`}
                        className="btn btn-primary w-100"
                      >
                        Đặt lịch sạc trụ này
                      </Link>
                    ) : (
                      <button type="button" className="btn btn-outline-secondary w-100" disabled>
                        Tạm không khả dụng
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </MainLayout>
  );
};

export default StationChargingPortsPage;
