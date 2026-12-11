const getApiOrigin = () => {
  const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';
  try {
    return new URL(apiUrl).origin;
  } catch {
    return 'http://localhost:8080';
  }
};

/**
 * Resolves a stored image value (base64 data URL, absolute URL, or backend relative upload path
 * like "uploads\\abc_cccd.jpg" / "/uploads/abc_cccd.jpg") into a browser-loadable <img src>.
 */
export const resolveMediaUrl = (raw) => {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  const normalized = trimmed.replace(/\\/g, '/');
  const stripped = normalized.replace(/^\/+/, '');
  if (stripped.startsWith('uploads/')) {
    return encodeURI(`${getApiOrigin()}/${stripped}`);
  }

  if (normalized.startsWith('/')) {
    return encodeURI(normalized);
  }

  return '';
};
