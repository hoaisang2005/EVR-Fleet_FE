import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '@components/layout/AdminLayout/AdminLayout';
import { useAuth } from '@contexts/AuthContext';
import { refundService } from '@services/refund.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';

import '@pages/customer/Charging/ChargingPages.css';

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`;

const formatDateTime = (raw) => {
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.valueOf())
    ? raw
    : d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const STATUS_LABEL = {
  PENDING: { text: 'Chờ duyệt', badge: 'pending' },
  RESOLVED: { text: 'Đã hoàn tiền', badge: 'completed' },
  REJECTED: { text: 'Đã từ chối', badge: 'cancelled' },
};

const RefundManagementPage = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [selectedRequest, setSelectedRequest] = useState(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [adminNote, setAdminNote] = useState('');

  const loadRequests = useCallback(async (status) => {
    setLoading(true);
    setError(null);
    try {
      const data = await refundService.getAdminRefundRequests(status || null);
      setRequests(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải danh sách yêu cầu hoàn tiền.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests(statusFilter);
  }, [loadRequests, statusFilter]);

  const openProcessModal = (req) => {
    setSelectedRequest(req);
    setRefundAmount(String(Math.round(Number(req.maxRefundable || 0))));
    setAdminNote('');
    setError(null);
    setSuccess(null);
  };

  const handleApprove = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;
    const amt = Number(refundAmount);
    if (Number.isNaN(amt) || amt <= 0) {
      setError('Vui lòng nhập số tiền hoàn hợp lệ (> 0).');
      return;
    }
    if (amt > Number(selectedRequest.maxRefundable || 0)) {
      setError(`Số tiền hoàn không được vượt quá ${formatCurrency(selectedRequest.maxRefundable)}.`);
      return;
    }
    if (!adminNote.trim()) {
      setError('Vui lòng nhập ghi chú / lý do duyệt hoàn tiền.');
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await refundService.approveRefundRequest(selectedRequest.requestId, {
        adminId: user?.userId,
        refundAmount: amt,
        adminNote: adminNote.trim(),
      });
      setSuccess(`Đã duyệt hoàn ${formatCurrency(res.approvedAmount)} cho yêu cầu #${selectedRequest.requestId}.`);
      setSelectedRequest(null);
      await loadRequests(statusFilter);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể duyệt yêu cầu hoàn tiền.');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selectedRequest) return;
    if (!adminNote.trim()) {
      setError('Vui lòng nhập lý do từ chối vào ô ghi chú.');
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await refundService.rejectRefundRequest(selectedRequest.requestId, {
        adminId: user?.userId,
        adminNote: adminNote.trim(),
      });
      setSuccess(`Đã từ chối yêu cầu hoàn tiền #${selectedRequest.requestId}.`);
      setSelectedRequest(null);
      await loadRequests(statusFilter);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể từ chối yêu cầu.');
    } finally {
      setBusy(false);
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const totalRefunded = requests
    .filter((r) => r.status === 'RESOLVED')
    .reduce((sum, r) => sum + Number(r.approvedAmount || 0), 0);

  return (
    <AdminLayout>
      <div className="evr-charging-page">
        <section className="evr-charging-hero">
          <div>
            <span className="evr-charging-hero__eyebrow">Refund Management</span>
            <h1>Quản lý hoàn tiền cho người dùng</h1>
            <p>
              Tiếp nhận yêu cầu hoàn tiền từ khách hàng (Hợp đồng thuê xe &amp; Booking trạm sạc), nhập số tiền hoàn và đồng bộ lên Dashboard.
            </p>
          </div>
        </section>

        <section className="evr-charging-metrics">
          <div className="evr-charging-metric">
            <span>Tổng yêu cầu hiển thị</span>
            <strong>{requests.length}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Đang chờ Admin duyệt</span>
            <strong>{pendingCount}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Tổng tiền đã duyệt hoàn</span>
            <strong>{formatCurrency(totalRefunded)}</strong>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        {selectedRequest && (
          <section className="evr-charging-card" style={{ border: '2px solid #0ea5e9' }}>
            <h2 style={{ marginTop: 0 }}>
              Xử lý yêu cầu hoàn tiền #{selectedRequest.requestId} ({selectedRequest.targetType === 'BOOKING' ? `Booking sạc #${selectedRequest.targetId}` : `Hợp đồng #${selectedRequest.targetId}`})
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--evr-muted)' }}>Khách hàng</div>
                <strong>{selectedRequest.customerName}</strong> ({selectedRequest.customerEmail})
              </div>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--evr-muted)' }}>Tổng khách đã đóng</div>
                <strong>{formatCurrency(selectedRequest.totalPaid)}</strong>
              </div>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--evr-muted)' }}>Đã hoàn trước đó</div>
                <strong>{formatCurrency(selectedRequest.alreadyRefunded)}</strong>
              </div>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--evr-muted)' }}>Tối đa có thể hoàn</div>
                <strong style={{ color: '#0f766e' }}>{formatCurrency(selectedRequest.maxRefundable)}</strong>
              </div>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.9rem' }}>
              <strong>Lý do khách gửi:</strong> {selectedRequest.reason}
            </p>
            <form onSubmit={handleApprove} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div className="evr-charging-field" style={{ minWidth: 240 }}>
                  <label htmlFor="refundAmtInput">Số tiền Admin muốn hoàn (VNĐ)</label>
                  <input
                    id="refundAmtInput"
                    type="number"
                    placeholder="Nhập số tiền muốn hoàn..."
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    required
                  />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => setRefundAmount(String(Math.round(Number(selectedRequest.maxRefundable || 0) * 0.5)))}
                  >
                    Hoàn 50%
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => setRefundAmount(String(Math.round(Number(selectedRequest.maxRefundable || 0))))}
                  >
                    Hoàn 100%
                  </button>
                </div>
              </div>
              <div className="evr-charging-field">
                <label htmlFor="adminNoteInput">Lý do / Ghi chú xử lý của Admin (bắt buộc)</label>
                <textarea
                  id="adminNoteInput"
                  rows="2"
                  placeholder="Ví dụ: Đã xác minh lỗi trụ sạc / hoàn tiền theo thỏa thuận..."
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-success" disabled={busy}>
                  {busy ? 'Đang xử lý...' : 'Xác nhận hoàn tiền'}
                </button>
                <button type="button" className="btn btn-danger" onClick={handleReject} disabled={busy}>
                  Từ chối yêu cầu
                </button>
                <button type="button" className="btn btn-outline-secondary" onClick={() => setSelectedRequest(null)} disabled={busy}>
                  Đóng
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="evr-charging-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            <h2 style={{ margin: 0 }}>Danh sách yêu cầu hoàn tiền</h2>
            <div className="evr-charging-field" style={{ minWidth: 200 }}>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">Tất cả trạng thái</option>
                <option value="PENDING">Chờ duyệt (PENDING)</option>
                <option value="RESOLVED">Đã hoàn tiền (RESOLVED)</option>
                <option value="REJECTED">Đã từ chối (REJECTED)</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 32 }}>
              <LoadingSpinner />
            </div>
          ) : (
            <div className="evr-charging-table-wrap">
              <table className="evr-charging-table">
                <thead>
                  <tr>
                    <th>Mã YC</th>
                    <th>Khách hàng</th>
                    <th>Đơn áp dụng</th>
                    <th>Lý do khách gửi</th>
                    <th>Đã đóng / Tối đa</th>
                    <th>Đã duyệt hoàn</th>
                    <th>Trạng thái</th>
                    <th>Ngày gửi</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => {
                    const st = STATUS_LABEL[r.status] || STATUS_LABEL.PENDING;
                    return (
                      <tr key={r.requestId}>
                        <td><strong>#{r.requestId}</strong></td>
                        <td>
                          <div>{r.customerName || '—'}</div>
                          <small style={{ color: 'var(--evr-muted)' }}>{r.customerEmail || ''}</small>
                        </td>
                        <td>
                          {r.targetType === 'BOOKING' ? `Booking sạc #${r.targetId}` : `Hợp đồng thuê #${r.targetId}`}
                        </td>
                        <td style={{ maxWidth: 220 }}>{r.reason}</td>
                        <td>
                          <div>{formatCurrency(r.totalPaid)}</div>
                          <small style={{ color: '#0f766e' }}>Còn hoàn tối đa: {formatCurrency(r.maxRefundable)}</small>
                        </td>
                        <td>
                          <strong>{r.status === 'RESOLVED' ? formatCurrency(r.approvedAmount) : '—'}</strong>
                          {r.adminNote && <div style={{ fontSize: '0.78rem', color: 'var(--evr-muted)' }}>{r.adminNote}</div>}
                        </td>
                        <td>
                          <span className={`evr-badge evr-badge--${st.badge}`}>{st.text}</span>
                        </td>
                        <td>{formatDateTime(r.createdAt)}</td>
                        <td>
                          {r.status === 'PENDING' ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => openProcessModal(r)}
                            >
                              Xử lý hoàn tiền
                            </button>
                          ) : (
                            <span style={{ color: 'var(--evr-muted)', fontSize: '0.82rem' }}>Đã xong</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {requests.length === 0 && (
                    <tr>
                      <td colSpan="9" style={{ textAlign: 'center', color: 'var(--evr-muted)' }}>
                        Chưa có yêu cầu hoàn tiền nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AdminLayout>
  );
};

export default RefundManagementPage;
