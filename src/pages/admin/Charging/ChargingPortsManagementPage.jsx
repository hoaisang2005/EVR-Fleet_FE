import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@contexts/AuthContext';
import AdminLayout from '@components/layout/AdminLayout/AdminLayout';
import { stationService } from '@services/station.service';
import { bookingService } from '@services/booking.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import { CHARGER_TYPE_LABELS, CHARGING_PORT_STATUS_LABELS } from '@utils/constants';

import '@pages/customer/Charging/ChargingPages.css';

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`;

const formatDateTime = (raw) => {
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.valueOf())
    ? raw
    : d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const INITIAL_FORM = {
  stationId: '',
  portCode: '',
  portName: '',
  chargerType: 'DC_FAST',
  connectorType: 'CCS2',
  maxPowerKw: '60',
  pricePerKwh: '3858',
  hourlyRate: '30000',
  idleFeePerMinute: '2000',
  depositAmount: '100000',
  overtimeGraceMinutes: '15',
  lateArrivalFeePerMinute: '2000',
  status: 'AVAILABLE',
  notes: '',
};

const ChargingPortsManagementPage = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('ports');
  const [stations, setStations] = useState([]);
  const [ports, setPorts] = useState([]);
  const [policy, setPolicy] = useState(null);
  const [violations, setViolations] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [stationFilter, setStationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingPortId, setEditingPortId] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);

  // Exception refund form
  const [refundForm, setRefundForm] = useState({ bookingId: '', refundAmount: '', reason: '' });
  const [restrictionNotes, setRestrictionNotes] = useState({});

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [stationsData, portsData, policyData, violData, auditData] = await Promise.all([
        stationService.getStations(),
        bookingService.getAllPorts(stationFilter ? Number(stationFilter) : null, statusFilter || null),
        bookingService.getChargingPolicy(),
        bookingService.adminGetChargingViolations(),
        bookingService.adminGetChargingAuditLogs(),
      ]);
      setStations(Array.isArray(stationsData) ? stationsData : []);
      setPorts(Array.isArray(portsData) ? portsData : []);
      setPolicy(policyData || null);
      setViolations(Array.isArray(violData) ? violData : []);
      setAuditLogs(Array.isArray(auditData) ? auditData : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải dữ liệu quản trị trạm sạc.');
    } finally {
      setLoading(false);
    }
  }, [stationFilter, statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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
      portName: port.portName || '',
      chargerType: port.chargerType || 'DC_FAST',
      connectorType: port.connectorType || 'CCS2',
      maxPowerKw: String(port.maxPowerKw ?? 60),
      pricePerKwh: String(port.pricePerKwh ?? 3858),
      hourlyRate: String(port.hourlyRate ?? 30000),
      idleFeePerMinute: String(port.idleFeePerMinute ?? 2000),
      depositAmount: String(port.depositAmount ?? 100000),
      overtimeGraceMinutes: String(port.overtimeGraceMinutes ?? 15),
      lateArrivalFeePerMinute: String(port.lateArrivalFeePerMinute ?? 2000),
      status: port.status || 'AVAILABLE',
      notes: port.notes || '',
    });
    setShowForm(true);
    setError(null);
  };

  const handlePortSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    const payload = {
      station: formData.stationId ? { stationId: Number(formData.stationId) } : undefined,
      portCode: formData.portCode.trim().toUpperCase(),
      portName: formData.portName.trim() || `Trụ ${formData.portCode.trim().toUpperCase()}`,
      chargerType: formData.chargerType,
      connectorType: formData.connectorType,
      maxPowerKw: Number(formData.maxPowerKw),
      pricePerKwh: Number(formData.pricePerKwh),
      hourlyRate: Number(formData.hourlyRate),
      idleFeePerMinute: Number(formData.idleFeePerMinute),
      depositAmount: Number(formData.depositAmount),
      overtimeGraceMinutes: Number(formData.overtimeGraceMinutes),
      lateArrivalFeePerMinute: Number(formData.lateArrivalFeePerMinute),
      status: formData.status,
      notes: formData.notes.trim() || null,
    };

    try {
      if (editingPortId) {
        await bookingService.updatePort(editingPortId, payload);
        setSuccess(`Đã cập nhật cấu hình trụ sạc ${payload.portCode}.`);
      } else {
        await bookingService.createPort(payload, Number(formData.stationId));
        setSuccess(`Đã tạo mới trụ sạc ${payload.portCode}.`);
      }
      setShowForm(false);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu cấu hình trụ sạc.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePort = async (portId) => {
    setError(null);
    setSuccess(null);
    try {
      await bookingService.deletePort(portId);
      setSuccess(`Đã xóa trụ sạc #${portId}.`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể xóa trụ sạc (có thể đang có lịch đặt).');
    }
  };

  const handleSavePolicy = async (e) => {
    e.preventDefault();
    if (!policy) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await bookingService.adminUpdateChargingPolicy(user?.userId, {
        ...policy,
        reason: 'Cập nhật chính sách trạm sạc từ trang quản trị Admin',
      });
      setSuccess('Đã lưu chính sách trạm sạc vào database thành công (áp dụng cho các đăng ký mới, giữ nguyên snapshot cho đăng ký cũ).');
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu chính sách.');
    } finally {
      setSaving(false);
    }
  };

  const handleRestrictionDecision = async (targetUserId, action) => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const reason = restrictionNotes[targetUserId] || (action === 'RESTORE' ? 'Admin mở lại quyền đăng ký trạm sạc' : 'Admin khóa hẳn quyền đăng ký trạm sạc');
      await bookingService.adminUpdateCustomerRestriction(user?.userId, targetUserId, action, reason);
      setSuccess(
        action === 'RESTORE'
          ? `Đã mở lại quyền đăng ký trạm sạc cho User #${targetUserId}.`
          : `Đã khóa hẳn quyền đăng ký trạm sạc cho User #${targetUserId} (không khóa tài khoản đăng nhập).`
      );
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể cập nhật quyền đăng ký của khách hàng.');
    } finally {
      setSaving(false);
    }
  };

  const handleExceptionRefundSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await bookingService.adminResolveExceptionRefund(user?.userId, Number(refundForm.bookingId), {
        refundAmount: Number(refundForm.refundAmount || 0),
        reason: refundForm.reason,
      });
      setSuccess(`Đã duyệt hoàn cọc ngoại lệ / xác minh cho đăng ký #${refundForm.bookingId}.`);
      setRefundForm({ bookingId: '', refundAmount: '', reason: '' });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể duyệt hoàn cọc ngoại lệ.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout>
      <div className="evr-charging-page">
        <section className="evr-charging-hero">
          <div>
            <span className="evr-charging-hero__eyebrow">Charging Governance & Configuration</span>
            <h1>Quản trị trạm sạc, chính sách & vi phạm</h1>
            <p>
              Cấu hình giá & tiền cọc riêng cho từng trụ sạc, chính sách giữ slot/ân hạn/hoàn cọc trong DB, xét duyệt tài khoản vi phạm No-show và theo dõi nhật ký kiểm toán.
            </p>
          </div>
          {activeTab === 'ports' && (
            <button type="button" className="btn btn-primary" onClick={openCreateForm}>
              + Thêm trụ sạc
            </button>
          )}
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        <div className="evr-charging-tabs">
          <button type="button" className={`evr-charging-tab ${activeTab === 'ports' ? 'evr-charging-tab--active' : ''}`} onClick={() => setActiveTab('ports')}>
            Cấu hình trụ sạc ({ports.length})
          </button>
          <button type="button" className={`evr-charging-tab ${activeTab === 'policy' ? 'evr-charging-tab--active' : ''}`} onClick={() => setActiveTab('policy')}>
            Chính sách trạm sạc (DB)
          </button>
          <button type="button" className={`evr-charging-tab ${activeTab === 'violations' ? 'evr-charging-tab--active' : ''}`} onClick={() => setActiveTab('violations')}>
            Vi phạm & Quyền đăng ký ({violations.length})
          </button>
          <button type="button" className={`evr-charging-tab ${activeTab === 'audit' ? 'evr-charging-tab--active' : ''}`} onClick={() => setActiveTab('audit')}>
            Hoàn cọc ngoại lệ & Nhật ký ({auditLogs.length})
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <LoadingSpinner />
          </div>
        ) : (
          <>
            {/* TAB 1: PORTS CONFIG */}
            {activeTab === 'ports' && (
              <>
                {showForm && (
                  <section className="evr-charging-card">
                    <h2 style={{ marginTop: 0 }}>{editingPortId ? `Chỉnh sửa trụ sạc #${editingPortId}` : 'Thêm trụ sạc mới'}</h2>
                    <form onSubmit={handlePortSubmit} className="evr-charging-form-grid evr-charging-form-grid--3">
                      <div className="evr-charging-field">
                        <label>Trạm *</label>
                        <select
                          value={formData.stationId}
                          onChange={(e) => setFormData((p) => ({ ...p, stationId: e.target.value }))}
                          required
                          disabled={Boolean(editingPortId)}
                        >
                          <option value="">-- Chọn trạm --</option>
                          {stations.map((s) => (
                            <option key={s.stationId} value={s.stationId}>{s.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="evr-charging-field">
                        <label>Mã trụ *</label>
                        <input type="text" value={formData.portCode} onChange={(e) => setFormData((p) => ({ ...p, portCode: e.target.value }))} required />
                      </div>
                      <div className="evr-charging-field">
                        <label>Tên trụ *</label>
                        <input type="text" value={formData.portName} onChange={(e) => setFormData((p) => ({ ...p, portName: e.target.value }))} required />
                      </div>
                      <div className="evr-charging-field">
                        <label>Loại sạc</label>
                        <select value={formData.chargerType} onChange={(e) => setFormData((p) => ({ ...p, chargerType: e.target.value }))}>
                          <option value="AC_STANDARD">AC Standard</option>
                          <option value="DC_FAST">DC Fast</option>
                          <option value="DC_ULTRA_FAST">DC Ultra-Fast</option>
                        </select>
                      </div>
                      <div className="evr-charging-field">
                        <label>Chuẩn cổng</label>
                        <select value={formData.connectorType} onChange={(e) => setFormData((p) => ({ ...p, connectorType: e.target.value }))}>
                          <option value="TYPE_2">Type 2</option>
                          <option value="CCS2">CCS2</option>
                          <option value="CHADEMO">CHAdeMO</option>
                          <option value="GB_T">GB/T</option>
                        </select>
                      </div>
                      <div className="evr-charging-field">
                        <label>Công suất tối đa (kW)</label>
                        <input type="number" step="0.5" min="1" value={formData.maxPowerKw} onChange={(e) => setFormData((p) => ({ ...p, maxPowerKw: e.target.value }))} required />
                      </div>
                      <div className="evr-charging-field">
                        <label>Phí giữ trụ (₫/giờ)</label>
                        <input type="number" min="0" value={formData.hourlyRate} onChange={(e) => setFormData((p) => ({ ...p, hourlyRate: e.target.value }))} required />
                      </div>
                      <div className="evr-charging-field">
                        <label>Đơn giá điện (₫/kWh)</label>
                        <input type="number" min="0" value={formData.pricePerKwh} onChange={(e) => setFormData((p) => ({ ...p, pricePerKwh: e.target.value }))} required />
                      </div>
                      <div className="evr-charging-field">
                        <label>Phí quá giờ (₫/phút)</label>
                        <input type="number" min="0" value={formData.idleFeePerMinute} onChange={(e) => setFormData((p) => ({ ...p, idleFeePerMinute: e.target.value }))} required />
                      </div>
                      <div className="evr-charging-field">
                        <label>Tiền cọc riêng trụ (₫) *</label>
                        <input type="number" min="0" value={formData.depositAmount} onChange={(e) => setFormData((p) => ({ ...p, depositAmount: e.target.value }))} required />
                      </div>
                      <div className="evr-charging-field">
                        <label>Khấu trừ đến muộn riêng (₫/phút)</label>
                        <input type="number" min="0" value={formData.lateArrivalFeePerMinute} onChange={(e) => setFormData((p) => ({ ...p, lateArrivalFeePerMinute: e.target.value }))} required />
                      </div>
                      <div className="evr-charging-field">
                        <label>Ân hạn quá giờ (phút)</label>
                        <input type="number" min="0" value={formData.overtimeGraceMinutes} onChange={(e) => setFormData((p) => ({ ...p, overtimeGraceMinutes: e.target.value }))} required />
                      </div>
                      <div className="evr-charging-field">
                        <label>Trạng thái hoạt động</label>
                        <select value={formData.status} onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}>
                          <option value="AVAILABLE">Sẵn sàng</option>
                          <option value="RESERVED">Đã được đăng ký</option>
                          <option value="OCCUPIED">Đang sử dụng</option>
                          <option value="MAINTENANCE">Đang bảo trì</option>
                          <option value="REPAIRING">Đang sửa chữa</option>
                          <option value="SUSPENDED">Tạm ngừng hoạt động</option>
                        </select>
                      </div>
                      <div className="evr-charging-field evr-charging-field--full">
                        <label>Ghi chú trụ</label>
                        <input type="text" value={formData.notes} onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))} />
                      </div>
                      <div className="evr-charging-actions evr-charging-field--full">
                        <button type="submit" className="btn btn-primary" disabled={saving}>
                          {saving ? 'Đang lưu...' : editingPortId ? 'Lưu cập nhật' : 'Tạo trụ sạc'}
                        </button>
                        <button type="button" className="btn btn-outline-secondary" onClick={() => setShowForm(false)}>Hủy</button>
                      </div>
                    </form>
                  </section>
                )}

                <section className="evr-charging-card">
                  <div className="evr-charging-card__head">
                    <h2>Danh sách trụ sạc ({ports.length})</h2>
                    <div className="evr-charging-toolbar__filters">
                      <div className="evr-charging-field" style={{ minWidth: 185 }}>
                        <select aria-label="Lọc theo trạm" value={stationFilter} onChange={(e) => setStationFilter(e.target.value)}>
                          <option value="">Tất cả trạm</option>
                          {stations.map((s) => (
                            <option key={s.stationId} value={s.stationId}>{s.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="evr-charging-field" style={{ minWidth: 185 }}>
                        <select aria-label="Lọc trạng thái trụ" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                          <option value="">Tất cả trạng thái</option>
                          <option value="AVAILABLE">Sẵn sàng</option>
                          <option value="RESERVED">Đã được đăng ký</option>
                          <option value="OCCUPIED">Đang sử dụng</option>
                          <option value="MAINTENANCE">Đang bảo trì</option>
                          <option value="REPAIRING">Đang sửa chữa</option>
                          <option value="SUSPENDED">Tạm ngừng hoạt động</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="evr-charging-table-wrap">
                    <table className="evr-charging-table">
                      <thead>
                        <tr>
                          <th>Mã & Tên trụ</th>
                          <th>Trạm</th>
                          <th>Loại / Cổng / kW</th>
                          <th>Giữ trụ / Điện</th>
                          <th>Tiền cọc trụ</th>
                          <th>Quá giờ / Muộn</th>
                          <th>Trạng thái</th>
                          <th>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ports.map((port) => (
                          <tr key={port.portId}>
                            <td>
                              <strong>{port.portCode}</strong>
                              <div style={{ fontSize: '0.8rem', color: 'var(--evr-muted)' }}>{port.portName || '—'}</div>
                            </td>
                            <td>{port.station?.name || '—'}</td>
                            <td>{CHARGER_TYPE_LABELS[port.chargerType] || port.chargerType} • {port.connectorType} • {port.maxPowerKw} kW</td>
                            <td>{formatCurrency(port.hourlyRate)}/h<br /><small>{formatCurrency(port.pricePerKwh)}/kWh</small></td>
                            <td><strong style={{ color: 'var(--evr-primary)' }}>{formatCurrency(port.depositAmount)}</strong></td>
                            <td>{formatCurrency(port.idleFeePerMinute)}/p ({port.overtimeGraceMinutes ?? 15}p)<br /><small>Muộn: {formatCurrency(port.lateArrivalFeePerMinute)}/p</small></td>
                            <td>
                              <span className={`evr-badge evr-badge--${(port.status || '').toLowerCase()}`}>
                                {CHARGING_PORT_STATUS_LABELS[port.status] || port.status}
                              </span>
                            </td>
                            <td>
                              <div className="evr-charging-actions">
                                <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => openEditForm(port)}>Sửa</button>
                                <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleDeletePort(port.portId)}>Xóa</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}

            {/* TAB 2: POLICY CONFIG IN DB */}
            {activeTab === 'policy' && policy && (
              <section className="evr-charging-card">
                <h2 style={{ marginTop: 0 }}>Cấu hình chính sách trạm sạc (lưu trong DB)</h2>
                <form onSubmit={handleSavePolicy} className="evr-charging-form-grid evr-charging-form-grid--3">
                  <div className="evr-charging-field">
                    <label>Giữ slot tạm (phút)</label>
                    <input type="number" value={policy.slotHoldMinutes} onChange={(e) => setPolicy((p) => ({ ...p, slotHoldMinutes: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Hiệu suất sạc mô phỏng (0.5 – 1.0)</label>
                    <input type="number" step="0.01" value={policy.chargingEfficiency} onChange={(e) => setPolicy((p) => ({ ...p, chargingEfficiency: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Ngưỡng pin hiện tại tối đa (%)</label>
                    <input type="number" value={policy.maxCurrentBatteryPercent} onChange={(e) => setPolicy((p) => ({ ...p, maxCurrentBatteryPercent: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Cộng thêm thời lượng tối đa (phút)</label>
                    <input type="number" value={policy.maxDurationBufferMinutes} onChange={(e) => setPolicy((p) => ({ ...p, maxDurationBufferMinutes: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Ân hạn quá giờ mặc định (phút)</label>
                    <input type="number" value={policy.defaultOvertimeGraceMinutes} onChange={(e) => setPolicy((p) => ({ ...p, defaultOvertimeGraceMinutes: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Ân hạn đến muộn (phút)</label>
                    <input type="number" value={policy.lateArrivalGraceMinutes} onChange={(e) => setPolicy((p) => ({ ...p, lateArrivalGraceMinutes: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Thời gian chờ tính No-show (phút)</label>
                    <input type="number" value={policy.noShowGraceMinutes} onChange={(e) => setPolicy((p) => ({ ...p, noShowGraceMinutes: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Khấu trừ đến muộn mặc định (₫/phút)</label>
                    <input type="number" value={policy.defaultLateArrivalFeePerMinute} onChange={(e) => setPolicy((p) => ({ ...p, defaultLateArrivalFeePerMinute: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Hủy hoàn 100% trước (phút)</label>
                    <input type="number" value={policy.fullRefundBeforeMinutes} onChange={(e) => setPolicy((p) => ({ ...p, fullRefundBeforeMinutes: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Hủy hoàn một phần trước (phút)</label>
                    <input type="number" value={policy.partialRefundBeforeMinutes} onChange={(e) => setPolicy((p) => ({ ...p, partialRefundBeforeMinutes: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Tỷ lệ hoàn một phần (0–1)</label>
                    <input type="number" step="0.05" value={policy.partialRefundRate} onChange={(e) => setPolicy((p) => ({ ...p, partialRefundRate: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Ngưỡng No-show tạm khóa quyền</label>
                    <input type="number" value={policy.violationSuspensionThreshold} onChange={(e) => setPolicy((p) => ({ ...p, violationSuspensionThreshold: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Tiền cọc tối thiểu cho phép (₫)</label>
                    <input type="number" value={policy.minDepositAmount} onChange={(e) => setPolicy((p) => ({ ...p, minDepositAmount: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field">
                    <label>Tiền cọc tối đa cho phép (₫)</label>
                    <input type="number" value={policy.maxDepositAmount} onChange={(e) => setPolicy((p) => ({ ...p, maxDepositAmount: Number(e.target.value) }))} />
                  </div>
                  <div className="evr-charging-field--full">
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {saving ? 'Đang lưu...' : 'Lưu chính sách trạm sạc'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* TAB 3: VIOLATIONS & RESTRICTIONS */}
            {activeTab === 'violations' && (
              <section className="evr-charging-card">
                <h2 style={{ marginTop: 0 }}>Quản lý vi phạm & quyền đăng ký trạm sạc</h2>
                <p style={{ color: 'var(--evr-muted)', marginTop: 0 }}>
                  Khi Customer vi phạm No-show lần 3, hệ thống chỉ tạm khóa quyền đăng ký trạm sạc (không khóa tài khoản đăng nhập). Admin quyết định mở lại hoặc khóa hẳn quyền đăng ký.
                </p>
                <div className="evr-charging-table-wrap">
                  <table className="evr-charging-table">
                    <thead>
                      <tr>
                        <th>Khách hàng</th>
                        <th>TK đăng nhập</th>
                        <th>Số lần vi phạm</th>
                        <th>Trạng thái quyền sạc</th>
                        <th>Ghi chú & Quyết định Admin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {violations.map((v) => (
                        <tr key={v.userId}>
                          <td>
                            <strong>{v.name}</strong>
                            <div style={{ fontSize: '0.8rem', color: 'var(--evr-muted)' }}>{v.email}</div>
                          </td>
                          <td><span className="evr-badge evr-badge--available">{v.loginStatus}</span></td>
                          <td><strong>{v.chargingViolationCount}</strong></td>
                          <td>
                            <span className={`evr-badge ${v.chargingBookingRestricted ? 'evr-badge--no_show' : 'evr-badge--pending'}`}>
                              {v.chargingRestrictionStatus || 'NONE'}
                            </span>
                            {v.chargingRestrictionReason && (
                              <div style={{ fontSize: '0.78rem', color: 'var(--evr-muted)', marginTop: 4 }}>{v.chargingRestrictionReason}</div>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              <input
                                type="text"
                                placeholder="Lý do quyết định..."
                                value={restrictionNotes[v.userId] || ''}
                                onChange={(e) => setRestrictionNotes((p) => ({ ...p, [v.userId]: e.target.value }))}
                                style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--evr-input-border)' }}
                              />
                              <div className="evr-charging-actions">
                                <button
                                  type="button"
                                  className="btn btn-success btn-sm"
                                  disabled={saving}
                                  onClick={() => handleRestrictionDecision(v.userId, 'RESTORE')}
                                >
                                  Mở lại quyền đăng ký
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm"
                                  disabled={saving}
                                  onClick={() => handleRestrictionDecision(v.userId, 'PERMANENT_BLOCK')}
                                >
                                  Khóa hẳn quyền sạc
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {violations.length === 0 && (
                        <tr>
                          <td colSpan="5" style={{ textAlign: 'center', color: 'var(--evr-muted)' }}>
                            Chưa có khách hàng nào vi phạm chính sách trạm sạc.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* TAB 4: EXCEPTION REFUNDS & AUDIT LOGS */}
            {activeTab === 'audit' && (
              <>
                <section className="evr-charging-card">
                  <h2 style={{ marginTop: 0 }}>Duyệt hoàn cọc ngoại lệ / Xác minh phiên sạc bất thường</h2>
                  <form onSubmit={handleExceptionRefundSubmit} className="evr-charging-form-grid">
                    <div className="evr-charging-field">
                      <label>ID đăng ký sạc (Booking ID) *</label>
                      <input type="number" required value={refundForm.bookingId} onChange={(e) => setRefundForm((p) => ({ ...p, bookingId: e.target.value }))} />
                    </div>
                    <div className="evr-charging-field">
                      <label>Số tiền hoàn ngoại lệ (₫) *</label>
                      <input type="number" min="0" required value={refundForm.refundAmount} onChange={(e) => setRefundForm((p) => ({ ...p, refundAmount: e.target.value }))} />
                    </div>
                    <div className="evr-charging-field evr-charging-field--full">
                      <label>Lý do duyệt ngoại lệ (bắt buộc) *</label>
                      <input type="text" required value={refundForm.reason} onChange={(e) => setRefundForm((p) => ({ ...p, reason: e.target.value }))} />
                    </div>
                    <div className="evr-charging-field--full">
                      <button type="submit" className="btn btn-primary" disabled={saving}>
                        Xác nhận duyệt hoàn cọc ngoại lệ
                      </button>
                    </div>
                  </form>
                </section>

                <section className="evr-charging-card">
                  <h2 style={{ marginTop: 0 }}>Nhật ký kiểm toán trạm sạc (ChargingAuditLog — lưu lâu dài)</h2>
                  <div className="evr-charging-table-wrap">
                    <table className="evr-charging-table">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Thời gian</th>
                          <th>Đối tượng</th>
                          <th>Hành động</th>
                          <th>Nguồn</th>
                          <th>Lý do</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.map((log) => (
                          <tr key={log.auditId}>
                            <td>#{log.auditId}</td>
                            <td>{formatDateTime(log.createdAt)}</td>
                            <td>{log.entityType} #{log.entityId}</td>
                            <td><strong>{log.action}</strong></td>
                            <td>{log.dataSource}</td>
                            <td style={{ fontSize: '0.84rem', color: 'var(--evr-muted)' }}>{log.reason || '—'}</td>
                          </tr>
                        ))}
                        {auditLogs.length === 0 && (
                          <tr>
                            <td colSpan="6" style={{ textAlign: 'center', color: 'var(--evr-muted)' }}>
                              Chưa có bản ghi kiểm toán nào.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
};

export default ChargingPortsManagementPage;
