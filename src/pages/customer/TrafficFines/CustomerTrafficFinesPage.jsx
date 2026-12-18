import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import { trafficFineService } from '@services/trafficFine.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';

const PAYMENT_OPTIONS = [
  { value: 'VNPAY', label: 'Chuyển khoản VietQR / VNPay' },
  { value: 'E_WALLET', label: 'Ví điện tử (MoMo / ZaloPay)' },
  { value: 'CARD', label: 'Thẻ ngân hàng' },
  { value: 'CASH', label: 'Nộp trực tiếp tại trạm' },
];

const STATUS_META = {
  PENDING: { label: 'Chờ xử lý / Chưa nộp', badge: 'bg-danger' },
  PAID: { label: 'Đã thanh toán', badge: 'bg-success' },
  DEDUCTED: { label: 'Đã khấu trừ tiền cọc', badge: 'bg-info text-dark' },
  DISPUTED: { label: 'Đang khiếu nại', badge: 'bg-warning text-dark' },
  CANCELLED: { label: 'Đã hủy', badge: 'bg-secondary' },
};

const formatVND = (num) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(num || 0));

const formatDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN');
};

const CustomerTrafficFinesPage = () => {
  const [fines, setFines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [payMethods, setPayMethods] = useState({});
  const [payingId, setPayingId] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);

  const loadFines = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await trafficFineService.getMyFines();
      const list = Array.isArray(data) ? data : [];
      setFines(list);

      const unread = list.filter((f) => !f.customerRead);
      if (unread.length > 0) {
        await Promise.all(unread.map((f) => trafficFineService.markAsRead(f.fineId).catch(() => null)));
        setFines((prev) => prev.map((f) => ({ ...f, customerRead: true })));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải danh sách phạt nguội của bạn.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFines();
  }, [loadFines]);

  const handlePay = async (fineId) => {
    const method = payMethods[fineId] || 'VNPAY';
    setPayingId(fineId);
    setError('');
    setSuccess('');
    try {
      const updated = await trafficFineService.payFine(fineId, method);
      setFines((prev) => prev.map((f) => (f.fineId === fineId ? updated : f)));
      setSuccess(`Thanh toán phiếu phạt nguội ${updated.fineCode} thành công!`);
    } catch (err) {
      setError(err.response?.data?.message || 'Thanh toán phạt nguội thất bại.');
    } finally {
      setPayingId(null);
    }
  };

  const pendingFines = fines.filter((f) => f.status === 'PENDING');
  const completedFines = fines.filter((f) => f.status === 'PAID' || f.status === 'DEDUCTED');
  const totalPendingAmount = pendingFines.reduce((sum, f) => sum + Number(f.fineAmount || 0), 0);

  const filteredFines = fines.filter((f) => {
    if (filter === 'ALL') return true;
    if (filter === 'PENDING') return f.status === 'PENDING';
    return f.status === 'PAID' || f.status === 'DEDUCTED';
  });

  return (
    <CustomerLayout>
      <div className="container py-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
          <div>
            <h2 className="fw-bold mb-1">Thông báo &amp; Tra cứu Phạt Nguội của tôi</h2>
            <p className="text-muted mb-0">
              Xem chi tiết địa điểm bị phạt nguội, ảnh biên bản CSGT, thời điểm vi phạm và thực hiện thanh toán nhanh chóng.
            </p>
          </div>
          <Link to="/contracts/history" className="btn btn-outline-secondary">
            ← Về lịch sử hợp đồng
          </Link>
        </div>

        {/* Summary KPI Strip */}
        <div className="row g-3 mb-4">
          <div className="col-6 col-md-3">
            <div className="card border-0 shadow-sm p-3 text-center h-100" style={{ borderRadius: '14px' }}>
              <small className="text-muted">Tổng phiếu phạt nguội</small>
              <div className="fs-3 fw-bold mt-1">{fines.length}</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card border-0 shadow-sm p-3 text-center h-100" style={{ borderRadius: '14px', background: pendingFines.length > 0 ? '#fef2f2' : '#fff' }}>
              <small className="text-danger fw-semibold">Chưa xử lý</small>
              <div className="fs-3 fw-bold text-danger mt-1">{pendingFines.length}</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card border-0 shadow-sm p-3 text-center h-100" style={{ borderRadius: '14px' }}>
              <small className="text-muted">Tổng tiền cần nộp</small>
              <div className="fs-4 fw-bold text-danger mt-1">{formatVND(totalPendingAmount)}</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card border-0 shadow-sm p-3 text-center h-100" style={{ borderRadius: '14px' }}>
              <small className="text-success fw-semibold">Đã hoàn tất</small>
              <div className="fs-3 fw-bold text-success mt-1">{completedFines.length}</div>
            </div>
          </div>
        </div>

        {/* Prominent Alert Banner */}
        {pendingFines.length > 0 && (
          <div className="alert alert-danger border-0 shadow-sm mb-4" style={{ borderRadius: '14px' }}>
            <div className="fw-bold mb-1">
              ⚠️ Bạn hiện có {pendingFines.length} thông báo phạt nguội chưa thanh toán (Tổng: {formatVND(totalPendingAmount)})
            </div>
            <div className="small">
              Vui lòng kiểm tra địa điểm vi phạm, ảnh biên bản bên dưới và hoàn tất thanh toán đúng hạn theo Điều 5 Hợp đồng thuê xe EVR.
            </div>
          </div>
        )}

        {/* Filter Tabs */}
        <ul className="nav nav-pills mb-4 gap-2">
          {[
            { key: 'ALL', label: `Tất cả (${fines.length})` },
            { key: 'PENDING', label: `Chờ xử lý (${pendingFines.length})` },
            { key: 'DONE', label: `Đã hoàn tất (${completedFines.length})` },
          ].map((tab) => (
            <li className="nav-item" key={tab.key}>
              <button
                type="button"
                className={`nav-link ${filter === tab.key ? 'active' : 'bg-white border text-dark'}`}
                onClick={() => setFilter(tab.key)}
              >
                {tab.label}
              </button>
            </li>
          ))}
        </ul>

        {error && <ErrorMessage message={error} onClose={() => setError('')} />}
        {success && <SuccessMessage message={success} onClose={() => setSuccess('')} />}

        {loading ? (
          <div className="py-5 text-center">
            <LoadingSpinner />
          </div>
        ) : filteredFines.length === 0 ? (
          <div className="card border-0 shadow-sm p-5 text-center" style={{ borderRadius: '16px' }}>
            <div className="fs-1 mb-2">✅</div>
            <h5 className="fw-bold text-success">Tuyệt vời! Bạn hiện không có thông báo phạt nguội nào.</h5>
            <p className="text-muted mb-0">Mọi hành trình thuê xe điện của bạn đều an toàn và tuân thủ luật giao thông.</p>
          </div>
        ) : (
          <div className="d-flex flex-column gap-4">
            {filteredFines.map((fine) => {
              const meta = STATUS_META[fine.status] || { label: fine.status, badge: 'bg-secondary' };
              const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fine.violationLocation || '')}`;
              return (
                <div key={fine.fineId} className="card border-0 shadow-sm overflow-hidden" style={{ borderRadius: '16px' }}>
                  <div className="card-header bg-white py-3 px-4 d-flex flex-wrap justify-content-between align-items-center gap-2 border-bottom">
                    <div>
                      <span className="fw-bold fs-5 me-2">{fine.fineCode}</span>
                      <span className={`badge ${meta.badge}`}>{meta.label}</span>
                    </div>
                    <div className="fs-5 fw-bold text-danger">{formatVND(fine.fineAmount)}</div>
                  </div>

                  <div className="card-body p-4">
                    {/* Dedicated "Bị phạt nguội ở đâu" Highlight Box */}
                    <div
                      className="p-3 rounded-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-3"
                      style={{ background: '#fff7ed', border: '1px solid #fdba74' }}
                    >
                      <div>
                        <div className="text-uppercase fw-bold small" style={{ color: '#c2410c', letterSpacing: '0.04em' }}>
                          📍 Địa điểm bị phạt nguội
                        </div>
                        <div className="fs-5 fw-bold text-dark mt-1">{fine.violationLocation}</div>
                        <div className="small text-muted mt-1">
                          Thời điểm ghi nhận: <strong>{formatDateTime(fine.violationTime)}</strong> · Đơn vị: {fine.authority || 'Cơ quan CSGT'}
                        </div>
                      </div>
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline-danger fw-semibold"
                      >
                        Mở vị trí trên Google Maps ↗
                      </a>
                    </div>

                    <div className="row g-3">
                      <div className="col-md-6">
                        <div className="mb-1"><strong>Hành vi vi phạm:</strong> <span className="text-danger fw-semibold">{fine.violationType}</span></div>
                        <div className="mb-1"><strong>Phương tiện:</strong> {fine.vehicleName} — <code>{fine.plateNumber}</code></div>
                        <div className="mb-1">
                          <strong>Hợp đồng liên quan:</strong>{' '}
                          <Link to={`/contracts/${fine.contractId}`} className="fw-semibold text-decoration-none">
                            Xem hợp đồng #{fine.contractId} →
                          </Link>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="mb-1"><strong>Hạn nộp phạt:</strong> {formatDateTime(fine.dueDate)}</div>
                        <div className="mb-1"><strong>Nhân viên thông báo:</strong> {fine.staffName || 'Nhân viên EVR'}</div>
                        {fine.paidAt && (
                          <div className="mb-1 text-success">
                            <strong>Đã xử lý lúc:</strong> {formatDateTime(fine.paidAt)} ({fine.paymentMethod})
                          </div>
                        )}
                      </div>
                    </div>

                    {fine.notes && (
                      <div className="mt-3 p-2 px-3 rounded bg-light small">
                        <strong>Ghi chú từ trạm:</strong> {fine.notes}
                      </div>
                    )}

                    {fine.evidenceImage && (
                      <div className="mt-3">
                        <div className="small fw-semibold text-muted mb-1">Ảnh biên bản / camera phạt nguội:</div>
                        <img
                          src={fine.evidenceImage}
                          alt="Ảnh bằng chứng phạt nguội"
                          className="img-thumbnail"
                          style={{ maxHeight: '180px', cursor: 'pointer' }}
                          onClick={() => setPreviewImage(fine.evidenceImage)}
                        />
                      </div>
                    )}

                    {fine.status === 'PENDING' && (
                      <div className="mt-4 pt-3 border-top d-flex flex-wrap align-items-center gap-3">
                        <select
                          className="form-select"
                          style={{ maxWidth: '280px' }}
                          value={payMethods[fine.fineId] || 'VNPAY'}
                          onChange={(e) => setPayMethods((prev) => ({ ...prev, [fine.fineId]: e.target.value }))}
                        >
                          {PAYMENT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn btn-success px-4 fw-semibold"
                          disabled={payingId === fine.fineId}
                          onClick={() => handlePay(fine.fineId)}
                        >
                          {payingId === fine.fineId ? 'Đang thanh toán...' : `Thanh toán phạt nguội (${formatVND(fine.fineAmount)})`}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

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
    </CustomerLayout>
  );
};

export default CustomerTrafficFinesPage;
