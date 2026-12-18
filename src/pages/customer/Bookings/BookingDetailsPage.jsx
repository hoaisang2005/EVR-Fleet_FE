import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { contractService } from '@services/contract.service';
import { vehicleLifecycleService } from '@services/vehicleLifecycle.service';
import { useAuth } from '@contexts/AuthContext';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import ContractDocument from '@components/common/ContractDocument/ContractDocument';
import RefundRequestBox from '@components/common/RefundRequestBox';
import { getVehicleImage as getModelImage } from '@utils/vehicleImage';

import './BookingDetailsPage.css';

const STATUS_METADATA = {
  COMPLETED: { label: 'Hoàn tất', badge: 'status--completed', color: '#009968' },
  ACTIVE: { label: 'Đang thuê', badge: 'status--confirmed', color: '#006fd6' },
  PENDING: { label: 'Chờ nhận xe', badge: 'status--pending', color: '#c98500' },
  CANCELLED: { label: 'Đã hủy', badge: 'status--cancelled', color: '#6c757d' },
  DENIED: { label: 'Đã từ chối', badge: 'status--denied', color: '#dc3545' },
  VIOLATED: { label: 'Vi phạm', badge: 'status--denied', color: '#dc3545' },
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

const BookingDetailsPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [contract, setContract] = useState(null);
  const [depositPayment, setDepositPayment] = useState(null);
  const [lifecycle, setLifecycle] = useState(null);
  const [settled, setSettled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const fetchContract = async () => {
      try {
        const details = await contractService.getContractDetails(id);
        if (details && details.contract) {
          setContract(details.contract);
          setDepositPayment(details.depositPayment || null);
          setSettled(Boolean(details.settled));
        } else {
          const data = await contractService.getContract(id);
          setContract(data);
        }
        const lc = await vehicleLifecycleService.getContractLifecycle(id).catch(() => null);
        setLifecycle(lc);
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải chi tiết hợp đồng.');
      } finally {
        setLoading(false);
      }
    };

    fetchContract();
  }, [id]);

  const handleCancelContract = async () => {
    if (!user?.userId || !contract?.contractId) return;
    setCancelling(true);
    setError(null);
    try {
      const updated = await contractService.cancelContract(contract.contractId, user.userId);
      setContract(updated);
      setSuccess('Đã hủy hợp đồng thuê xe thành công.');
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể hủy hợp đồng.');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <CustomerLayout>
        <div className="booking-details">
          <div className="booking-details__loading">
            <LoadingSpinner />
          </div>
        </div>
      </CustomerLayout>
    );
  }

  if (!contract) {
    return (
      <CustomerLayout>
        <div className="booking-details">
          <div className="booking-details__empty">
            <h2>Không tìm thấy hợp đồng</h2>
            <p>Hợp đồng thuê xe bạn đang tìm kiếm không tồn tại hoặc đã bị xóa.</p>
            <Link to="/contracts/history" className="btn btn-primary">
              Quay lại danh sách hợp đồng
            </Link>
          </div>
        </div>
      </CustomerLayout>
    );
  }

  const statusInfo = STATUS_METADATA[contract.status] || {
    label: contract.status,
    badge: 'status--unknown',
    color: '#6c757d',
  };

  const vehicleImage = getModelImage(contract.vehicle);

  return (
    <CustomerLayout>
      <div className="booking-details">
        <div className="booking-details__header">
          <div>
            <span className="booking-details__eyebrow">Chi tiết hợp đồng thuê xe</span>
            <h1>Hợp đồng #{contract.contractId}</h1>
            <p>Thông tin chi tiết hợp đồng thuê xe trực tiếp của bạn</p>
          </div>
          <span
            className={`booking-details__status ${statusInfo.badge}`}
            style={{ '--status-color': statusInfo.color }}
          >
            {statusInfo.label}
          </span>
        </div>

        <div className="booking-details__content">
          <div className="booking-details__main">
            <ErrorMessage message={error} onDismiss={() => setError(null)} />
            <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

            <section className="booking-details__vehicle">
              <h2>Thông tin xe</h2>
              <div className="booking-details__vehicle-card">
                <div className="booking-details__vehicle-image">
                  <img src={vehicleImage} alt={contract.vehicle?.model?.modelName || 'EVR Vehicle'} />
                </div>
                <div className="booking-details__vehicle-info">
                  <div className="booking-details__vehicle-header">
                    <div>
                      <h3>{contract.vehicle?.model?.modelName || contract.vehicle?.model?.name || 'Mẫu xe EV'}</h3>
                      <p className="booking-details__vehicle-plate">Biển số: {contract.vehicle?.plateNumber || '—'}</p>
                    </div>
                    {contract.vehicle?.model?.brand && (
                      <span className="booking-details__vehicle-brand">{contract.vehicle.model.brand}</span>
                    )}
                  </div>
                  <div className="booking-details__vehicle-specs">
                    <div className="booking-details__spec-item">
                      <span className="booking-details__spec-label">Mức pin</span>
                      <strong className="booking-details__spec-value">
                        {contract.vehicle?.batteryLevel ?? 0}%
                      </strong>
                    </div>
                    <div className="booking-details__spec-item">
                      <span className="booking-details__spec-label">Trạng thái</span>
                      <strong className="booking-details__spec-value">
                        {contract.vehicle?.status || '—'}
                      </strong>
                    </div>
                    <div className="booking-details__spec-item">
                      <span className="booking-details__spec-label">Số km</span>
                      <strong className="booking-details__spec-value">
                        {contract.vehicle?.mileage ? `${contract.vehicle.mileage.toLocaleString('vi-VN')} km` : '—'}
                      </strong>
                    </div>
                    {contract.vehicle?.model?.vehicleType && (
                      <div className="booking-details__spec-item">
                        <span className="booking-details__spec-label">Loại xe</span>
                        <strong className="booking-details__spec-value">
                          {contract.vehicle.model.vehicleType}
                        </strong>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <section className="booking-details__trip">
              <h2>Thông tin hành trình</h2>
              <div className="booking-details__trip-grid">
                <div className="booking-details__trip-card">
                  <span className="booking-details__trip-label">Trạm nhận xe</span>
                  <strong className="booking-details__trip-value">{contract.station?.name || '—'}</strong>
                  <p className="booking-details__trip-detail">{contract.station?.address || '—'}</p>
                </div>
                <div className="booking-details__trip-card">
                  <span className="booking-details__trip-label">Thời gian nhận</span>
                  <strong className="booking-details__trip-value">{formatDate(contract.startTime)}</strong>
                  <p className="booking-details__trip-detail">Bắt đầu hợp đồng</p>
                </div>
                <div className="booking-details__trip-card">
                  <span className="booking-details__trip-label">Thời gian trả</span>
                  <strong className="booking-details__trip-value">{formatDate(contract.endTime)}</strong>
                  <p className="booking-details__trip-detail">Kết thúc hợp đồng</p>
                </div>
                <div className="booking-details__trip-card">
                  <span className="booking-details__trip-label">Thời lượng</span>
                  <strong className="booking-details__trip-value">
                    {calculateDuration(contract.startTime, contract.endTime)}
                  </strong>
                  <p className="booking-details__trip-detail">Tổng thời gian thuê</p>
                </div>
              </div>
            </section>

            <section className="booking-details__payment">
              <h2>Thông tin thanh toán &amp; Tiền cọc</h2>
              <div className="booking-details__payment-card">
                <div className="booking-details__payment-row">
                  <span>Giá thuê/ngày</span>
                  <strong>
                    {contract.totalPrice && contract.startTime && contract.endTime
                      ? `${Math.round(Number(contract.totalPrice) / Math.max(Math.ceil((new Date(contract.endTime) - new Date(contract.startTime)) / (1000 * 60 * 60 * 24)), 1)).toLocaleString('vi-VN')} ₫`
                      : '—'}
                  </strong>
                </div>
                <div className="booking-details__payment-row">
                  <span>Thời lượng</span>
                  <strong>{calculateDuration(contract.startTime, contract.endTime)}</strong>
                </div>
                <div className="booking-details__payment-divider" />
                <div className="booking-details__payment-row booking-details__payment-row--total">
                  <span>Tổng chi phí thuê</span>
                  <strong>{contract.totalPrice ? `${Number(contract.totalPrice).toLocaleString('vi-VN')} ₫` : '—'}</strong>
                </div>
                {depositPayment && (
                  <>
                    <div className="booking-details__payment-row">
                      <span>
                        Tiền cọc giữ xe (30%) •{' '}
                        <em>
                          {depositPayment.status === 'HELD'
                            ? 'Đang giữ cọc'
                            : depositPayment.status === 'REFUNDED'
                              ? 'Đã hoàn cọc 100%'
                              : depositPayment.status === 'FORFEITED'
                                ? 'Đã khấu trừ'
                                : depositPayment.status}
                        </em>
                      </span>
                      <strong className="text-success">
                        {Number(depositPayment.amount || 0).toLocaleString('vi-VN')} ₫
                      </strong>
                    </div>
                    {depositPayment.transactionRef && (
                      <div className="booking-details__payment-row">
                        <span>Mã giao dịch cọc</span>
                        <strong>{depositPayment.transactionRef}</strong>
                      </div>
                    )}
                    {depositPayment.status === 'HELD' && contract.totalPrice != null && (
                      <div className="booking-details__payment-row">
                        <span>Thực chi thêm dự kiến (nếu đối trừ cọc khi trả xe)</span>
                        <strong>
                          {Math.max(0, Number(contract.totalPrice) - Number(depositPayment.amount || 0)).toLocaleString('vi-VN')} ₫
                        </strong>
                      </div>
                    )}
                    {depositPayment.refundDate && (
                      <div className="booking-details__payment-row">
                        <span>Thời điểm hoàn cọc</span>
                        <strong>{formatDate(depositPayment.refundDate)}</strong>
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>

            <section className="booking-details__payment">
              <h2>Văn bản hợp đồng điện tử &amp; Hồ sơ lưu trữ</h2>
              {contract.status === 'PENDING' && (
                <div className="alert alert-info mb-3" role="status">
                  <strong>Phiếu hẹn nhận xe:</strong>{' '}
                  {depositPayment
                    ? `Đã đặt cọc ${Number(depositPayment.amount || 0).toLocaleString('vi-VN')} ₫ (${depositPayment.status}). `
                    : ''}
                  Vui lòng đến trạm <strong>{contract.station?.name}</strong> vào lúc{' '}
                  <strong>{formatDate(contract.startTime)}</strong> mang theo <strong>CCCD &amp; GPLX gốc</strong> để kiểm tra xe, ký hợp đồng và lưu hồ sơ bàn giao.
                </div>
              )}
              <ContractDocument
                contract={contract}
                depositPayment={depositPayment}
                showPrintButton
                title={`Hợp đồng thuê xe #${contract.contractId}`}
              />
            </section>

            {lifecycle &&
              ((lifecycle.inspectionReports?.length || 0) > 0 || (lifecycle.damages?.length || 0) > 0) && (
                <section className="booking-details__payment">
                  <h2>Biên bản bàn giao / Trả xe &amp; Hồ sơ tình trạng liên quan</h2>
                  <div className="booking-details__payment-card">
                    {lifecycle.inspectionReports?.length > 0 && (
                      <div className="mb-3">
                        <strong className="d-block mb-2">Biên bản kiểm tra ({lifecycle.inspectionReports.length}):</strong>
                        {lifecycle.inspectionReports.map((r) => (
                          <div key={r.reportId} className="border rounded p-2 mb-2 small bg-light">
                            <strong>{r.reportType === 'PRE_RENTAL' ? 'Bàn giao xe (Pre-Rental)' : 'Nhận lại xe (Post-Rental)'}</strong>{' '}
                            · {formatDate(r.reportTime)} · Pin: {r.battery ?? '—'}% · ODO: {r.mileage ?? '—'} km
                            <div>{r.damageDescription || r.exteriorNotes || 'Không ghi nhận bất thường.'}</div>
                          </div>
                        ))}
                      </div>
                    )}
                    {lifecycle.damages?.length > 0 && (
                      <div>
                        <strong className="d-block mb-2">Hồ sơ lỗi liên quan hợp đồng ({lifecycle.damages.length}):</strong>
                        {lifecycle.damages.map((d) => (
                          <div key={d.damageId} className="border rounded p-2 mb-2 small">
                            <code>{d.damageCode}</code> · <strong>{d.location}</strong> ({d.status}) — {d.description}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              )}
          </div>

          <aside className="booking-details__sidebar">
            <div className="booking-details__sidebar-card">
              <h3>Thông tin hợp đồng</h3>
              <div className="booking-details__info-list">
                <div className="booking-details__info-item">
                  <span>Mã hợp đồng</span>
                  <strong>#{contract.contractId}</strong>
                </div>
                <div className="booking-details__info-item">
                  <span>Trạng thái</span>
                  <strong className={statusInfo.badge}>{statusInfo.label}</strong>
                </div>
                <div className="booking-details__info-item">
                  <span>Ngày tạo</span>
                  <strong>{formatDate(contract.createdAt)}</strong>
                </div>
                <div className="booking-details__info-item">
                  <span>Ký điện tử</span>
                  <strong>{contract.signedAt ? formatDate(contract.signedAt) : 'Chưa ký'}</strong>
                </div>
              </div>
            </div>

            <div className="booking-details__sidebar-card">
              <h3>Hành động</h3>
              <div className="booking-details__actions">
                {contract.status === 'COMPLETED' && !settled && (
                  <Link to={`/contracts/${id}/settlement`} className="btn btn-primary w-100">
                    Thanh toán & quyết toán
                  </Link>
                )}
                {contract.status === 'COMPLETED' && settled && (
                  <div className="alert alert-success py-2 text-center mb-0" role="status">
                    ✓ Hợp đồng đã thanh toán đủ
                  </div>
                )}
                {contract.status === 'PENDING' && (
                  <>
                    <Link to={`/contracts/${id}/modify`} className="btn btn-outline-primary w-100">
                      Chỉnh sửa hợp đồng
                    </Link>
                    <button
                      type="button"
                      className="btn btn-outline-danger w-100"
                      onClick={handleCancelContract}
                      disabled={cancelling}
                    >
                      {cancelling ? 'Đang hủy...' : 'Hủy hợp đồng'}
                    </button>
                  </>
                )}
                <RefundRequestBox
                  userId={user?.userId}
                  targetType="CONTRACT"
                  targetId={contract.contractId}
                />
                <Link to="/contracts/history" className="btn btn-outline-secondary w-100">
                  Quay lại danh sách
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </CustomerLayout>
  );
};

export default BookingDetailsPage;
