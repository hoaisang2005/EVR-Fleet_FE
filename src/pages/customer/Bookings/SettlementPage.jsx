import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { contractService } from '@services/contract.service';
import { useAuth } from '@contexts/AuthContext';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';

const PAYMENT_METHODS = [
  { value: 'VNPAY', label: 'Chuyển khoản VietQR / VNPay' },
  { value: 'E_WALLET', label: 'Ví điện tử (MoMo / ZaloPay)' },
  { value: 'CASH', label: 'Tiền mặt tại trạm' },
  { value: 'CARD', label: 'Thẻ ngân hàng (POS)' },
];

const DEPOSIT_STATUS_LABELS = {
  HELD: 'Đang giữ cọc (có thể đối trừ trực tiếp vào hóa đơn)',
  REFUNDED: 'Đã hoàn cọc 100%',
  FULLY_DEDUCTED: 'Đã đối trừ vào hóa đơn thuê xe',
  FORFEITED: 'Đã khấu trừ vào chi phí phát sinh',
};

const SettlementPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [contract, setContract] = useState(null);
  const [depositPayment, setDepositPayment] = useState(null);
  const [settled, setSettled] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('VNPAY');
  const [applyDeposit, setApplyDeposit] = useState(true);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const fetchContract = async () => {
      try {
        const details = await contractService.getContractDetails(id);
        if (details?.contract) {
          setContract(details.contract);
          setDepositPayment(details.depositPayment || null);
          setSettled(Boolean(details.settled));
        } else {
          const data = await contractService.getContract(id);
          setContract(data);
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải thông tin hợp đồng.');
      } finally {
        setLoading(false);
      }
    };

    fetchContract();
  }, [id]);

  const handleSettle = async () => {
    setError(null);
    setSuccess(null);
    setProcessing(true);

    try {
      const result = await contractService.settleContract(id, user.userId, paymentMethod, applyDeposit);
      setSettled(true);
      setSuccess(
        result?.alreadySettled
          ? 'Hợp đồng này đã được thanh toán đủ trước đó!'
          : `Tất toán hợp đồng thành công! ${
              Number(result?.depositApplied || 0) > 0
                ? `Đã đối trừ ${Number(result.depositApplied).toLocaleString('vi-VN')} ₫ tiền cọc, thanh toán phần còn lại ${Number(result?.remainingDue || 0).toLocaleString('vi-VN')} ₫.`
                : ''
            } Đang chuyển về lịch sử hợp đồng...`
      );
      setTimeout(() => {
        navigate('/contracts/history');
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể hoàn tất tất toán hợp đồng.');
    } finally {
      setProcessing(false);
    }
  };

  const totalRental = Number(contract?.totalPrice || 0);
  const depositAmount = Number(depositPayment?.amount || 0);
  const canApplyDeposit = Boolean(depositPayment && depositPayment.status === 'HELD' && depositAmount > 0);
  const depositDeducted =
    depositPayment?.status === 'FULLY_DEDUCTED'
      ? Math.min(totalRental, depositAmount)
      : canApplyDeposit && applyDeposit
      ? Math.min(totalRental, depositAmount)
      : 0;
  const remainingPayable = Math.max(0, totalRental - depositDeducted);

  return (
    <CustomerLayout>
      <div className="container py-4">
        <div className="row">
          <div className="col-lg-8 mx-auto">
            {loading ? (
              <div className="d-flex justify-content-center py-5">
                <LoadingSpinner />
              </div>
            ) : !contract ? (
              <ErrorMessage message={error || 'Không tìm thấy hợp đồng.'} />
            ) : (
              <div className="card shadow-sm border-0" style={{ borderRadius: '20px', overflow: 'hidden' }}>
                <div className="card-header bg-white py-3 px-4 border-bottom">
                  <span className="text-uppercase fw-bold" style={{ fontSize: '0.75rem', color: '#0f766e', letterSpacing: '0.08em' }}>
                    Quyết toán hợp đồng thuê xe
                  </span>
                  <h3 className="mb-0 mt-1">Tất toán Hợp đồng #{contract.contractId}</h3>
                </div>
                <div className="card-body p-4">
                  <ErrorMessage message={error} onDismiss={() => setError(null)} />
                  <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

                  <div className="list-group list-group-flush mb-4">
                    <div className="list-group-item d-flex justify-content-between px-0">
                      <span className="text-muted">Phương tiện</span>
                      <strong>
                        {contract.vehicle?.model?.modelName || contract.vehicle?.model?.name || 'Xe điện'} —{' '}
                        {contract.vehicle?.plateNumber || 'N/A'}
                      </strong>
                    </div>
                    <div className="list-group-item d-flex justify-content-between px-0">
                      <span className="text-muted">Chi nhánh nhận / trả</span>
                      <strong>{contract.station?.name || '—'}</strong>
                    </div>
                    <div className="list-group-item d-flex justify-content-between px-0">
                      <span className="text-muted">Tổng chi phí thuê xe</span>
                      <strong style={{ fontSize: '1.1rem', color: '#0a2540' }}>
                        {totalRental.toLocaleString('vi-VN')} ₫
                      </strong>
                    </div>
                    {depositPayment && (
                      <div className="list-group-item d-flex justify-content-between px-0">
                        <span className="text-muted">
                          Tiền cọc (30% — {DEPOSIT_STATUS_LABELS[depositPayment.status] || depositPayment.status})
                        </span>
                        <strong className="text-success">
                          {depositDeducted > 0 ? `- ${depositDeducted.toLocaleString('vi-VN')} ₫` : `${depositAmount.toLocaleString('vi-VN')} ₫`}
                        </strong>
                      </div>
                    )}
                    <div className="list-group-item d-flex justify-content-between px-0 bg-light rounded px-3 mt-2">
                      <span className="fw-bold text-dark">Số tiền còn lại cần thanh toán</span>
                      <strong style={{ fontSize: '1.25rem', color: '#0f766e' }}>
                        {remainingPayable.toLocaleString('vi-VN')} ₫
                      </strong>
                    </div>
                  </div>

                  {!settled && canApplyDeposit && (
                    <div className="form-check mb-4 p-3 rounded border" style={{ background: '#f0fdf4' }}>
                      <input
                        id="apply-deposit-checkbox"
                        type="checkbox"
                        className="form-check-input ms-0 me-2"
                        checked={applyDeposit}
                        onChange={(e) => setApplyDeposit(e.target.checked)}
                        disabled={processing}
                      />
                      <label htmlFor="apply-deposit-checkbox" className="form-check-label fw-semibold text-success">
                        Đối trừ trực tiếp tiền cọc 30% ({depositAmount.toLocaleString('vi-VN')} ₫) vào hóa đơn thuê xe (chỉ thanh toán phần còn lại)
                      </label>
                    </div>
                  )}

                  {settled ? (
                    <div className="alert alert-success mb-4" role="status">
                      ✓ Hợp đồng này đã được thanh toán đủ. Bạn không cần thanh toán thêm.
                    </div>
                  ) : (
                    <>
                      <div className="mb-4">
                        <label htmlFor="settlement-method" className="form-label fw-semibold">
                          Chọn phương thức thanh toán
                        </label>
                        <select
                          id="settlement-method"
                          className="form-select"
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                          disabled={processing}
                        >
                          {PAYMENT_METHODS.map((m) => (
                            <option key={m.value} value={m.value}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="alert alert-info small mb-4">
                        Phụ phí trả xe trễ hạn (nếu có) sẽ được hệ thống tự động tính theo Điều 4 Hợp đồng. Tiền cọc giữ chỗ được hoàn lại 100% khi bàn giao xe nguyên vẹn theo biên bản <strong>POST_RENTAL</strong>.
                      </div>
                    </>
                  )}

                  <div className="d-flex gap-2 flex-wrap">
                    {!settled && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleSettle}
                        disabled={processing}
                      >
                        {processing ? <LoadingSpinner size="sm" /> : `Xác nhận thanh toán (${remainingPayable.toLocaleString('vi-VN')} ₫)`}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => navigate(`/contracts/${id}`)}
                    >
                      Quay lại chi tiết hợp đồng
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </CustomerLayout>
  );
};

export default SettlementPage;
