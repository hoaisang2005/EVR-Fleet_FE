/**
 * Device-aware date & time helpers.
 * Automatically adapts display format and timezone to each user's personal machine/browser locale.
 */

export const formatLocalDate = (dateInput, options) => {
  if (!dateInput) return '—';
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.valueOf())) return String(dateInput);
  return date.toLocaleDateString(undefined, options);
};

export const formatLocalDateTime = (dateInput, options = {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
}) => {
  if (!dateInput) return '—';
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.valueOf())) return String(dateInput);
  return date.toLocaleString(undefined, options);
};

/**
 * Returns local YYYY-MM-DD (never UTC toISOString) matching the user's computer clock.
 */
export const getLocalDateInputValue = (dateInput = new Date()) => {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.valueOf())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Returns local YYYY-MM-DDTHH:mm matching the user's computer clock for <input type="datetime-local">.
 */
export const getLocalDateTimeInputValue = (dateInput = new Date()) => {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.valueOf())) return '';
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${getLocalDateInputValue(d)}T${hours}:${minutes}`;
};

const isValidCalendarDate = (year, month, day) => {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
};

/**
 * Converts ISO local string ('YYYY-MM-DD' or 'YYYY-MM-DDTHH:mm') to display string ('dd/mm/yyyy' or 'dd/mm/yyyy HH:mm').
 */
export const formatIsoToDisplay = (isoValue, includeTime = false) => {
  if (!isoValue || typeof isoValue !== 'string') return '';
  const match = isoValue.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2})?)?/);
  if (!match) return '';
  const [, yyyy, mm, dd, hh, min] = match;
  if (includeTime) {
    return `${dd}/${mm}/${yyyy} ${hh ?? '00'}:${min ?? '00'}`;
  }
  return `${dd}/${mm}/${yyyy}`;
};

/**
 * Parses a user-entered 'dd/mm/yyyy' (or 'dd/mm/yyyy HH:mm' 24h) string into ISO local string
 * ('YYYY-MM-DD' or 'YYYY-MM-DDTHH:mm'). Returns null if invalid or incomplete.
 */
export const parseDisplayToIso = (displayValue, includeTime = false) => {
  if (!displayValue || typeof displayValue !== 'string') return null;
  const trimmed = displayValue.trim();
  if (!trimmed) return null;

  // Also support pasting ISO strings directly
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2})?)?$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    const datePart = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    if (!includeTime) return datePart;
    if (isoMatch[4] === undefined || isoMatch[5] === undefined) return null;
    const hour = Number(isoMatch[4]);
    const minute = Number(isoMatch[5]);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    return `${datePart}T${isoMatch[4]}:${isoMatch[5]}`;
  }

  if (!includeTime) {
    const m = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (!m) return null;
    const day = Number(m[1]);
    const month = Number(m[2]);
    const year = Number(m[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  const m = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})\s+(\d{1,2}):(\d{1,2})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  if (!isValidCalendarDate(year, month, day)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
};
