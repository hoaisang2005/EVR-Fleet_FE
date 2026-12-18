import { useState, useEffect, useCallback } from 'react';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import { useAuth } from '@contexts/AuthContext';
import { contractService } from '@services/contract.service';
import { trafficFineService } from '@services/trafficFine.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import ImageUploadBox from '@components/common/ImageUploadBox/ImageUploadBox';

const STATUS_META = {
  PENDING: { label: 'Chờ khách xử lý', badge: 'bg-warning text-dark' },
  PAID: { label: 'Đã thanh toán', badge: 'bg-success' },
  DEDUCTED: { label: 'Đã khấu trừ cọc', badge: 'bg-info text-dark' },
  DISPUTED: { label: 'Đang khiếu nại', badge: 'bg-secondary' },
  CANCELLED: { label: 'Đã hủy', badge: 'bg-danger' },
};

const QUICK_VIOLATION_TYPES = [
  'Vượt đèn đỏ',
  'Chạy quá tốc độ quy định',
  'Đỗ xe sai quy định',
  'Đi sai làn đường',
  'Không chấp hành vạch kẻ đường',
];

const formatVND = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(amount || 0));

const formatDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN');
};

const initialFormState = {
  contractId: '',
  violationLocation: '',
  violationTime: '',
  violationType: '',
  authority: 'Phòng CSGT Công an TP. Đà Nẵng',
  fineAmount: '',
  dueDate: '',
  notes: '',
  evidenceImage: '',
};

const StaffTrafficFinesPage = () => {
  const { user } = useAuth();
  const [contracts, setContracts] = useState([]);
  const [fines, setFines] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [lookupPlate, setLookupPlate] = useState('');
  const [lookupTime, setLookupTime] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [matchedContract, setMatchedContract] = useState(null);

  const [form, setForm] = useState(initialFormState);
  const [previewImage, setPreviewImage] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cData, fData] = await Promise.all([
        user?.userId ? contractService.getStaffContracts(user.userId).catch(() => []) : Promise.resolve([]),
        trafficFineService.getAllFines(),
      ]);
      const contractList = Array.isArray(cData) ? cData : Array.isArray(cData?.contracts) ? cData.contracts : [];
      setContracts(contractList);
      setFines(Array.isArray(fData) ? fData : []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Không thể tải dữ liệu phạt nguội.');
    } finally {
      setLoading(false);
    }
  }, [user?.userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLookup = async () => {
    if (!lookupPlate.trim() || !lookupTime) {
      setError('Vui lòng nhập đầy đủ biển số xe và thời điểm vi phạm để tra cứu.');
      return;
    }
    setLookupLoading(true);
    setError('');
    setSuccess('');
    try {
      const match = await trafficFineService.lookupContract(lookupPlate.trim(), lookupTime);
      setMatchedContract(match);
      setForm((prev) => ({
        ...prev,
        contractId: match.contractId ? String(match.contractId) : prev.contractId,
        violationTime: lookupTime,
      }));
      setSuccess(
        match.exactMatch
          ? `Đã tìm thấy chính xác Hợp đồng #${match.contractId} (${match.customerName}) đang thuê xe ${match.plateNumber} tại thời điểm vi phạm!`
          : `Không có hợp đồng trùng khớp đúng phút, hệ thống gợi ý hợp đồng gần nhất #${match.contractId} (${match.customerName}). Vui lòng kiểm tra lại.`
      );
    } catch (err) {
      setMatchedContract(null);
      setError(err.response?.data?.message || 'Không tìm thấy hợp đồng phù hợp với biển số này.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const payload = {
        contractId: Number(form.contractId),
        violationLocation: form.violationLocation.trim(),
        violationTime: form.violationTime,
        violationType: form.violationType.trim(),
        authority: form.authority.trim(),
        fineAmount: Number(form.fineAmount),
        dueDate: form.dueDate || null,
        notes: form.notes.trim() || null,
        evidenceImage: form.evidenceImage || null,
      };
      const created = await trafficFineService.createFine(payload);
      setSuccess(
        `Đã tạo & gửi phiếu phạt nguội ${created.fineCode} đến khách hàng ${created.customerName}! Thông báo đã hiển thị ngay trên màn hình của khách.`
      );
      setForm(initialFormState);
      setMatchedContract(null);
      setLookupPlate('');
      setLookupTime('');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tạo phiếu phạt nguội.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (fineId, newStatus) => {
    setError('');
    setSuccess('');
    try {
      await trafficFineService.updateFineStatus(fineId, { status: newStatus });
      setSuccess(`Đã cập nhật trạng thái phiếu phạt #${fineId} sang ${STATUS_META[newStatus]?.label || newStatus}.`);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể cập nhật trạng thái phiếu phạt.');
    }
  };

  const displayedFines = fines.filter((f) => (filter === 'ALL' ? true : f.status === filter));

  return (
    <StaffLayout>
      <div className="container-fluid py-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
          <div>
            <h2 className="mb-1 fw-bold">Quản lý &amp; Gửi Phiếu Phạt Nguội</h2>
            <p className="text-muted mb-0">
              Tra cứu khách hàng theo biển số + thời điểm vi phạm, lập phiếu phạt nguội và gửi thông báo trực tiếp tới màn hình khách hàng.
            </p>
          </div>
          <button type="button" className="btn btn-outline-secondary" onClick={loadData} disabled={loading}>
            Làm mới
          </button>
        </div>

        {error && <ErrorMessage message={error} onClose={() => setError('')} />}
        {success && <SuccessMessage message={success} onClose={() => setSuccess('')} />}

        {/* Card 1: Auto lookup + Create Fine Form */}
        <div className="card shadow-sm border-0 mb-4" style={{ borderRadius: '16px' }}>
          <div className="card-header bg-white py-3 px-4 border-bottom">
            <h5 className="mb-0 fw-semibold">1. Tra cứu hợp đồng &amp; Lập phiếu phạt nguội</h5>
          </div>
          <div className="card-body p-4">
            <div className="p-3 rounded-3 mb-4" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div className="fw-semibold mb-2 text-primary">
                Tra cứu nhanh theo Biển số &amp; Thời điểm vi phạm trên giấy báo CSGT
              </div>
              <div className="row g-3 align-items-end">
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Biển số xe</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: 51A-12345"
                    value={lookupPlate}
                    onChange={(e) => setLookupPlate(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Thời điểm vi phạm</label>
                  <input
                    type="datetime-local"
                    className="form-control"
                    value={lookupTime}
                    onChange={(e) => setLookupTime(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <button
                    type="button"
                    className="btn btn-primary w-100"
                    onClick={handleLookup}
                    disabled={lookupLoading}
                  >
                    {lookupLoading ? 'Đang tra cứu...' : 'Tra cứu hợp đồng tự động'}
                  </button>
                </div>
              </div>

              {matchedContract && (
                <div className="alert alert-info mt-3 mb-0">
                  <div className="d-flex flex-wrap justify-content-between gap-2">
                    <div>
                      <strong>Hợp đồng #{matchedContract.contractId}</strong> — Khách hàng:{' '}
                      <strong>{matchedContract.customerName}</strong> ({matchedContract.customerEmail} / {matchedContract.customerPhone})
                    </div>
                    <span className={`badge ${matchedContract.exactMatch ? 'bg-success' : 'bg-warning text-dark'}`}>
                      {matchedContract.exactMatch ? 'Khớp chính xác khung giờ thuê' : 'Gợi ý gần nhất'}
                    </span>
                  </div>
                  <div className="small mt-1 text-muted">
                    Xe: {matchedContract.vehicleName} ({matchedContract.plateNumber}) · Thuê từ {formatDateTime(matchedContract.startTime)} đến{' '}
                    {formatDateTime(matchedContract.actualReturnTime || matchedContract.endTime)}
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit}>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label fw-semibold">Hợp đồng thuê xe *</label>
                  <select
                    name="contractId"
                    className="form-select"
                    value={form.contractId}
                    onChange={handleChange}
                    required
                  >
                    <option value="">-- Chọn hợp đồng --</option>
                    {contracts.map((c) => (
                      <option key={c.contractId} value={c.contractId}>
                        #{c.contractId} · {c.user?.name || 'Khách hàng'} · {c.vehicle?.plateNumber || 'N/A'} ({c.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Thời điểm vi phạm *</label>
                  <input
                    type="datetime-local"
                    name="violationTime"
                    className="form-control"
                    value={form.violationTime}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold">Địa điểm bị phạt nguội (hiển thị bản đồ cho khách) *</label>
                  <input
                    type="text"
                    name="violationLocation"
                    className="form-control"
                    placeholder="VD: Ngã tư Nguyễn Văn Linh - Bạch Đằng, Quận Hải Châu, Đà Nẵng"
                    value={form.violationLocation}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Hành vi vi phạm *</label>
                  <input
                    type="text"
                    name="violationType"
                    className="form-control"
                    placeholder="VD: Vượt đèn đỏ tại nút giao"
                    value={form.violationType}
                    onChange={handleChange}
                    required
                  />
                  <div className="d-flex flex-wrap gap-1 mt-2">
                    {QUICK_VIOLATION_TYPES.map((type) => (
                      <button
                        key={type}
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => setForm((prev) => ({ ...prev, violationType: type }))}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Cơ quan ra thông báo</label>
                  <input
                    type="text"
                    name="authority"
                    className="form-control"
                    value={form.authority}
                    onChange={handleChange}
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Số tiền phạt (VNĐ) *</label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    name="fineAmount"
                    className="form-control"
                    placeholder="VD: 5000000"
                    value={form.fineAmount}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Hạn nộp phạt (tùy chọn)</label>
                  <input
                    type="datetime-local"
                    name="dueDate"
                    className="form-control"
                    value={form.dueDate}
                    onChange={handleChange}
                  />
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold">Ghi chú cho khách hàng</label>
                  <textarea
                    name="notes"
                    rows={2}
                    className="form-control"
                    placeholder="Hướng dẫn khách nộp phạt hoặc đối trừ tiền cọc..."
                    value={form.notes}
                    onChange={handleChange}
                  />
                </div>

                <div className="col-12">
                  <ImageUploadBox
                    label="Ảnh biên bản / Hình ảnh camera phạt nguội (tùy chọn)"
                    value={form.evidenceImage}
                    onChange={(val) => setForm((prev) => ({ ...prev, evidenceImage: val }))}
                    helperText="Tải lên ảnh chụp thông báo CSGT hoặc ảnh trích xuất camera giao thông (PNG, JPG, WEBP)."
                  />
                </div>

                <div className="col-12 d-flex justify-content-end">
                  <button type="submit" className="btn btn-danger px-4 py-2 fw-semibold" disabled={submitting}>
                    {submitting ? 'Đang gửi...' : 'Gửi phiếu phạt nguội cho khách hàng'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>

        {/* Card 2: Issued Traffic Fines Table */}
        <div className="card shadow-sm border-0" style={{ borderRadius: '16px' }}>
          <div className="card-header bg-white py-3 px-4 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">
            <h5 className="mb-0 fw-semibold">2. Danh sách phiếu phạt nguội đã phát hành ({displayedFines.length})</h5>
            <div className="btn-group btn-group-sm">
              {['ALL', 'PENDING', 'PAID', 'DEDUCTED', 'CANCELLED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`btn ${filter === st ? 'btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => setFilter(st)}
                >
                  {st === 'ALL' ? 'Tất cả' : STATUS_META[st]?.label || st}
                </button>
              ))}
            </div>
          </div>
          <div className="card-body p-0">
            {loading ? (
              <div className="py-5 text-center">
                <LoadingSpinner />
              </div>
            ) : displayedFines.length === 0 ? (
              <div className="py-5 text-center text-muted">Chưa có phiếu phạt nguội nào trong danh sách.</div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Mã phiếu</th>
                      <th>Khách hàng &amp; Hợp đồng</th>
                      <th>Xe / Biển số</th>
                      <th>Địa điểm &amp; Thời điểm vi phạm</th>
                      <th>Hành vi</th>
                      <th>Số tiền</th>
                      <th>Trạng thái</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedFines.map((fine) => {
                      const meta = STATUS_META[fine.status] || { label: fine.status, badge: 'bg-secondary' };
                      return (
                        <tr key={fine.fineId}>
                          <td>
                            <div className="fw-bold">{fine.fineCode}</div>
                            <small className="text-muted">{formatDateTime(fine.createdAt)}</small>
                          </td>
                          <td>
                            <div className="fw-semibold">{fine.customerName}</div>
                            <small className="text-muted">HĐ #{fine.contractId} · {fine.customerPhone}</small>
                          </td>
                          <td>
                            <div className="fw-semibold">{fine.plateNumber}</div>
                            <small className="text-muted">{fine.vehicleName}</small>
                          </td>
                          <td style={{ maxWidth: '260px' }}>
                            <div className="fw-semibold text-danger">{fine.violationLocation}</div>
                            <small className="text-muted">{formatDateTime(fine.violationTime)}</small>
                            {fine.evidenceImage && (
                              <div className="mt-1">
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm p-0 text-decoration-none"
                                  onClick={() => setPreviewImage(fine.evidenceImage)}
                                >
                                  Xem ảnh biên bản
                                </button>
                              </div>
                            )}
                          </td>
                          <td>{fine.violationType}</td>
                          <td className="fw-bold text-danger">{formatVND(fine.fineAmount)}</td>
                          <td>
                            <span className={`badge ${meta.badge}`}>{meta.label}</span>
                            {fine.customerRead && fine.status === 'PENDING' && (
                              <div className="small text-muted mt-1">Khách đã xem</div>
                            )}
                          </td>
                          <td>
                            {fine.status === 'PENDING' ? (
                              <div className="d-flex flex-wrap gap-1">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-success"
                                  onClick={() => handleStatusChange(fine.fineId, 'PAID')}
                                >
                                  Đã nộp
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-info text-dark"
                                  onClick={() => handleStatusChange(fine.fineId, 'DEDUCTED')}
                                >
                                  Trừ cọc
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => handleStatusChange(fine.fineId, 'CANCELLED')}
                                >
                                  Hủy
                                </button>
                              </div>
                            ) : (
                              <span className="text-muted small">
                                {fine.paidAt ? `Xử lý: ${formatDateTime(fine.paidAt)}` : 'Đã đóng'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Simple Evidence Image Modal */}
        {previewImage && (
          <div
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
            style={{ background: 'rgba(15,23,42,0.75)', zIndex: 1050 }}
            onClick={() => setPreviewImage(null)}
          >
            <div className="bg-white p-3 rounded-3 shadow-lg" style={{ maxWidth: '90vw', maxHeight: '90vh' }} onClick={(e) => e.stopPropagation()}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <strong>Ảnh biên bản / camera phạt nguội</strong>
                <button type="button" className="btn-close" onClick={() => setPreviewImage(null)} />
              </div>
              <img src={previewImage} alt="Ảnh bằng chứng phạt nguội" style={{ maxWidth: '80vw', maxHeight: '75vh', objectFit: 'contain' }} />
            </div>
          </div>
        )}
      </div>
    </StaffLayout>
  );
};

export default StaffTrafficFinesPage;
