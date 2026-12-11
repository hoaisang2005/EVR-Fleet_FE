import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '@components/layout/AdminLayout/AdminLayout';
import { contractService } from '@services/contract.service';
import { stationService } from '@services/station.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import { SignatureDisplay } from '@components/common/SignaturePad/SignaturePad';
import { formatIsoToDisplay } from '@utils/dateTime';

import './AdminContractsPage.css';

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'PENDING', label: 'Chờ nhận xe (PENDING)' },
  { value: 'ACTIVE', label: 'Đang thuê (ACTIVE)' },
  { value: 'COMPLETED', label: 'Hoàn tất (COMPLETED)' },
  { value: 'CANCELLED', label: 'Đã hủy (CANCELLED)' },
  { value: 'DENIED', label: 'Từ chối (DENIED)' },
];

const STATUS_LABELS = {
  PENDING: 'Chờ nhận xe',
  ACTIVE: 'Đang thuê',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  DENIED: 'Từ chối',
  VIOLATED: 'Vi phạm',
};

const formatDateTime = (raw) => {
  if (!raw) return '—';
  const viaIso = typeof raw === 'string' ? formatIsoToDisplay(raw, true) : '';
  if (viaIso) return viaIso;
  const d = new Date(raw);
  if (Number.isNaN(d.valueOf())) return String(raw);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const getBadgeClass = (status) => {
  const s = (status || '').toUpperCase();
  if (s === 'COMPLETED') return 'admin-contracts__badge--completed';
  if (s === 'ACTIVE') return 'admin-contracts__badge--active';
  if (s === 'PENDING') return 'admin-contracts__badge--pending';
  return 'admin-contracts__badge--muted';
};

const AdminContractsPage = () => {
  const navigate = useNavigate();
  const [contracts, setContracts] = useState([]);
  const [stats, setStats] = useState({ totalCount: 0, pendingCount: 0, activeCount: 0, completedCount: 0 });
  const [stations, setStations] = useState([]);
  const [stationFilter, setStationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    stationService
      .getStations()
      .then((res) => setStations(Array.isArray(res) ? res : []))
      .catch(() => {});
  }, []);

  const fetchContracts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await contractService.getAdminContracts(
        stationFilter ? Number(stationFilter) : null,
        statusFilter || null
      );
      setContracts(Array.isArray(data?.contracts) ? data.contracts : []);
      setStats({
        totalCount: data?.totalCount ?? 0,
        pendingCount: data?.pendingCount ?? 0,
        activeCount: data?.activeCount ?? 0,
        completedCount: data?.completedCount ?? 0,
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải danh sách hợp đồng toàn hệ thống.');
      setContracts([]);
    } finally {
      setLoading(false);
    }
  }, [stationFilter, statusFilter]);

  useEffect(() => {
    fetchContracts();
  }, [fetchContracts]);

  const filteredContracts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contracts;
    return contracts.filter((c) => {
      const idStr = String(c.contractId || '');
      const customer = (c.user?.name || '').toLowerCase();
      const email = (c.user?.email || '').toLowerCase();
      const plate = (c.vehicle?.plateNumber || '').toLowerCase();
      const model = (c.vehicle?.model?.modelName || '').toLowerCase();
      const station = (c.station?.name || '').toLowerCase();
      return (
        idStr.includes(q) ||
        customer.includes(q) ||
        email.includes(q) ||
        plate.includes(q) ||
        model.includes(q) ||
        station.includes(q)
      );
    });
  }, [contracts, search]);

  return (
    <AdminLayout>
      <div className="admin-contracts">
        <section className="admin-contracts__hero">
          <div>
            <span className="admin-contracts__eyebrow">Quản lý hợp đồng điện tử</span>
            <h1>Hợp đồng thuê xe toàn hệ thống</h1>
            <p>
              Giám sát toàn bộ hợp đồng thuê xe trên tất cả các trạm EVR Fleet, kiểm tra chữ ký điện tử hai bên, biên bản bàn giao và in lưu trữ PDF.
            </p>
          </div>
          <div className="admin-contracts__metrics">
            <div className="admin-contracts__metric">
              <span>Tổng hợp đồng</span>
              <strong>{stats.totalCount}</strong>
            </div>
            <div className="admin-contracts__metric">
              <span>Chờ nhận xe</span>
              <strong>{stats.pendingCount}</strong>
            </div>
            <div className="admin-contracts__metric">
              <span>Đang thuê</span>
              <strong>{stats.activeCount}</strong>
            </div>
            <div className="admin-contracts__metric">
              <span>Hoàn tất</span>
              <strong>{stats.completedCount}</strong>
            </div>
          </div>
        </section>

        <section className="admin-contracts__toolbar">
          <input
            type="text"
            className="admin-contracts__search"
            placeholder="Tìm mã HĐ, tên khách, email, biển số xe..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="admin-contracts__select"
            value={stationFilter}
            onChange={(e) => setStationFilter(e.target.value)}
          >
            <option value="">Tất cả các trạm</option>
            {stations.map((st) => (
              <option key={st.stationId} value={st.stationId}>
                {st.name}
              </option>
            ))}
          </select>
          <select
            className="admin-contracts__select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-outline-secondary" onClick={fetchContracts}>
            Làm mới
          </button>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <div className="admin-contracts__loading">
            <LoadingSpinner />
          </div>
        ) : filteredContracts.length === 0 ? (
          <div className="admin-contracts__empty">
            <h3>Không tìm thấy hợp đồng phù hợp</h3>
            <p>Thử thay đổi bộ lọc trạm, trạng thái hoặc từ khóa tìm kiếm.</p>
          </div>
        ) : (
          <section className="admin-contracts__table-wrap">
            <table className="admin-contracts__table">
              <thead>
                <tr>
                  <th>Mã HĐ</th>
                  <th>Khách hàng</th>
                  <th>Trạm</th>
                  <th>Xe</th>
                  <th>Thời gian thuê</th>
                  <th>Tổng tiền</th>
                  <th>Chữ ký khách</th>
                  <th>Chữ ký NV</th>
                  <th>Trạng thái</th>
                  <th>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {filteredContracts.map((c) => (
                  <tr key={c.contractId}>
                    <td><strong>#{c.contractId}</strong></td>
                    <td>
                      <div className="admin-contracts__cell">
                        <strong>{c.user?.name || 'Chưa cập nhật'}</strong>
                        <small>{c.user?.phone || c.user?.email || '—'}</small>
                      </div>
                    </td>
                    <td>{c.station?.name || '—'}</td>
                    <td>
                      <div className="admin-contracts__cell">
                        <span>{c.vehicle?.model?.modelName || 'EV'}</span>
                        <small>{c.vehicle?.plateNumber || '—'}</small>
                      </div>
                    </td>
                    <td>
                      <div className="admin-contracts__cell">
                        <span>{formatDateTime(c.startTime)}</span>
                        <small>→ {formatDateTime(c.endTime)}</small>
                      </div>
                    </td>
                    <td>
                      <strong>{c.totalPrice ? `${Number(c.totalPrice).toLocaleString('vi-VN')} ₫` : '—'}</strong>
                    </td>
                    <td>
                      <SignatureDisplay value={c.renterSignature} alt="Chữ ký khách" emptyText="—" compact />
                    </td>
                    <td>
                      <SignatureDisplay value={c.staffSignature} alt="Chữ ký NV" emptyText="—" compact />
                    </td>
                    <td>
                      <span className={`admin-contracts__badge ${getBadgeClass(c.status)}`}>
                        {STATUS_LABELS[c.status] || c.status || 'N/A'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => navigate(`/admin/contracts/${c.contractId}`)}
                      >
                        Xem hợp đồng
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminContractsPage;
