import { useState, useEffect, useCallback } from 'react';
import { refundService } from '@services/refund.service';

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`;

const STATUS_META = {
  PENDING: { label: 'Chờ Admin duyệt', className: 'badge bg-warning text-dark' },
  RESOLVED: { label: 'Đã hoàn tiền', className: 'badge bg-success' },
  REJECTED: { label: 'Đã từ chối', className: 'badge bg-danger' },
};

const RefundRequestBox = ({ userId, targetType, targetId, onSubmitted }) => {
  const [requests, setRequests] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const loadMyRequests = useCallback(async () => {
    if (!userId || !targetId) return;
    try {
      const all = await refundService.getMyRefundRequests(userId);
      const filtered = (Array.isArray(all) ? all : []).filter(
        (r) => r.targetType === targetType && Number(r.targetId) === Number(targetId)
      );
      setRequests(filtered);
    } catch {
      // Ignore silent load errors
    }
  }, [userId, targetType, targetId]);

  useEffect(() => {
    loadMyRequests();
  }, [loadMyRequests]);

  const hasPending = requests.some((r) => r.status === 'PENDING');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Vui lòng nhập lý do yêu cầu hoàn tiền.');
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await refundService.createRefundRequest({
        userId,
        targetType,
        targetId: Number(targetId),
        reason: reason.trim(),
      });
      setReason('');
      setShowForm(false);
      setSuccess('Đã gửi yêu cầu hoàn tiền tới Admin. Vui lòng chờ duyệt.');
      await loadMyRequests();
      if (onSubmitted) onSubmitted();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể gửi yêu cầu hoàn tiền.');
    } finally {
      setBusy(false);
    }
  };

  if (!userId || !targetId) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
      {error && <div className="alert alert-danger py-2 mb-0 small">{error}</div>}
      {success && <div className="alert alert-success py-2 mb-0 small">{success}</div>}

      {requests.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {requests.map((r) => {
            const meta = STATUS_META[r.status] || STATUS_META.PENDING;
            return (
              <div
                key={r.requestId}
                style={{
                  border: '1px solid var(--evr-border, #e2e8f0)',
                  borderRadius: 10,
                  padding: 10,
                  background: '#f8fafc',
                  fontSize: '0.85rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <strong>Yêu cầu hoàn tiền #{r.requestId}</strong>
                  <span className={meta.className}>{meta.label}</span>
                </div>
                <div>Lý do: {r.reason}</div>
                {r.status === 'RESOLVED' && (
                  <div style={{ color: '#0f766e', fontWeight: 600, marginTop: 4 }}>
                    Số tiền đã hoàn: {formatCurrency(r.approvedAmount)}
                  </div>
                )}
                {r.adminNote && (
                  <div style={{ color: '#475569', marginTop: 2 }}>
                    Phản hồi Admin: {r.adminNote}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!hasPending && (
        !showForm ? (
          <button
            type="button"
            className="btn btn-outline-warning w-100"
            onClick={() => setShowForm(true)}
          >
            Yêu cầu hoàn tiền
          </button>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <textarea
              rows="2"
              className="form-control form-control-sm"
              placeholder="Nhập lý do yêu cầu hoàn tiền (ví dụ: trụ lỗi, trả xe sớm...)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-warning btn-sm flex-grow-1" disabled={busy}>
                {busy ? 'Đang gửi...' : 'Gửi yêu cầu'}
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setShowForm(false)}
                disabled={busy}
              >
                Đóng
              </button>
            </div>
          </form>
        )
      )}
    </div>
  );
};

export default RefundRequestBox;
