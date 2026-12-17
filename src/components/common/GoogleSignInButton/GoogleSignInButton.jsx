import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { authService } from '@services/auth.service';
import { useAuth } from '@contexts/AuthContext';
import LoadingSpinner from '@components/common/LoadingSpinner';
import './GoogleSignInButton.css';

const GIS_SCRIPT_ID = 'google-identity-services-script';
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

const DEV_QUICK_ACCOUNTS = [
  {
    name: 'Lê Hoài Sang',
    email: 'lehoaisang8@gmail.com',
    note: 'Tạo mới hoặc đăng nhập bằng Gmail cá nhân',
  },
  {
    name: 'Nguyễn Thị Thùy',
    email: 'nguyenthuy@email.com',
    note: 'Tài khoản Customer mẫu có sẵn hợp đồng & lịch sạc',
  },
];

const loadGoogleScript = () =>
  new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve(window.google);
      return;
    }
    const existing = document.getElementById(GIS_SCRIPT_ID);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google), { once: true });
      existing.addEventListener('error', reject, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.id = GIS_SCRIPT_ID;
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google);
    script.onerror = () => reject(new Error('Không thể tải Google Identity Services.'));
    document.head.appendChild(script);
  });

const GoogleLogoIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z"
    />
    <path
      fill="#EA4335"
      d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76z"
    />
  </svg>
);

const GoogleSignInButton = ({ mode = 'signin', onSuccess, onError, disabled = false }) => {
  const { googleLogin } = useAuth();
  const buttonHostRef = useRef(null);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const googleLoginRef = useRef(googleLogin);

  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;
  googleLoginRef.current = googleLogin;

  const [config, setConfig] = useState(() => {
    const envClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
    return {
      loaded: false,
      enabled: Boolean(envClientId),
      clientId: envClientId,
      devMockEnabled: false,
    };
  });
  const [submitting, setSubmitting] = useState(false);
  const [gisFailed, setGisFailed] = useState(false);
  const [devModalOpen, setDevModalOpen] = useState(false);
  const [devEmail, setDevEmail] = useState('');
  const [devName, setDevName] = useState('');
  const [devFormError, setDevFormError] = useState(null);

  useEffect(() => {
    let active = true;
    authService
      .getGoogleConfig()
      .then((res) => {
        if (!active) return;
        const clientId = res?.clientId || import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
        setConfig({
          loaded: true,
          enabled: Boolean(clientId) && (res?.enabled !== false),
          clientId,
          devMockEnabled: Boolean(res?.devMockEnabled) && !clientId,
        });
      })
      .catch(() => {
        if (!active) return;
        const envClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
        setConfig({
          loaded: true,
          enabled: Boolean(envClientId),
          clientId: envClientId,
          devMockEnabled: false,
        });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!config.loaded || !config.enabled || !config.clientId || !buttonHostRef.current) {
      return undefined;
    }
    let cancelled = false;

    loadGoogleScript()
      .then((google) => {
        if (cancelled || !google?.accounts?.id || !buttonHostRef.current) return;
        setGisFailed(false);
        google.accounts.id.initialize({
          client_id: config.clientId,
          callback: async (response) => {
            if (!response?.credential) {
              onErrorRef.current?.('Không nhận được mã xác thực từ Google.');
              return;
            }
            setSubmitting(true);
            onErrorRef.current?.(null);
            try {
              const authResponse = await googleLoginRef.current({ credential: response.credential });
              onSuccessRef.current?.(authResponse);
            } catch (err) {
              onErrorRef.current?.(
                err?.response?.data?.message || 'Đăng nhập bằng Google thất bại. Vui lòng thử lại.'
              );
            } finally {
              setSubmitting(false);
            }
          },
        });

        buttonHostRef.current.innerHTML = '';
        const containerWidth = Math.min(400, Math.max(260, Math.floor(buttonHostRef.current.offsetWidth || 340)));
        google.accounts.id.renderButton(buttonHostRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: mode === 'signup' ? 'signup_with' : 'continue_with',
          shape: 'pill',
          locale: 'vi',
          width: containerWidth,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setGisFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [config.loaded, config.enabled, config.clientId, mode]);

  const submitDevGoogleLogin = async (emailToUse, nameToUse) => {
    const cleanedEmail = (emailToUse || '').trim();
    if (!cleanedEmail || !cleanedEmail.includes('@')) {
      setDevFormError('Vui lòng nhập địa chỉ email Google hợp lệ.');
      return;
    }
    setDevFormError(null);
    setSubmitting(true);
    onError?.(null);
    try {
      const authResponse = await googleLogin({
        devEmail: cleanedEmail,
        devName: (nameToUse || '').trim(),
      });
      setDevModalOpen(false);
      onSuccess?.(authResponse);
    } catch (err) {
      const msg = err?.response?.data?.message || 'Đăng nhập bằng Google thất bại. Vui lòng thử lại.';
      setDevFormError(msg);
      onError?.(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!config.loaded || (!config.enabled && !config.devMockEnabled)) {
    return null;
  }

  const buttonLabel = mode === 'signup' ? 'Đăng ký nhanh với Google' : 'Tiếp tục với Google';

  return (
    <div className="evr-google-auth">
      <div className="evr-google-auth__divider">
        <span>hoặc</span>
      </div>

      {config.enabled ? (
        <div className="evr-google-auth__gis-wrap">
          <div
            ref={buttonHostRef}
            className={`evr-google-auth__gis-host ${submitting || disabled ? 'is-disabled' : ''}`}
          />
          {submitting && (
            <div className="evr-google-auth__status">
              <LoadingSpinner size="sm" />
              <span>Đang xác thực tài khoản Google...</span>
            </div>
          )}
          {gisFailed && (
            <p className="evr-google-auth__fallback-note">
              Không thể tải nút Google Sign-In. Vui lòng kiểm tra kết nối mạng hoặc thử tải lại trang.
            </p>
          )}
        </div>
      ) : (
        <button
          type="button"
          className="evr-google-auth__btn"
          onClick={() => {
            setDevFormError(null);
            setDevModalOpen(true);
          }}
          disabled={disabled || submitting}
        >
          {submitting ? (
            <LoadingSpinner size="sm" />
          ) : (
            <>
              <GoogleLogoIcon />
              <span>{buttonLabel}</span>
              <span className="evr-google-auth__dev-pill">Dev</span>
            </>
          )}
        </button>
      )}

      {devModalOpen &&
        createPortal(
          <div
            className="evr-google-modal-backdrop"
            role="presentation"
            onClick={() => !submitting && setDevModalOpen(false)}
          >
            <div
              className="evr-google-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="evr-google-dev-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="evr-google-modal__header">
                <div className="evr-google-modal__brand">
                  <GoogleLogoIcon />
                  <div>
                    <h3 id="evr-google-dev-title">Chọn tài khoản Google</h3>
                    <span className="evr-google-modal__badge">Chế độ Dev (chưa cấu hình GOOGLE_CLIENT_ID)</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="evr-google-modal__close"
                  aria-label="Đóng"
                  onClick={() => setDevModalOpen(false)}
                  disabled={submitting}
                >
                  ✕
                </button>
              </div>

              {devFormError && <div className="evr-google-modal__error">{devFormError}</div>}

              <div className="evr-google-modal__accounts">
                {DEV_QUICK_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    className="evr-google-modal__account-btn"
                    disabled={submitting}
                    onClick={() => submitDevGoogleLogin(acc.email, acc.name)}
                  >
                    <span className="evr-google-modal__avatar">{acc.name.charAt(0).toUpperCase()}</span>
                    <span className="evr-google-modal__account-info">
                      <strong>{acc.name}</strong>
                      <span>{acc.email}</span>
                      <small>{acc.note}</small>
                    </span>
                  </button>
                ))}
              </div>

              <div className="evr-google-modal__custom">
                <h4>Hoặc nhập tài khoản Google khác</h4>
                <div className="evr-google-modal__fields">
                  <input
                    type="email"
                    className="form-control"
                    placeholder="Email Gmail (vd: user@gmail.com)"
                    value={devEmail}
                    onChange={(e) => {
                      setDevEmail(e.target.value);
                      setDevFormError(null);
                    }}
                    disabled={submitting}
                  />
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Họ và tên hiển thị (không bắt buộc)"
                    value={devName}
                    onChange={(e) => setDevName(e.target.value)}
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    className="btn btn-primary w-100"
                    disabled={submitting}
                    onClick={() => submitDevGoogleLogin(devEmail, devName)}
                  >
                    {submitting ? <LoadingSpinner size="sm" /> : 'Đăng nhập với tài khoản này'}
                  </button>
                </div>
              </div>

              <p className="evr-google-modal__hint">
                Muốn dùng cửa sổ Google OAuth thật? Thêm <code>GOOGLE_CLIENT_ID=...</code> vào file{' '}
                <code>EVR/.env</code> và khởi động lại Backend.
              </p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default GoogleSignInButton;
