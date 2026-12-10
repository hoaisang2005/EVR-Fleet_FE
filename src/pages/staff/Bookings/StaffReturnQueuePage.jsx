import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import { contractService } from '@services/contract.service';
import { useAuth } from '@contexts/AuthContext';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';

import './StaffQueuePage.css';

const sortByEndTime = (bookings) =>
  [...bookings].sort((a, b) => {
    const aTime = a?.endTime ? new Date(a.endTime).getTime() : Number.MAX_SAFE_INTEGER;
    const bTime = b?.endTime ? new Date(b.endTime).getTime() : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });

const StaffReturnQueuePage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadQueue = useCallback(async () => {
    if (!user?.userId) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await contractService.getStaffReturnQueue(user.userId);
      const normalized = Array.isArray(data) ? sortByEndTime(data) : [];
      setQueue(normalized);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải danh sách hợp đồng chờ trả xe.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const metrics = useMemo(() => {
    if (!queue.length) {
      return {
        total: 0,
        upcoming: '—',
      };
    }
    const next = queue[0];
    return {
      total: queue.length,
      upcoming: next?.endTime ? new Date(next.endTime).toLocaleString() : 'Đang cập nhật',
    };
  }, [queue]);

  const handleView = (contractId) => {
    navigate(`/staff/contracts/${contractId}/return`);
  };

  return (
    <StaffLayout>
      <div className="staff-queue">
        <section className="staff-queue__hero">
          <div>
            <span className="staff-queue__eyebrow">Trả xe (Hợp đồng)</span>
            <h1>Danh sách hợp đồng chờ trả xe</h1>
            <p>Kiểm tra tình trạng xe, cập nhật mức pin và tất toán hợp đồng cho khách hàng.</p>
          </div>
          <div className="staff-queue__hero-meta">
            <div>
              <span>Hợp đồng đang thuê</span>
              <strong>{metrics.total}</strong>
            </div>
            <div>
              <span>Thời gian trả gần nhất</span>
              <strong>{metrics.upcoming}</strong>
            </div>
            <button type="button" className="btn btn-ghost" onClick={loadQueue} disabled={loading}>
              Làm mới
            </button>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <div className="staff-queue__loading">
            <LoadingSpinner />
          </div>
        ) : queue.length === 0 ? (
          <div className="staff-queue__empty">
            <div className="staff-queue__empty-icon">🔄</div>
            <h2>Chưa có booking cần trả xe</h2>
            <p>Những chuyến hoàn tất check-in sẽ tự động xuất hiện tại đây để bạn xử lý.</p>
          </div>
        ) : (
          <section className="staff-queue__table">
            <table>
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Khách hàng</th>
                  <th>Xe</th>
                  <th>Trả xe dự kiến</th>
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
                        <span>{contract.vehicle?.model?.modelName || contract.vehicle?.model?.name || 'EV'}</span>
                        <small>{contract.vehicle?.plateNumber || '—'}</small>
                      </div>
                    </td>
                    <td>{contract.endTime ? new Date(contract.endTime).toLocaleString() : '—'}</td>
                    <td>
                      <span className="staff-queue__badge staff-queue__badge--return">{contract.status}</span>
                    </td>
                    <td>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => handleView(contract.contractId)}>
                        Trả xe
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </StaffLayout>
  );
};

export default StaffReturnQueuePage;

