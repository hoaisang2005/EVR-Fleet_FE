import { useRef, useState } from 'react';
import { resolveMediaUrl } from '@utils/mediaUrl';
import './ImageUploadBox.css';

const MAX_RAW_BYTES = 5 * 1024 * 1024; // 5MB raw before compression
const MAX_DIMENSION = 1080;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const compressImageFile = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp tải lên không phải hình ảnh hợp lệ.'));
      img.onload = () => {
        const scale = Math.min(MAX_DIMENSION / img.width, MAX_DIMENSION / img.height, 1);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

const ImageUploadBox = ({
  label,
  value = '',
  onChange,
  helperText = 'Hỗ trợ PNG, JPG, WEBP (tối đa 5MB).',
  required = false,
  disabled = false,
}) => {
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  const previewSrc = resolveMediaUrl(value);
  const isPreviewable = Boolean(previewSrc);

  const handleFile = async (file) => {
    if (!file || disabled) return;
    setError('');
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Chỉ hỗ trợ ảnh định dạng PNG, JPG hoặc WEBP.');
      return;
    }
    if (file.size > MAX_RAW_BYTES) {
      setError('Dung lượng ảnh vượt quá 5MB. Vui lòng chọn ảnh nhỏ hơn.');
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      setFileName(file.name);
      onChange?.(compressed);
    } catch (err) {
      setError(err.message || 'Không thể xử lý ảnh.');
    }
  };

  return (
    <div className="evr-img-upload">
      <div className="evr-img-upload__header">
        <span className="evr-img-upload__label">
          {label}
          {required && <span className="text-danger"> *</span>}
        </span>
        <span className={`evr-img-upload__badge${value ? ' evr-img-upload__badge--ready' : ''}`}>
          {value ? '✓ Đã tải ảnh' : 'Chưa tải ảnh'}
        </span>
      </div>

      <div
        className={`evr-img-upload__zone${dragging ? ' evr-img-upload__zone--drag' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer?.files?.[0];
          if (f) handleFile(f);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="evr-img-upload__input"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
          disabled={disabled}
        />

        {isPreviewable ? (
          <div className="evr-img-upload__preview">
            <img src={previewSrc} alt={label} className="evr-img-upload__img" />
            <div className="evr-img-upload__bar">
              <span className="evr-img-upload__name">{fileName || 'Ảnh đã lưu trên hồ sơ'}</span>
              <div className="evr-img-upload__btns">
                <button
                  type="button"
                  className="evr-img-upload__btn"
                  onClick={() => inputRef.current?.click()}
                  disabled={disabled}
                >
                  Đổi ảnh
                </button>
                <button
                  type="button"
                  className="evr-img-upload__btn evr-img-upload__btn--danger"
                  onClick={() => {
                    if (inputRef.current) inputRef.current.value = '';
                    setFileName('');
                    onChange?.('');
                  }}
                  disabled={disabled}
                >
                  Xóa
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="evr-img-upload__prompt"
            onClick={() => inputRef.current?.click()}
            disabled={disabled}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
            <strong>Bấm để tải ảnh hoặc kéo thả vào đây</strong>
            <span>{helperText}</span>
          </button>
        )}
      </div>

      {error && <div className="evr-img-upload__error">{error}</div>}
    </div>
  );
};

export default ImageUploadBox;
