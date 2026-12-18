import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import { contractService } from '@services/contract.service';
import { useAuth } from '@contexts/AuthContext';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';

import './StaffCheckInPage.css';

const StaffCheckInPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [denying, setDenying] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [showDenyModal, setShowDenyModal] = useState(false);
  const [denyReason, setDenyReason] = useState('');

  useEffect(() => {
    const fetchBooking = async () => {
      try {
        const data = await contractService.getContract(id);
        setBooking(data);
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải thông tin hợp đồng.');
      } finally {
        setLoading(false);
      }
    };

    fetchBooking();
  }, [id]);

  const handleCheckIn = async () => {
    setError(null);
    setSuccess(null);
    setProcessing(true);

    try {
      const updated = await contractService.checkIn(id, user.userId, { userId: user.userId });
      if (updated) setBooking(updated);
      setSuccess('Kích hoạt hợp đồng & bàn giao xe thành công.');
      setTimeout(() => {
        navigate('/staff/contracts/check-in');
      }, 1400);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể hoàn tất check-in.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDeny = async () => {
    if (!denyReason.trim()) {
      setError('Vui lòng nhập lý do từ chối.');
      return;
    }

    setError(null);
    setSuccess(null);
    setDenying(true);

    try {
      const updated = await contractService.denyContract(id, user.userId, denyReason);
      if (updated) setBooking(updated);
      setSuccess('Đã từ chối hợp đồng thành công. Khách hàng sẽ nhận được thông báo qua email.');
      setTimeout(() => {
        navigate('/staff/contracts/check-in');
      }, 1400);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể từ chối hợp đồng.');
    } finally {
      setDenying(false);
      setShowDenyModal(false);
      setDenyReason('');
    }
  };

  return (
    <StaffLayout>
      <div className="staff-checkin">
        <section className="staff-checkin__hero">
          <div>
            <span>Bàn giao xe (Hợp đồng)</span>
            <h1>Hợp đồng #{id}</h1>
            <p>Xác nhận thông tin, kiểm tra tình trạng xe và hoàn thành thủ tục nhận xe.</p>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        {loading ? (
          <div className="staff-checkin__loading">
            <LoadingSpinner />
          </div>
        ) : !booking ? (
          <div className="staff-checkin__empty">
            Không tìm thấy thông tin booking. Hãy quay lại danh sách check-in.
          </div>
        ) : (
          <div className="staff-checkin__details">
            <article>
              <header>
                <h2>Thông tin khách</h2>
              </header>
              <dl>
                <div>
                  <dt>Khách hàng</dt>
                  <dd>{booking.user?.name || 'Chưa cập nhật'}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{booking.user?.email || '—'}</dd>
                </div>
                <div>
                  <dt>Số điện thoại</dt>
                  <dd>{booking.user?.phone || '—'}</dd>
                </div>
              </dl>
            </article>

            <article>
              <header>
                <h2>Thông tin xe</h2>
              </header>
              <dl>
                <div>
                  <dt>Model</dt>
                  <dd>{booking.vehicle?.model?.modelName || booking.vehicle?.model?.name || 'EV'}</dd>
                </div>
                <div>
                  <dt>Biển số</dt>
                  <dd>{booking.vehicle?.plateNumber || '—'}</dd>
                </div>
                <div>
                  <dt>Trạm giao</dt>
                  <dd>{booking.station?.name || '—'}</dd>
                </div>
              </dl>
            </article>

            <article>
              <header>
                <h2>Thời gian</h2>
              </header>
              <dl>
                <div>
                  <dt>Nhận xe</dt>
                  <dd>{booking.startTime ? new Date(booking.startTime).toLocaleString() : '—'}</dd>
                </div>
                <div>
                  <dt>Trả xe</dt>
                  <dd>{booking.endTime ? new Date(booking.endTime).toLocaleString() : '—'}</dd>
                </div>
                <div>
                  <dt>Trạng thái hiện tại</dt>
                  <dd>{booking.status}</dd>
                </div>
              </dl>
            </article>
          </div>
        )}

        {!loading && booking ? (
          <>
            {booking.status === 'PENDING' && booking.startTime && new Date() < new Date(booking.startTime) && (
              <div className="alert alert-warning border-0 shadow-sm mb-3" role="alert">
                <strong>⏳ Chưa đến thời gian nhận xe theo hợp đồng:</strong> Hợp đồng bắt đầu lúc{' '}
                <strong>{new Date(booking.startTime).toLocaleString('vi-VN')}</strong>. Nhân viên không được kích hoạt hoặc bàn giao xe trước giờ hẹn.
              </div>
            )}
            <div className="staff-checkin__actions">
              {booking.status === 'PENDING' && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleCheckIn}
                    disabled={processing || denying || (booking.startTime && new Date() < new Date(booking.startTime))}
                  >
                    {processing ? <LoadingSpinner size="sm" /> : 'Kích hoạt hợp đồng & Giao xe'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setShowDenyModal(true)}
                    disabled={processing || denying}
                  >
                    Từ chối hợp đồng
                  </button>
                </>
              )}
              {booking.status === 'ACTIVE' && (
                <button type="button" className="btn btn-primary" disabled>
                  Đã bàn giao (ACTIVE)
                </button>
              )}
              {booking.status === 'DENIED' && (
                <button type="button" className="btn btn-danger" disabled>
                  Đã từ chối
                </button>
              )}
              <button type="button" className="btn btn-outline-secondary" onClick={() => navigate(-1)}>
                Quay lại
              </button>
            </div>

            {showDenyModal && (
              <div className="staff-checkin__modal-overlay" onClick={() => setShowDenyModal(false)}>
                <div className="staff-checkin__modal" onClick={(e) => e.stopPropagation()}>
                  <h3>Từ chối booking</h3>
                  <p>Vui lòng nhập lý do từ chối booking này:</p>
                  <textarea
                    className="staff-checkin__reason-input"
                    value={denyReason}
                    onChange={(e) => setDenyReason(e.target.value)}
                    placeholder="Ví dụ: Không đủ giấy tờ, Xe không sẵn sàng, Khách hàng không đủ điều kiện..."
                    rows={4}
                  />
                  <div className="staff-checkin__modal-actions">
                    <button 
                      type="button" 
                      className="btn btn-danger" 
                      onClick={handleDeny} 
                      disabled={denying || !denyReason.trim()}
                    >
                      {denying ? <LoadingSpinner size="sm" /> : 'Xác nhận từ chối'}
                    </button>
                    <button 
                      type="button" 
                      className="btn btn-outline-secondary"
                      onClick={() => {
                        setShowDenyModal(false);
                        setDenyReason('');
                      }}
                      disabled={denying}
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>
    </StaffLayout>
  );
};

export default StaffCheckInPage;

