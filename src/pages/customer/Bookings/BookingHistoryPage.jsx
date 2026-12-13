import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import { contractService } from '@services/contract.service';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';

import './BookingHistoryPage.css';

const STATUS_TONE = {
  COMPLETED: 'positive',
  ACTIVE: 'info',
  PENDING: 'warning',
  CANCELLED: 'neutral',
  DENIED: 'danger',
  VIOLATED: 'danger',
};

const STATUS_LABEL = {
  COMPLETED: 'Hoàn tất',
  ACTIVE: 'Đang thuê',
  PENDING: 'Chờ nhận xe',
  CANCELLED: 'Đã hủy',
  DENIED: 'Đã từ chối',
  VIOLATED: 'Vi phạm',
};

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ nhận xe' },
  { value: 'ACTIVE', label: 'Đang thuê' },
  { value: 'COMPLETED', label: 'Hoàn tất' },
  { value: 'CANCELLED', label: 'Đã hủy' },
  { value: 'DENIED', label: 'Đã từ chối' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'price-high', label: 'Giá cao → thấp' },
  { value: 'price-low', label: 'Giá thấp → cao' },
];

const BookingHistoryPage = () => {
  const { user } = useAuth();
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const [size] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    const fetchContracts = async () => {
      if (!user?.userId) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const data = await contractService.getUserContractsAdvanced(
          user.userId,
          statusFilter || null,
          null,
          null,
          page,
          size
        );

        if (data && typeof data === 'object' && 'contracts' in data) {
          setContracts(Array.isArray(data.contracts) ? data.contracts : []);
          setTotalPages(data.totalPages || 0);
          setTotalCount(data.totalCount || 0);
        } else {
          const simpleData = await contractService.getUserContracts(user.userId);
          const allContracts = Array.isArray(simpleData) ? simpleData : [];
          setContracts(allContracts);
          setTotalPages(Math.ceil(allContracts.length / size));
          setTotalCount(allContracts.length);
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải danh sách hợp đồng thuê xe.');
        setContracts([]);
      } finally {
        setLoading(false);
      }
    };

    fetchContracts();
  }, [user, statusFilter, page, size]);

  const filteredAndSortedContracts = useMemo(() => {
    let result = [...contracts];

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (contract) =>
          contract.contractId?.toString().includes(query) ||
          contract.vehicle?.model?.modelName?.toLowerCase().includes(query) ||
          contract.vehicle?.plateNumber?.toLowerCase().includes(query) ||
          contract.station?.name?.toLowerCase().includes(query)
      );
    }

    switch (sortBy) {
      case 'newest':
        result.sort((a, b) => {
          const dateA = a.startTime ? new Date(a.startTime) : new Date(0);
          const dateB = b.startTime ? new Date(b.startTime) : new Date(0);
          return dateB - dateA;
        });
        break;
      case 'oldest':
        result.sort((a, b) => {
          const dateA = a.startTime ? new Date(a.startTime) : new Date(0);
          const dateB = b.startTime ? new Date(b.startTime) : new Date(0);
          return dateA - dateB;
        });
        break;
      case 'price-high':
        result.sort((a, b) => (b.totalPrice || 0) - (a.totalPrice || 0));
        break;
      case 'price-low':
        result.sort((a, b) => (a.totalPrice || 0) - (b.totalPrice || 0));
        break;
      default:
        break;
    }

    return result;
  }, [contracts, searchQuery, sortBy]);

  const metrics = useMemo(() => {
    if (!contracts.length) {
      return { total: 0, completed: 0, upcoming: 0, spent: 0 };
    }
    const total = contracts.length;
    const completed = contracts.filter((c) => c.status === 'COMPLETED').length;
    const upcoming = contracts.filter((c) => c.status === 'ACTIVE' || c.status === 'PENDING').length;
    const spent = contracts
      .filter((c) => c.status === 'COMPLETED')
      .reduce((sum, c) => sum + Number(c.totalPrice || 0), 0);
    return { total, completed, upcoming, spent };
  }, [contracts]);

  const handleStatusFilterChange = (e) => {
    setStatusFilter(e.target.value);
    setPage(0); // Reset to first page when filter changes
  };

  const handleSortChange = (e) => {
    setSortBy(e.target.value);
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const calculateDuration = (startTime, endTime) => {
    if (!startTime || !endTime) return '—';
    const start = new Date(startTime);
    const end = new Date(endTime);
    const diffMs = end - start;
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? `${diffDays} ngày` : '1 ngày';
  };

  return (
    <CustomerLayout>
      <div className="booking-history">
        <section className="booking-history__hero">
          <div className="booking-history__copy">
            <span className="booking-history__eyebrow">Hợp đồng thuê xe</span>
            <h1>Hợp đồng thuê xe của bạn</h1>
            <p>
              Theo dõi trực tiếp trạng thái hợp đồng, lịch nhận – trả xe và chi phí thanh toán. Cần đặt trạm sạc? Chuyển sang mục Đặt trạm sạc.
            </p>
          </div>
          <Link to="/contracts/create" className="booking-history__cta">
            + Tạo hợp đồng thuê xe
          </Link>
        </section>

        <section className="booking-history__metrics">
          <article>
            <span>Tổng hợp đồng</span>
            <strong>{metrics.total}</strong>
          </article>
          <article>
            <span>Hoàn tất</span>
            <strong>{metrics.completed}</strong>
          </article>
          <article>
            <span>Chờ / Đang thuê</span>
            <strong>{metrics.upcoming}</strong>
          </article>
          <article>
            <span>Chi tiêu</span>
            <strong>{metrics.spent.toLocaleString('vi-VN')} ₫</strong>
          </article>
        </section>

        {contracts.length > 0 && (
          <section className="booking-history__filters">
            <div className="booking-history__search">
              <input
                type="text"
                placeholder="Tìm kiếm theo mã hợp đồng, xe, biển số..."
                value={searchQuery}
                onChange={handleSearchChange}
                className="form-control"
              />
            </div>
            <div className="booking-history__filter-group">
              <label htmlFor="status-filter">Lọc theo trạng thái:</label>
              <select
                id="status-filter"
                value={statusFilter}
                onChange={handleStatusFilterChange}
                className="form-control"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="booking-history__filter-group">
              <label htmlFor="sort-filter">Sắp xếp:</label>
              <select
                id="sort-filter"
                value={sortBy}
                onChange={handleSortChange}
                className="form-control"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </section>
        )}

        <ErrorMessage message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <div className="booking-history__loading">
            <LoadingSpinner />
          </div>
        ) : filteredAndSortedContracts.length === 0 ? (
          <div className="booking-history__empty">
            <div className="booking-history__empty-icon">🚗</div>
            <h2>
              {searchQuery || statusFilter
                ? 'Không tìm thấy hợp đồng phù hợp'
                : 'Bạn chưa có hợp đồng thuê xe nào'}
            </h2>
            <p>
              {searchQuery || statusFilter
                ? 'Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm.'
                : 'Tạo hợp đồng đầu tiên để trải nghiệm xe điện cao cấp của EVR.'}
            </p>
            {!searchQuery && !statusFilter && (
              <Link to="/contracts/create" className="btn btn-primary">
                Thuê xe ngay
              </Link>
            )}
          </div>
        ) : (
          <>
            <section className="booking-history__list">
              {filteredAndSortedContracts.map((contract) => (
                <article className="booking-history__card" key={contract.contractId}>
                  <header>
                    <div>
                      <span className="booking-history__code">HĐ #{contract.contractId}</span>
                      <h2>{contract.vehicle?.model?.modelName || contract.vehicle?.model?.name || 'Mẫu xe EV'}</h2>
                      <p>{contract.vehicle?.plateNumber ? `Biển số ${contract.vehicle.plateNumber}` : 'Biển số đang cập nhật'}</p>
                    </div>
                    <span className={`booking-history__status booking-history__status--${STATUS_TONE[contract.status] || 'neutral'}`}>
                      {STATUS_LABEL[contract.status] || contract.status}
                    </span>
                  </header>

                  <div className="booking-history__meta">
                    <div>
                      <span>Nhận xe</span>
                      <strong>{formatDate(contract.startTime)}</strong>
                      <p>Tại {contract.station?.name || '—'}</p>
                    </div>
                    <div>
                      <span>Trả xe</span>
                      <strong>{formatDate(contract.endTime)}</strong>
                      <p>Thời gian: {calculateDuration(contract.startTime, contract.endTime)}</p>
                    </div>
                    <div>
                      <span>Tổng chi phí</span>
                      <strong>{contract.totalPrice ? `${Number(contract.totalPrice).toLocaleString('vi-VN')} ₫` : 'Đang cập nhật'}</strong>
                      <p>Đã bao gồm thuế và phí tiêu chuẩn.</p>
                    </div>
                  </div>

                  <footer>
                    <div className="booking-history__tags">
                      <span>Xe điện</span>
                      {contract.vehicle?.model?.brand && <span>{contract.vehicle.model.brand}</span>}
                      <span>{contract.signedAt ? 'Đã ký tại quầy' : 'Chờ ký tại trạm'}</span>
                    </div>
                    <div className="booking-history__actions">
                      <Link to={`/contracts/${contract.contractId}`} className="btn btn-outline-primary btn-sm">
                        Xem chi tiết
                      </Link>
                      {contract.status === 'PENDING' && (
                        <Link to={`/contracts/${contract.contractId}/modify`} className="btn btn-outline-secondary btn-sm">
                          Chỉnh sửa
                        </Link>
                      )}
                    </div>
                  </footer>
                </article>
              ))}
            </section>

            {totalPages > 1 && (
              <section className="booking-history__pagination">
                <button
                  className="btn btn-outline-primary"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                >
                  ← Trước
                </button>
                <span className="booking-history__pagination-info">
                  Trang {page + 1} / {totalPages} ({totalCount} hợp đồng)
                </span>
                <button
                  className="btn btn-outline-primary"
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page >= totalPages - 1}
                >
                  Sau →
                </button>
              </section>
            )}
          </>
        )}
      </div>
    </CustomerLayout>
  );
};

export default BookingHistoryPage;
