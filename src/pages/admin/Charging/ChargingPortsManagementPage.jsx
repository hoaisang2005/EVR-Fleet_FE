import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '@components/layout/AdminLayout/AdminLayout';
import { stationService } from '@services/station.service';
import { bookingService } from '@services/booking.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import { CHARGER_TYPE_LABELS, CHARGING_PORT_STATUS_LABELS } from '@utils/constants';

import '@pages/customer/Charging/ChargingPages.css';

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`;

const INITIAL_FORM = {
  stationId: '',
  portCode: '',
  chargerType: 'DC_FAST',
  connectorType: 'CCS2',
  maxPowerKw: '60',
  pricePerKwh: '3858',
  hourlyRate: '30000',
  idleFeePerMinute: '2000',
  status: 'AVAILABLE',
};

const ChargingPortsManagementPage = () => {
  const [stations, setStations] = useState([]);
  const [ports, setPorts] = useState([]);
  const [stationFilter, setStationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingPortId, setEditingPortId] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const loadPorts = useCallback(async () => {
    setLoading(true);
    try {
      const [stationsData, portsData] = await Promise.all([
        stationService.getStations(),
        bookingService.getAllPorts(stationFilter ? Number(stationFilter) : null, statusFilter || null),
      ]);
      setStations(Array.isArray(stationsData) ? stationsData : []);
      setPorts(Array.isArray(portsData) ? portsData : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải danh sách trụ sạc.');
    } finally {
      setLoading(false);
    }
  }, [stationFilter, statusFilter]);

  useEffect(() => {
    loadPorts();
  }, [loadPorts]);

  const openCreateForm = () => {
    setEditingPortId(null);
    setFormData({
      ...INITIAL_FORM,
      stationId: stationFilter || (stations[0]?.stationId ? String(stations[0].stationId) : ''),
    });
    setShowForm(true);
    setError(null);
  };

  const openEditForm = (port) => {
    setEditingPortId(port.portId);
    setFormData({
      stationId: String(port.station?.stationId || ''),
      portCode: port.portCode || '',
      chargerType: port.chargerType || 'DC_FAST',
      connectorType: port.connectorType || 'CCS2',
      maxPowerKw: String(port.maxPowerKw ?? 60),
      pricePerKwh: String(port.pricePerKwh ?? 3858),
      hourlyRate: String(port.hourlyRate ?? 30000),
      idleFeePerMinute: String(port.idleFeePerMinute ?? 2000),
      status: port.status || 'AVAILABLE',
    });
    setShowForm(true);
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    const payload = {
      station: formData.stationId ? { stationId: Number(formData.stationId) } : undefined,
      portCode: formData.portCode.trim().toUpperCase(),
      chargerType: formData.chargerType,
      connectorType: formData.connectorType,
      maxPowerKw: Number(formData.maxPowerKw),
      pricePerKwh: Number(formData.pricePerKwh),
      hourlyRate: Number(formData.hourlyRate),
      idleFeePerMinute: Number(formData.idleFeePerMinute),
      status: formData.status,
    };

    try {
      if (editingPortId) {
        await bookingService.updatePort(editingPortId, payload);
        setSuccess(`Đã cập nhật trụ sạc #${editingPortId}.`);
      } else {
        await bookingService.createPort(payload, Number(formData.stationId));
        setSuccess(`Đã tạo mới trụ sạc ${payload.portCode}.`);
      }
      setShowForm(false);
      loadPorts();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu trụ sạc.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (portId) => {
    setError(null);
    setSuccess(null);
    try {
      await bookingService.deletePort(portId);
      setSuccess(`Đã xóa trụ sạc #${portId}.`);
      loadPorts();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể xóa trụ sạc (có thể đang có lịch đặt).');
    }
  };

  return (
    <AdminLayout>
      <div className="evr-charging-page">
        <section className="evr-charging-hero">
          <div>
            <span className="evr-charging-hero__eyebrow">Charging Infrastructure</span>
            <h1>Quản lý trụ sạc</h1>
            <p>Cấu hình trụ sạc (AC / DC Fast / Ultra Fast), đơn giá điện (₫/kWh), phí giữ chỗ (₫/giờ) và trạng thái hoạt động tại các trạm.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={openCreateForm}>
            + Thêm trụ sạc
          </button>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        {showForm && (
          <section className="evr-charging-card">
            <h2 style={{ marginTop: 0 }}>{editingPortId ? `Chỉnh sửa trụ sạc #${editingPortId}` : 'Thêm trụ sạc mới'}</h2>
            <form onSubmit={handleSubmit} className="evr-charging-form-grid">
              <div className="evr-charging-field">
                <label htmlFor="formStationId">Trạm *</label>
                <select
                  id="formStationId"
                  value={formData.stationId}
                  onChange={(e) => setFormData((p) => ({ ...p, stationId: e.target.value }))}
                  required
                  disabled={Boolean(editingPortId)}
                >
                  <option value="">-- Chọn trạm --</option>
                  {stations.map((s) => (
                    <option key={s.stationId} value={s.stationId}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="evr-charging-field">
                <label htmlFor="portCode">Mã trụ *</label>
                <input
                  id="portCode"
                  type="text"
                  placeholder="VD: DC-03"
                  value={formData.portCode}
                  onChange={(e) => setFormData((p) => ({ ...p, portCode: e.target.value }))}
                  required
                />
              </div>
              <div className="evr-charging-field">
                <label htmlFor="chargerType">Loại sạc</label>
                <select
                  id="chargerType"
                  value={formData.chargerType}
                  onChange={(e) => setFormData((p) => ({ ...p, chargerType: e.target.value }))}
                >
                  <option value="AC_STANDARD">AC Tiêu chuẩn</option>
                  <option value="DC_FAST">DC Sạc nhanh</option>
                  <option value="DC_ULTRA_FAST">DC Siêu nhanh</option>
                </select>
              </div>
              <div className="evr-charging-field">
                <label htmlFor="connectorType">Chuẩn đầu nối</label>
                <select
                  id="connectorType"
                  value={formData.connectorType}
                  onChange={(e) => setFormData((p) => ({ ...p, connectorType: e.target.value }))}
                >
                  <option value="TYPE_2">Type 2</option>
                  <option value="CCS2">CCS2</option>
                  <option value="CHADEMO">CHAdeMO</option>
                  <option value="GB_T">GB/T</option>
                </select>
              </div>
              <div className="evr-charging-field">
                <label htmlFor="maxPowerKw">Công suất (kW)</label>
                <input
                  id="maxPowerKw"
                  type="number"
                  step="0.5"
                  min="1"
                  value={formData.maxPowerKw}
                  onChange={(e) => setFormData((p) => ({ ...p, maxPowerKw: e.target.value }))}
                  required
                />
              </div>
              <div className="evr-charging-field">
                <label htmlFor="pricePerKwh">Giá điện (₫/kWh)</label>
                <input
                  id="pricePerKwh"
                  type="number"
                  min="0"
                  value={formData.pricePerKwh}
                  onChange={(e) => setFormData((p) => ({ ...p, pricePerKwh: e.target.value }))}
                  required
                />
              </div>
              <div className="evr-charging-field">
                <label htmlFor="hourlyRate">Phí giữ chỗ (₫/giờ)</label>
                <input
                  id="hourlyRate"
                  type="number"
                  min="0"
                  value={formData.hourlyRate}
                  onChange={(e) => setFormData((p) => ({ ...p, hourlyRate: e.target.value }))}
                  required
                />
              </div>
              <div className="evr-charging-field">
                <label htmlFor="idleFeePerMinute">Phí quá giờ (₫/phút)</label>
                <input
                  id="idleFeePerMinute"
                  type="number"
                  min="0"
                  value={formData.idleFeePerMinute}
                  onChange={(e) => setFormData((p) => ({ ...p, idleFeePerMinute: e.target.value }))}
                  required
                />
              </div>
              <div className="evr-charging-field">
                <label htmlFor="portStatus">Trạng thái</label>
                <select
                  id="portStatus"
                  value={formData.status}
                  onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
                >
                  <option value="AVAILABLE">Sẵn sàng</option>
                  <option value="RESERVED">Đã đặt trước</option>
                  <option value="OCCUPIED">Đang sạc</option>
                  <option value="MAINTENANCE">Bảo trì</option>
                  <option value="OFFLINE">Ngoại tuyến</option>
                </select>
              </div>
              <div className="evr-charging-actions evr-charging-field--full">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Đang lưu...' : editingPortId ? 'Lưu cập nhật' : 'Tạo trụ sạc'}
                </button>
                <button type="button" className="btn btn-outline-secondary" onClick={() => setShowForm(false)}>
                  Hủy
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="evr-charging-card">
          <div className="evr-charging-toolbar">
            <div className="evr-charging-field">
              <label htmlFor="filterStation">Trạm</label>
              <select id="filterStation" value={stationFilter} onChange={(e) => setStationFilter(e.target.value)}>
                <option value="">Tất cả trạm</option>
                {stations.map((s) => (
                  <option key={s.stationId} value={s.stationId}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="evr-charging-field">
              <label htmlFor="filterStatus">Trạng thái</label>
              <select id="filterStatus" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">Tất cả</option>
                <option value="AVAILABLE">Sẵn sàng</option>
                <option value="RESERVED">Đã đặt trước</option>
                <option value="OCCUPIED">Đang sạc</option>
                <option value="MAINTENANCE">Bảo trì</option>
                <option value="OFFLINE">Ngoại tuyến</option>
              </select>
            </div>
          </div>
        </section>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <LoadingSpinner />
          </div>
        ) : (
          <section className="evr-charging-card">
            <div className="evr-charging-table-wrap">
              <table className="evr-charging-table">
                <thead>
                  <tr>
                    <th>Mã trụ</th>
                    <th>Trạm</th>
                    <th>Loại & Đầu nối</th>
                    <th>Công suất</th>
                    <th>Giá điện</th>
                    <th>Phí giữ chỗ</th>
                    <th>Trạng thái</th>
                    <th>Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {ports.map((port) => (
                    <tr key={port.portId}>
                      <td><strong>{port.portCode}</strong></td>
                      <td>{port.station?.name || `Trạm #${port.station?.stationId || '—'}`}</td>
                      <td>
                        {CHARGER_TYPE_LABELS[port.chargerType] || port.chargerType} ({port.connectorType})
                      </td>
                      <td>{port.maxPowerKw} kW</td>
                      <td>{formatCurrency(port.pricePerKwh)}/kWh</td>
                      <td>{formatCurrency(port.hourlyRate)}/giờ</td>
                      <td>
                        <span className={`evr-badge evr-badge--${(port.status || '').toLowerCase()}`}>
                          {CHARGING_PORT_STATUS_LABELS[port.status] || port.status}
                        </span>
                      </td>
                      <td>
                        <div className="evr-charging-actions">
                          <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => openEditForm(port)}>
                            Sửa
                          </button>
                          <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(port.portId)}>
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {ports.length === 0 && (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', color: 'var(--evr-muted)' }}>
                        Chưa có trụ sạc nào khớp bộ lọc.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </AdminLayout>
  );
};

export default ChargingPortsManagementPage;
