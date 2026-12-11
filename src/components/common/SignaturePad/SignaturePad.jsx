import { useRef, useState, useEffect, useCallback } from 'react';
import { isSignatureImage } from './signatureUtils';
import './SignaturePad.css';

const CANVAS_WIDTH = 720;
const CANVAS_HEIGHT = 210;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2MB
const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export const SignatureDisplay = ({ value, alt = 'Chữ ký', emptyText = 'Chưa ký', compact = false }) => {
  if (!value || !String(value).trim()) {
    return <span className="evr-sig-empty">{emptyText}</span>;
  }
  if (isSignatureImage(value)) {
    return (
      <div className={`evr-sig-preview${compact ? ' evr-sig-preview--compact' : ''}`}>
        <img src={value} alt={alt} className="evr-sig-preview__img" />
      </div>
    );
  }
  return <span className="evr-sig-text-fallback">{value}</span>;
};

const normalizeSignatureFile = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh chữ ký.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp tải lên không phải hình ảnh hợp lệ.'));
      img.onload = () => {
        const padding = 16;
        const maxW = CANVAS_WIDTH - padding * 2;
        const maxH = CANVAS_HEIGHT - padding * 2;
        const scale = Math.min(maxW / img.width, maxH / img.height, 1);
        const drawW = Math.round(img.width * scale);
        const drawH = Math.round(img.height * scale);
        const offsetX = Math.round((CANVAS_WIDTH - drawW) / 2);
        const offsetY = Math.round((CANVAS_HEIGHT - drawH) / 2);

        const offscreen = document.createElement('canvas');
        offscreen.width = CANVAS_WIDTH;
        offscreen.height = CANVAS_HEIGHT;
        const ctx = offscreen.getContext('2d');
        ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        resolve(offscreen.toDataURL('image/png'));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

const SignaturePad = ({
  label = 'Chữ ký xác nhận',
  value = '',
  onChange,
  required = false,
  disabled = false,
  error = '',
  helperText = 'Ký tay trực tiếp hoặc tải ảnh chữ ký điện tử (PNG, JPG, WEBP — tối đa 2MB).',
  signerName = '',
}) => {
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef(null);
  const hasStrokeRef = useRef(Boolean(isSignatureImage(value)));

  const [mode, setMode] = useState('draw'); // 'draw' | 'upload'
  const [hasSigned, setHasSigned] = useState(() => Boolean(isSignatureImage(value)));
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Keep canvas in sync when switching back to draw mode or when value changes externally
  useEffect(() => {
    const validImg = isSignatureImage(value);
    setHasSigned(validImg);
    hasStrokeRef.current = validImg;

    if (mode !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!validImg) {
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      return;
    }
    if (!isDrawingRef.current) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.drawImage(img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      };
      img.src = value;
    }
  }, [value, mode]);

  const getPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * CANVAS_WIDTH) / rect.width,
      y: ((e.clientY - rect.top) * CANVAS_HEIGHT) / rect.height,
    };
  };

  const handlePointerDown = (e) => {
    if (disabled) return;
    e.preventDefault();
    setUploadError('');
    const canvas = canvasRef.current;
    canvas.setPointerCapture?.(e.pointerId);
    const ctx = canvas.getContext('2d');
    const pt = getPoint(e);

    isDrawingRef.current = true;
    lastPointRef.current = pt;

    ctx.strokeStyle = '#0f172a';
    ctx.fillStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 1.5, 0, Math.PI * 2);
    ctx.fill();

    if (!hasStrokeRef.current) {
      hasStrokeRef.current = true;
      setHasSigned(true);
    }
    setUploadedFileName('');
  };

  const handlePointerMove = (e) => {
    if (!isDrawingRef.current || disabled) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pt = getPoint(e);
    const prev = lastPointRef.current || pt;

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    const midX = (prev.x + pt.x) / 2;
    const midY = (prev.y + pt.y) / 2;
    ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPointRef.current = pt;
  };

  const finishStroke = useCallback(() => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (canvas && hasStrokeRef.current) {
      const dataUrl = canvas.toDataURL('image/png');
      onChange?.(dataUrl);
    }
  }, [onChange]);

  const handleClear = () => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    hasStrokeRef.current = false;
    setHasSigned(false);
    setUploadedFileName('');
    setUploadError('');
    onChange?.('');
  };

  const processFile = async (file) => {
    if (!file || disabled) return;
    setUploadError('');

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setUploadError('Chỉ hỗ trợ ảnh chữ ký định dạng PNG, JPG hoặc WEBP.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('Ảnh chữ ký vượt quá 2MB. Vui lòng chọn ảnh nhẹ hơn.');
      return;
    }

    try {
      const normalizedDataUrl = await normalizeSignatureFile(file);
      hasStrokeRef.current = true;
      setHasSigned(true);
      setUploadedFileName(file.name);
      onChange?.(normalizedDataUrl);
    } catch (err) {
      setUploadError(err.message || 'Không thể xử lý ảnh chữ ký.');
    }
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (disabled) return;
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const displayError = uploadError || error;

  return (
    <div className={`evr-sig-pad${displayError ? ' evr-sig-pad--error' : ''}${disabled ? ' evr-sig-pad--disabled' : ''}`}>
      <div className="evr-sig-pad__header">
        <div className="evr-sig-pad__title-wrap">
          <span className="evr-sig-pad__label">
            {label}
            {required && <span className="text-danger"> *</span>}
          </span>
          <span className={`evr-sig-pad__status${hasSigned ? ' evr-sig-pad__status--signed' : ''}`}>
            {hasSigned ? '✓ Đã có chữ ký' : 'Chưa ký'}
          </span>
        </div>

        <div className="evr-sig-pad__controls">
          <div className="evr-sig-pad__tabs" role="tablist" aria-label="Phương thức ký">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'draw'}
              className={`evr-sig-pad__tab${mode === 'draw' ? ' evr-sig-pad__tab--active' : ''}`}
              onClick={() => {
                setMode('draw');
                setUploadError('');
              }}
              disabled={disabled}
            >
              Ký tay
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'upload'}
              className={`evr-sig-pad__tab${mode === 'upload' ? ' evr-sig-pad__tab--active' : ''}`}
              onClick={() => {
                setMode('upload');
                setUploadError('');
              }}
              disabled={disabled}
            >
              Tải chữ ký điện tử
            </button>
          </div>

          <button
            type="button"
            className="evr-sig-pad__clear-btn"
            onClick={handleClear}
            disabled={disabled || !hasSigned}
          >
            {mode === 'upload' ? 'Xóa' : 'Ký lại'}
          </button>
        </div>
      </div>

      {mode === 'draw' ? (
        <div className="evr-sig-pad__canvas-wrap">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="evr-sig-pad__canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
          />
          <div className="evr-sig-pad__baseline" aria-hidden="true" />
          {!hasSigned && (
            <div className="evr-sig-pad__placeholder" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
              <span>Ký tay trực tiếp tại khung này</span>
            </div>
          )}
          {signerName && (
            <span className="evr-sig-pad__signer-caption" aria-hidden="true">
              Người ký: {signerName}
            </span>
          )}
        </div>
      ) : (
        <div
          className={`evr-sig-pad__upload-zone${isDraggingFile ? ' evr-sig-pad__upload-zone--drag' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="evr-sig-pad__file-input"
            onChange={handleFileInputChange}
            disabled={disabled}
          />

          {hasSigned && isSignatureImage(value) ? (
            <div className="evr-sig-pad__uploaded-preview">
              <img src={value} alt="Chữ ký điện tử đã tải lên" className="evr-sig-pad__uploaded-img" />
              <div className="evr-sig-pad__uploaded-bar">
                <span className="evr-sig-pad__uploaded-name">
                  {uploadedFileName ? `Tệp: ${uploadedFileName}` : 'Chữ ký điện tử hiện tại'}
                </span>
                <button
                  type="button"
                  className="evr-sig-pad__upload-btn"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={disabled}
                >
                  Đổi ảnh chữ ký
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="evr-sig-pad__upload-prompt"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <strong>Bấm để chọn ảnh chữ ký điện tử</strong>
              <span>hoặc kéo thả tệp PNG, JPG, WEBP vào đây (tối đa 2MB)</span>
            </button>
          )}
        </div>
      )}

      {displayError ? (
        <div className="evr-sig-pad__error">{displayError}</div>
      ) : (
        helperText && <div className="evr-sig-pad__helper">{helperText}</div>
      )}
    </div>
  );
};

export default SignaturePad;
