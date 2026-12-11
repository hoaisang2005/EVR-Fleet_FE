import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import { contractService } from '@services/contract.service';
import { useAuth } from '@contexts/AuthContext';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import { SignatureDisplay } from '@components/common/SignaturePad/SignaturePad';

import './ContractsManagementPage.css';

const sortByStartTime = (contracts) =>
  [...contracts].sort((a, b) => {
    const aTime = a?.startTime ? new Date(a.startTime).getTime() : 0;
    const bTime = b?.startTime ? new Date(b.startTime).getTime() : 0;
    return bTime - aTime;
  });

const formatDateTime = (dateString) => {
  if (!dateString) return '—';
  try {
    return new Date(dateString).toLocaleString(undefined, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
};

const ContractsManagementPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadContracts = useCallback(async () => {
    if (!user?.userId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await contractService.getStaffContracts(user.userId);
      let list = [];
      if (response?.contracts && Array.isArray(response.contracts)) {
        list = response.contracts.map((item) => ({
          ...(item.contract || item),
          handoverReports: item.handoverReports || [],
          payments: item.payments || [],
        }));
      } else if (Array.isArray(response)) {
        list = response;
      }
      setContracts(sortByStartTime(list));
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không thể tải danh sách hợp đồng.');
    } finally {
      setLoading(false);
    }
  }, [user?.userId]);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  const metrics = useMemo(() => ({
    total: contracts.length,
    pending: contracts.filter((c) => c.status === 'PENDING').length,
    active: contracts.filter((c) => c.status === 'ACTIVE').length,
    completed: contracts.filter((c) => c.status === 'COMPLETED').length,
  }), [contracts]);

  const filteredContracts = useMemo(() => {
    let filtered = contracts;
    if (statusFilter !== 'ALL') {
      filtered = filtered.filter((c) => c.status === statusFilter);
    }
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (c) =>
          c.contractId?.toString().includes(term) ||
          c.user?.name?.toLowerCase().includes(term) ||
          c.user?.email?.toLowerCase().includes(term) ||
          c.user?.phone?.toLowerCase().includes(term) ||
          c.vehicle?.plateNumber?.toLowerCase().includes(term) ||
          c.vehicle?.model?.modelName?.toLowerCase().includes(term)
      );
    }
    return filtered;
  }, [contracts, statusFilter, searchTerm]);

  const getStatusBadgeClass = (status) => {
    const s = (status || '').toLowerCase();
    if (s === 'pending') return 'contracts-management__badge--pending';
    if (s === 'active') return 'contracts-management__badge--confirmed';
    if (s === 'completed') return 'contracts-management__badge--completed';
    if (s === 'denied') return 'contracts-management__badge--denied';
    if (s === 'cancelled') return 'contracts-management__badge--cancelled';
    return '';
  };

  return (
    <StaffLayout>
      <div className="contracts-management">
        <section className="contracts-management__hero">
          <div>
            <span className="contracts-management__eyebrow">Quản lý hợp đồng thuê xe</span>
            <h1>Danh sách hợp đồng</h1>
            <p>Quản lý trực tiếp các hợp đồng thuê xe điện, ký bàn giao và biên bản nhận/trả xe tại trạm.</p>
          </div>
          <div className="contracts-management__hero-meta">
            <div><span>Tổng số</span><strong>{metrics.total}</strong></div>
            <div><span>Chờ duyệt</span><strong>{metrics.pending}</strong></div>
            <div><span>Đang thuê</span><strong>{metrics.active}</strong></div>
            <div><span>Hoàn thành</span><strong>{metrics.completed}</strong></div>
            <button type="button" className="btn btn-outline-secondary" onClick={loadContracts} disabled={loading}>
              {loading ? <LoadingSpinner size="sm" /> : 'Làm mới'}
            </button>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        <div className="contracts-management__filters">
          <div className="contracts-management__search">
            <input
              type="text"
              placeholder="Tìm kiếm theo mã hợp đồng, tên khách, email, SĐT, biển số..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="contracts-management__search-input"
            />
          </div>
          <div className="contracts-management__filter-group">
            <label htmlFor="statusFilter">Trạng thái:</label>
            <select
              id="statusFilter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="contracts-management__filter-select"
            >
              <option value="ALL">Tất cả</option>
              <option value="PENDING">Đang chờ (PENDING)</option>
              <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
              <option value="COMPLETED">Hoàn thành (COMPLETED)</option>
              <option value="DENIED">Đã từ chối (DENIED)</option>
              <option value="CANCELLED">Đã hủy (CANCELLED)</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="contracts-management__loading"><LoadingSpinner /></div>
        ) : filteredContracts.length === 0 ? (
          <div className="contracts-management__empty">
            <div className="contracts-management__empty-icon">📋</div>
            <h2>Chưa có hợp đồng phù hợp</h2>
            <p>Các hợp đồng thuê xe tại trạm sẽ hiển thị trực tiếp tại đây.</p>
          </div>
        ) : (
          <section className="contracts-management__table">
            <table>
              <thead>
                <tr>
                  <th>Mã hợp đồng</th>
                  <th>Khách hàng</th>
                  <th>Xe</th>
                  <th>Thời gian thuê</th>
                  <th>Chữ ký khách</th>
                  <th>Chữ ký staff</th>
                  <th>Ngày ký</th>
                  <th>Trạng thái</th>
                  <th>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {filteredContracts.map((contract) => (
                  <tr key={contract.contractId}>
                    <td><strong>#{contract.contractId}</strong></td>
                    <td>
                      <div className="contracts-management__cell">
                        <span>{contract.user?.name || 'Chưa cập nhật'}</span>
                        <small>{contract.user?.phone || contract.user?.email || '—'}</small>
                      </div>
                    </td>
                    <td>
                      <div className="contracts-management__cell">
                        <span>{contract.vehicle?.model?.modelName || 'EV'}</span>
                        <small>{contract.vehicle?.plateNumber || '—'}</small>
                      </div>
                    </td>
                    <td>
                      <div className="contracts-management__cell">
                        <span>{formatDateTime(contract.startTime)}</span>
                        <small>→ {formatDateTime(contract.endTime)}</small>
                      </div>
                    </td>
                    <td><SignatureDisplay value={contract.renterSignature} alt="Chữ ký khách" emptyText="—" compact /></td>
                    <td><SignatureDisplay value={contract.staffSignature} alt="Chữ ký nhân viên" emptyText="—" compact /></td>
                    <td>{formatDateTime(contract.signedAt)}</td>
                    <td>
                      <span className={`contracts-management__badge ${getStatusBadgeClass(contract.status)}`}>
                        {contract.status || 'N/A'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => navigate(`/staff/contracts/${contract.contractId}`)}
                      >
                        Xem chi tiết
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

export default ContractsManagementPage;
