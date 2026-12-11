import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import { contractService } from '@services/contract.service';
import { useAuth } from '@contexts/AuthContext';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';

import './StaffQueuePage.css';

const sortByStartTime = (items) =>
  [...items].sort((a, b) => {
    const aTime = a?.startTime ? new Date(a.startTime).getTime() : Number.MAX_SAFE_INTEGER;
    const bTime = b?.startTime ? new Date(b.startTime).getTime() : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });

const formatDateTime = (dateString) => {
  if (!dateString) return '—';
  try {
    return new Date(dateString).toLocaleString(undefined, {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return '—';
  }
};

const StaffCheckInQueuePage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [showDenyModal, setShowDenyModal] = useState(false);
  const [denyReason, setDenyReason] = useState('');
  const [denying, setDenying] = useState(false);
  const [selectedContractId, setSelectedContractId] = useState(null);

  const loadQueue = useCallback(async () => {
    if (!user?.userId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await contractService.getStaffCheckInQueue(user.userId);
      let list = response;
      if (response && typeof response === 'object' && !Array.isArray(response)) {
        list = response.data || response.content || response.contracts || [];
      }
      setQueue(Array.isArray(list) ? sortByStartTime(list) : []);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không thể tải danh sách hợp đồng chờ bàn giao.');
    } finally {
      setLoading(false);
    }
  }, [user?.userId]);

  useEffect(() => { loadQueue(); }, [loadQueue]);

  useEffect(() => {
    if (!user?.userId) return;
    const interval = setInterval(loadQueue, 30000);
    return () => clearInterval(interval);
  }, [user?.userId, loadQueue]);

  const metrics = useMemo(() => {
    const pendingList = queue.filter((c) => c.status === 'PENDING');
    const deniedList = queue.filter((c) => c.status === 'DENIED');
    return {
      total: queue.length,
      pending: pendingList.length,
      denied: deniedList.length,
      upcoming: pendingList[0]?.startTime ? formatDateTime(pendingList[0].startTime) : '—',
    };
  }, [queue]);

  const handleView = (contractId) => navigate(`/staff/contracts/${contractId}/checkin`);

  const handleOpenDenyModal = (contractId) => {
    setSelectedContractId(contractId);
    setDenyReason('');
    setError(null);
    setSuccess(null);
    setShowDenyModal(true);
  };

  const handleDeny = async () => {
    if (!denyReason.trim()) {
      setError('Vui lòng nhập lý do từ chối.');
      return;
    }
    if (!selectedContractId || !user?.userId) return;
    setDenying(true);
    try {
      await contractService.denyContract(selectedContractId, user.userId, denyReason);
      setSuccess('Đã từ chối hợp đồng thành công.');
      setShowDenyModal(false);
      setDenyReason('');
      setSelectedContractId(null);
      setTimeout(loadQueue, 400);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không thể từ chối hợp đồng.');
    } finally {
      setDenying(false);
    }
  };

  return (
    <StaffLayout>
      <div className="staff-queue">
        <section className="staff-queue__hero">
          <div>
            <span className="staff-queue__eyebrow">Bàn giao xe (Hợp đồng)</span>
            <h1>Danh sách hợp đồng chờ bàn giao</h1>
            <p>Chuẩn bị xe, xác minh giấy tờ và kích hoạt hợp đồng thuê xe trực tiếp tại trạm.</p>
          </div>
          <div className="staff-queue__hero-meta">
            <div><span>Tổng hợp đồng</span><strong>{metrics.total}</strong></div>
            <div><span>Đang chờ</span><strong>{metrics.pending}</strong></div>
            <div><span>Đã từ chối</span><strong>{metrics.denied}</strong></div>
            <div><span>Chuyến kế tiếp</span><strong>{metrics.upcoming}</strong></div>
            <button type="button" className="btn btn-outline-secondary" onClick={loadQueue} disabled={loading}>
              {loading ? <LoadingSpinner size="sm" /> : 'Làm mới'}
            </button>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        {loading ? (
          <div className="staff-queue__loading"><LoadingSpinner /></div>
        ) : queue.length === 0 ? (
          <div className="staff-queue__empty">
            <div className="staff-queue__empty-icon">🚗</div>
            <h2>Không có hợp đồng chờ bàn giao</h2>
            <p>Các hợp đồng thuê xe mới sẽ tự động hiển thị tại đây.</p>
          </div>
        ) : (
          <section className="staff-queue__table">
            <table>
              <thead>
                <tr>
                  <th>Mã HĐ</th>
                  <th>Khách hàng</th>
                  <th>Xe</th>
                  <th>Nhận xe</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {queue.map((contract) => (
                  <tr key={contract.contractId}>
                    <td>#{contract.contractId}</td>
                    <td>
                      <div className="staff-queue__cell">
                        <span>{contract.user?.name || 'Chưa cập nhật'}</span>
                        <small>{contract.user?.phone || contract.user?.email || '—'}</small>
                      </div>
                    </td>
                    <td>
                      <div className="staff-queue__cell">
                        <span>{contract.vehicle?.model?.modelName || 'EV'}</span>
                        <small>{contract.vehicle?.plateNumber || '—'}</small>
                      </div>
                    </td>
                    <td>{formatDateTime(contract.startTime)}</td>
                    <td>
                      <span className={`staff-queue__badge staff-queue__badge--${(contract.status || '').toLowerCase()}`}>
                        {contract.status || 'N/A'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {contract.status === 'PENDING' ? (
                          <>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleView(contract.contractId)} disabled={denying}>
                              Bàn giao xe
                            </button>
                            <button type="button" className="btn btn-danger btn-sm" onClick={() => handleOpenDenyModal(contract.contractId)} disabled={denying}>
                              Từ chối
                            </button>
                          </>
                        ) : (
                          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => handleView(contract.contractId)}>
                            Xem chi tiết
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {showDenyModal && (
          <div className="staff-queue__modal-overlay" onClick={() => !denying && setShowDenyModal(false)}>
            <div className="staff-queue__modal" onClick={(e) => e.stopPropagation()}>
              <h3>Từ chối hợp đồng #{selectedContractId}</h3>
              <p>Vui lòng nhập lý do từ chối hợp đồng này:</p>
              <textarea
                className="staff-queue__reason-input"
                value={denyReason}
                onChange={(e) => setDenyReason(e.target.value)}
                rows={4}
                disabled={denying}
              />
              <div className="staff-queue__modal-actions">
                <button type="button" className="btn btn-danger" onClick={handleDeny} disabled={denying || !denyReason.trim()}>
                  {denying ? <LoadingSpinner size="sm" /> : 'Xác nhận từ chối'}
                </button>
                <button type="button" className="btn btn-outline-secondary" onClick={() => setShowDenyModal(false)} disabled={denying}>
                  Hủy
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </StaffLayout>
  );
};

export default StaffCheckInQueuePage;
