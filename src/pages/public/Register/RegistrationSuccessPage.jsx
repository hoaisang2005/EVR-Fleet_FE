import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import MainLayout from '@components/layout/MainLayout/MainLayout';
import { authService } from '@services/auth.service';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import LoadingSpinner from '@components/common/LoadingSpinner';
import './RegistrationSuccessPage.css';

const RegistrationSuccessPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || '';
  const initialAutoVerified = Boolean(location.state?.autoVerified);
  const initialDevOtp = location.state?.devOtp || '';

  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState(initialDevOtp);
  const [verified, setVerified] = useState(initialAutoVerified);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  useEffect(() => {
    if (!email) {
      navigate('/register', { replace: true });
    }
  }, [email, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleOtpChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtp(digitsOnly);
    setError(null);
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setError('Vui lòng nhập đủ 6 chữ số mã OTP.');
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await authService.verifyOtp(email, otp);
      setVerified(true);
      setSuccessMsg(res?.message || 'Xác thực tài khoản thành công! Đang chuyển sang trang đăng nhập...');
      setTimeout(() => {
        navigate('/login?verified=true');
      }, 1500);
    } catch (err) {
      setError(err?.response?.data?.message || 'Mã OTP không chính xác hoặc đã hết hạn.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || resending) return;
    setError(null);
    setSuccessMsg(null);
    setResending(true);
    try {
      const res = await authService.resendOtp(email);
      if (res?.devOtp) {
        setDevOtp(res.devOtp);
        setOtp('');
      }
      setSuccessMsg(res?.message || 'Mã OTP mới đã được gửi đến email của bạn.');
      setCooldown(60);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể gửi lại mã OTP. Vui lòng thử lại.');
    } finally {
      setResending(false);
    }
  };

  return (
    <MainLayout>
      <div className="registration-success-page">
        <div className="registration-success-page__glow" aria-hidden="true" />
        <div className="container registration-success-page__wrapper">
          <div className="registration-success-card">
            <div className="registration-success-card__icon">
              <svg
                width="80"
                height="80"
                viewBox="0 0 80 80"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <circle cx="40" cy="40" r="40" fill="url(#gradient)" />
                <path
                  d="M25 40L35 50L55 30"
                  stroke="white"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <defs>
                  <linearGradient id="gradient" x1="0" y1="0" x2="80" y2="80">
                    <stop offset="0%" stopColor="var(--evr-primary)" />
                    <stop offset="100%" stopColor="var(--evr-primary-hover)" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            <h1 className="registration-success-card__title">
              {verified ? 'Kích hoạt tài khoản thành công!' : 'Xác thực mã OTP'}
            </h1>
            <p className="registration-success-card__subtitle">
              {verified
                ? 'Tài khoản EVR Fleet của bạn đã sẵn sàng sử dụng'
                : 'Nhập mã OTP 6 chữ số vừa được gửi tới email của bạn để hoàn tất đăng ký'}
            </p>

            <ErrorMessage message={error} onDismiss={() => setError(null)} />
            <SuccessMessage message={successMsg} onDismiss={() => setSuccessMsg(null)} />

            <div className="registration-success-card__message">
              <div className="email-notification">
                <div className="email-notification__icon">{verified ? '✅' : devOtp ? '🛠️' : '🔐'}</div>
                <div className="email-notification__content">
                  <h3>
                    {verified
                      ? 'Tài khoản đã được kích hoạt'
                      : devOtp
                        ? 'Chế độ Dev — Mã OTP hiển thị trực tiếp'
                        : 'Mã OTP đã được gửi đến email'}
                  </h3>
                  {verified ? (
                    <>
                      <p>
                        Tài khoản <strong>{email || 'của bạn'}</strong> đã sẵn sàng sử dụng ngay lập tức.
                      </p>
                      <p className="email-notification__hint">
                        Bạn có thể bấm nút bên dưới để đăng nhập, thuê xe hoặc đặt lịch trụ sạc ngay bây giờ.
                      </p>
                    </>
                  ) : devOtp ? (
                    <>
                      <p>
                        Máy hiện chưa cấu hình file <code>EVR/.env</code> (SMTP), nên hệ thống hiển thị mã OTP cho tài khoản{' '}
                        <strong>{email || 'của bạn'}</strong> ngay bên dưới để test luồng xác thực:
                      </p>
                      <div className="dev-otp-banner" role="status" aria-live="polite">
                        <span className="dev-otp-banner__badge">DEV OTP</span>
                        <span className="dev-otp-banner__code">{devOtp}</span>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary dev-otp-banner__fill"
                          onClick={() => {
                            setOtp(devOtp);
                            setError(null);
                          }}
                        >
                          Điền nhanh mã
                        </button>
                      </div>
                      <p className="email-notification__hint">
                        Muốn gửi OTP qua Gmail thật? Tạo file <code>EVR/.env</code> từ <code>EVR/.env.example</code> rồi khởi động lại Backend.
                      </p>
                    </>
                  ) : (
                    <>
                      <p>
                        Chúng tôi đã gửi mã OTP 6 chữ số đến địa chỉ{' '}
                        <strong>{email || 'email của bạn'}</strong>.
                      </p>
                      <p className="email-notification__hint">
                        Mã OTP có hiệu lực trong 10 phút. Kiểm tra hộp thư đến (hoặc thư mục Spam).
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>

            {!verified && (
              <form className="otp-verify-form" onSubmit={handleVerifyOtp}>
                <label htmlFor="otp-code" className="otp-verify-form__label">
                  Nhập mã OTP 6 chữ số
                </label>
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={handleOtpChange}
                  placeholder="• • • • • •"
                  className="otp-verify-form__input"
                  disabled={submitting}
                  autoFocus
                />
                <div className="otp-verify-form__buttons">
                  <button
                    type="submit"
                    className="btn btn-primary btn-lg"
                    disabled={submitting || otp.length !== 6}
                  >
                    {submitting ? <LoadingSpinner size="sm" /> : 'Xác nhận mã OTP'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={handleResendOtp}
                    disabled={resending || cooldown > 0}
                  >
                    {resending
                      ? 'Đang gửi...'
                      : cooldown > 0
                        ? `Gửi lại mã (${cooldown}s)`
                        : 'Gửi lại mã OTP'}
                  </button>
                </div>
              </form>
            )}

            <div className="registration-success-card__actions">
              <Link to="/login" className={verified ? 'btn btn-primary btn-lg' : 'btn btn-outline-primary'}>
                Đi đến trang đăng nhập
              </Link>
              <Link to="/" className="btn btn-outline-secondary">
                Về trang chủ
              </Link>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};

export default RegistrationSuccessPage;
