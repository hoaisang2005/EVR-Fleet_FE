import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { getLocalDateInputValue } from '@utils/dateTime';
import './DateTimeInput.css';

const WEEKDAYS_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const MONTHS_VI = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
  'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];
const HOURS_24 = Array.from({ length: 24 }, (_, i) => i);
const MINUTES_STEP_5 = Array.from({ length: 12 }, (_, i) => i * 5);

const pad2 = (n) => String(n).padStart(2, '0');

const parseIsoParts = (iso) => {
  if (!iso || typeof iso !== 'string') return null;
  const m = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!m) return null;
  return {
    year: Number(m[1]),
    month: Number(m[2]),
    day: Number(m[3]),
    hour: m[4] !== undefined ? Number(m[4]) : 0,
    minute: m[5] !== undefined ? Number(m[5]) : 0,
    dateOnly: `${m[1]}-${m[2]}-${m[3]}`,
  };
};

const roundUpTo5Min = (year, monthIndex, day, hour, minute) => {
  const d = new Date(year, monthIndex, day, hour, minute, 0, 0);
  const rem = d.getMinutes() % 5;
  if (rem !== 0) {
    d.setMinutes(d.getMinutes() + (5 - rem));
  }
  return {
    year: d.getFullYear(),
    monthIndex: d.getMonth(),
    day: d.getDate(),
    hour: d.getHours(),
    minute: d.getMinutes(),
  };
};

const DateTimeInput = ({
  type = 'date',
  id,
  name,
  value = '',
  onChange,
  onBlur,
  placeholder,
  className = '',
  disabled = false,
  required = false,
  min,
  max,
  onInvalidTextChange,
  ...restProps
}) => {
  const includeTime = type === 'datetime-local';
  const defaultPlaceholder = placeholder || (includeTime ? 'Chọn ngày & giờ (dd/mm/yyyy)' : 'Chọn ngày (dd/mm/yyyy)');

  const [isOpen, setIsOpen] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState(null);

  const wrapperRef = useRef(null);
  const popoverRef = useRef(null);
  const latestValueRef = useRef(value || '');

  const selectedParts = useMemo(() => parseIsoParts(value), [value]);
  const minParts = useMemo(() => parseIsoParts(min), [min]);
  const maxParts = useMemo(() => parseIsoParts(max), [max]);

  const [viewYear, setViewYear] = useState(() => selectedParts?.year || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (selectedParts ? selectedParts.month - 1 : new Date().getMonth()));

  useEffect(() => {
    latestValueRef.current = value || '';
    onInvalidTextChange?.(false);
  }, [value, onInvalidTextChange]);

  const emitChange = useCallback(
    (isoValue) => {
      latestValueRef.current = isoValue;
      onChange?.({
        target: {
          name: name || id || '',
          value: isoValue,
          id: id || name || '',
        },
      });
    },
    [onChange, name, id]
  );

  const updatePopoverPosition = useCallback(() => {
    if (!wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const isNarrow = window.innerWidth < 520;
    const popWidth = includeTime ? (isNarrow ? Math.min(320, window.innerWidth - 16) : 436) : 308;
    const popHeight = includeTime ? (isNarrow ? 470 : 356) : 332;
    const margin = 10;

    let top = rect.bottom + 8;
    if (top + popHeight > window.innerHeight - margin && rect.top - popHeight - 8 > margin) {
      top = rect.top - popHeight - 8;
    } else if (top + popHeight > window.innerHeight - margin) {
      top = Math.max(margin, window.innerHeight - popHeight - margin);
    }

    let left = rect.left;
    if (left + popWidth > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - popWidth - margin);
    }

    setPopoverStyle({ top, left, width: popWidth });
  }, [includeTime]);

  const closePopover = useCallback(
    (notifyBlur = true) => {
      setIsOpen(false);
      if (notifyBlur) {
        onBlur?.({
          target: { name: name || id || '', value: latestValueRef.current },
        });
      }
    },
    [onBlur, name, id]
  );

  const openPopover = useCallback(() => {
    if (disabled) return;
    const anchor = selectedParts || minParts || parseIsoParts(getLocalDateInputValue());
    if (anchor) {
      setViewYear(anchor.year);
      setViewMonth(anchor.month - 1);
    }
    updatePopoverPosition();
    setIsOpen(true);
  }, [disabled, selectedParts, minParts, updatePopoverPosition]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleOutside = (e) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target) &&
        popoverRef.current &&
        !popoverRef.current.contains(e.target)
      ) {
        closePopover(true);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        closePopover(true);
      }
    };
    const handleReposition = () => updatePopoverPosition();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen, updatePopoverPosition, closePopover]);

  const buildIso = (year, monthIndex, day, hour = 0, minute = 0) => {
    const datePart = `${String(year).padStart(4, '0')}-${pad2(monthIndex + 1)}-${pad2(day)}`;
    return includeTime ? `${datePart}T${pad2(hour)}:${pad2(minute)}` : datePart;
  };

  const clampTimeForDate = (year, monthIndex, day, hour, minute) => {
    const dateStr = `${String(year).padStart(4, '0')}-${pad2(monthIndex + 1)}-${pad2(day)}`;
    let h = hour;
    let m = minute;
    if (minParts && dateStr === minParts.dateOnly) {
      if (h < minParts.hour || (h === minParts.hour && m < minParts.minute)) {
        const snapped = roundUpTo5Min(minParts.year, minParts.month - 1, minParts.day, minParts.hour, minParts.minute);
        if (`${String(snapped.year).padStart(4, '0')}-${pad2(snapped.monthIndex + 1)}-${pad2(snapped.day)}` === dateStr) {
          h = snapped.hour;
          m = snapped.minute;
        } else {
          h = minParts.hour;
          m = minParts.minute;
        }
      }
    }
    if (maxParts && dateStr === maxParts.dateOnly) {
      if (h > maxParts.hour || (h === maxParts.hour && m > maxParts.minute)) {
        h = maxParts.hour;
        m = Math.floor(maxParts.minute / 5) * 5;
      }
    }
    return { hour: h, minute: m };
  };

  const getDefaultTime = () => {
    if (selectedParts) {
      return { hour: selectedParts.hour, minute: selectedParts.minute };
    }
    if (minParts) {
      const snapped = roundUpTo5Min(minParts.year, minParts.month - 1, minParts.day, minParts.hour, minParts.minute);
      return { hour: snapped.hour, minute: snapped.minute };
    }
    const now = new Date();
    const snapped = roundUpTo5Min(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
    return { hour: snapped.hour, minute: snapped.minute };
  };

  const handleSelectDay = (day) => {
    const { hour, minute } = getDefaultTime();
    const clamped = includeTime ? clampTimeForDate(viewYear, viewMonth, day, hour, minute) : { hour: 0, minute: 0 };
    const iso = buildIso(viewYear, viewMonth, day, clamped.hour, clamped.minute);
    emitChange(iso);

    if (!includeTime) {
      setIsOpen(false);
      onBlur?.({ target: { name: name || id || '', value: iso } });
    }
  };

  const getActiveDateBase = () => {
    if (selectedParts) return selectedParts;
    if (minParts) return minParts;
    return parseIsoParts(getLocalDateInputValue());
  };

  const handleSelectHour = (hour) => {
    const base = getActiveDateBase();
    if (!base) return;
    const currentMin = selectedParts ? selectedParts.minute : getDefaultTime().minute;
    const clamped = clampTimeForDate(base.year, base.month - 1, base.day, hour, currentMin);
    const iso = buildIso(base.year, base.month - 1, base.day, clamped.hour, clamped.minute);
    setViewYear(base.year);
    setViewMonth(base.month - 1);
    emitChange(iso);
  };

  const handleSelectMinute = (minute) => {
    const base = getActiveDateBase();
    if (!base) return;
    const currentHour = selectedParts ? selectedParts.hour : getDefaultTime().hour;
    const clamped = clampTimeForDate(base.year, base.month - 1, base.day, currentHour, minute);
    const iso = buildIso(base.year, base.month - 1, base.day, clamped.hour, clamped.minute);
    setViewYear(base.year);
    setViewMonth(base.month - 1);
    emitChange(iso);
  };

  const handlePickQuickNow = () => {
    let iso;
    if (includeTime) {
      const now = new Date();
      const base = min && new Date(min) > now ? new Date(min) : now;
      const snapped = roundUpTo5Min(base.getFullYear(), base.getMonth(), base.getDate(), base.getHours(), base.getMinutes());
      iso = buildIso(snapped.year, snapped.monthIndex, snapped.day, snapped.hour, snapped.minute);
      if (max && new Date(iso) > new Date(max)) {
        iso = max.slice(0, 16);
      }
    } else {
      const todayIso = getLocalDateInputValue(new Date());
      if (minParts && todayIso < minParts.dateOnly) {
        iso = minParts.dateOnly;
      } else if (maxParts && todayIso > maxParts.dateOnly) {
        iso = maxParts.dateOnly;
      } else {
        iso = todayIso;
      }
    }
    const parts = parseIsoParts(iso);
    if (parts) {
      setViewYear(parts.year);
      setViewMonth(parts.month - 1);
    }
    emitChange(iso);
    if (!includeTime) {
      setIsOpen(false);
      onBlur?.({ target: { name: name || id || '', value: iso } });
    }
  };

  const handleClear = () => {
    emitChange('');
    setIsOpen(false);
    onBlur?.({ target: { name: name || id || '', value: '' } });
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = (firstDayOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(day);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const minY = Math.min(1920, viewYear - 5);
    const maxY = Math.max(currentYear + 10, viewYear + 5);
    const years = [];
    for (let y = maxY; y >= minY; y -= 1) {
      years.push(y);
    }
    return years;
  }, [viewYear]);

  const activeBase = getActiveDateBase();
  const activeHour = selectedParts ? selectedParts.hour : getDefaultTime().hour;
  const activeMinute = selectedParts ? selectedParts.minute : getDefaultTime().minute;

  const minuteOptions = useMemo(() => {
    if (MINUTES_STEP_5.includes(activeMinute)) return MINUTES_STEP_5;
    return [...MINUTES_STEP_5, activeMinute].sort((a, b) => a - b);
  }, [activeMinute]);

  const todayIsoDate = getLocalDateInputValue(new Date());

  const isDayDisabled = (day) => {
    const dateStr = `${String(viewYear).padStart(4, '0')}-${pad2(viewMonth + 1)}-${pad2(day)}`;
    if (minParts && dateStr < minParts.dateOnly) return true;
    if (maxParts && dateStr > maxParts.dateOnly) return true;
    return false;
  };

  const isHourDisabled = (hour) => {
    if (!activeBase) return false;
    if (minParts && activeBase.dateOnly === minParts.dateOnly && hour < minParts.hour) return true;
    if (maxParts && activeBase.dateOnly === maxParts.dateOnly && hour > maxParts.hour) return true;
    return false;
  };

  const isMinuteDisabled = (minute) => {
    if (!activeBase) return false;
    if (
      minParts &&
      activeBase.dateOnly === minParts.dateOnly &&
      activeHour === minParts.hour &&
      minute < minParts.minute
    ) {
      return true;
    }
    if (
      maxParts &&
      activeBase.dateOnly === maxParts.dateOnly &&
      activeHour === maxParts.hour &&
      minute > maxParts.minute
    ) {
      return true;
    }
    return false;
  };

  const displayDatePart = selectedParts
    ? `${pad2(selectedParts.day)}/${pad2(selectedParts.month)}/${selectedParts.year}`
    : '';
  const displayTimePart = selectedParts && includeTime
    ? `${pad2(selectedParts.hour)}:${pad2(selectedParts.minute)}`
    : '';

  // Keep native required validation working without allowing manual text entry
  const hiddenInputValue = value || '';

  return (
    <div className={`evr-dt-field${isOpen ? ' evr-dt-field--open' : ''}`} ref={wrapperRef}>
      <input
        type="text"
        id={id ? `${id}__native` : undefined}
        name={name ? `${name}__native` : undefined}
        value={hiddenInputValue}
        required={required}
        disabled={disabled}
        onChange={() => {}}
        tabIndex={-1}
        aria-hidden="true"
        className="evr-dt-hidden-validator"
      />

      <button
        type="button"
        id={id}
        disabled={disabled}
        onClick={() => (isOpen ? closePopover(true) : openPopover())}
        className={`evr-dt-display ${className}${isOpen ? ' evr-dt-display--active' : ''}${
          !selectedParts ? ' evr-dt-display--empty' : ''
        }`.trim()}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        {...restProps}
      >
        <span className="evr-dt-display__content">
          {selectedParts ? (
            <>
              <span className="evr-dt-display__date">{displayDatePart}</span>
              {includeTime && (
                <span className="evr-dt-display__time-pill">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  {displayTimePart}
                </span>
              )}
            </>
          ) : (
            <span className="evr-dt-display__placeholder">{defaultPlaceholder}</span>
          )}
        </span>

        <span className="evr-dt-display__icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        </span>
      </button>

      {isOpen &&
        popoverStyle &&
        createPortal(
          <div
            ref={popoverRef}
            className={`evr-dt-popover${includeTime ? ' evr-dt-popover--with-time' : ''}`}
            style={{
              top: `${popoverStyle.top}px`,
              left: `${popoverStyle.left}px`,
              width: `${popoverStyle.width}px`,
            }}
            role="dialog"
            aria-label="Bộ chọn ngày giờ"
          >
            <div className="evr-dt-body">
              <div className="evr-dt-calendar">
                <div className="evr-dt-header">
                  <button
                    type="button"
                    className="evr-dt-nav-btn"
                    onClick={handlePrevMonth}
                    aria-label="Tháng trước"
                  >
                    ‹
                  </button>
                  <div className="evr-dt-month-year">
                    <select
                      className="evr-dt-select"
                      value={viewMonth}
                      onChange={(e) => setViewMonth(Number(e.target.value))}
                      aria-label="Chọn tháng"
                    >
                      {MONTHS_VI.map((label, idx) => (
                        <option key={label} value={idx}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <select
                      className="evr-dt-select"
                      value={viewYear}
                      onChange={(e) => setViewYear(Number(e.target.value))}
                      aria-label="Chọn năm"
                    >
                      {yearOptions.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="evr-dt-nav-btn"
                    onClick={handleNextMonth}
                    aria-label="Tháng sau"
                  >
                    ›
                  </button>
                </div>

                <div className="evr-dt-weekdays">
                  {WEEKDAYS_VI.map((dayName) => (
                    <span key={dayName}>{dayName}</span>
                  ))}
                </div>

                <div className="evr-dt-grid">
                  {calendarDays.map((day, idx) => {
                    if (day === null) {
                      return <span key={`empty-${idx}`} className="evr-dt-empty" />;
                    }
                    const dateStr = `${String(viewYear).padStart(4, '0')}-${pad2(viewMonth + 1)}-${pad2(day)}`;
                    const isSelected = selectedParts?.dateOnly === dateStr;
                    const isToday = todayIsoDate === dateStr;
                    const dayDisabled = isDayDisabled(day);
                    return (
                      <button
                        key={dateStr}
                        type="button"
                        disabled={dayDisabled}
                        className={`evr-dt-day${isSelected ? ' evr-dt-day--selected' : ''}${
                          isToday ? ' evr-dt-day--today' : ''
                        }`}
                        onClick={() => handleSelectDay(day)}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {includeTime && (
                <div className="evr-dt-time-panel">
                  <div className="evr-dt-time-panel__title">Chọn giờ (24h)</div>
                  <div className="evr-dt-time-columns">
                    <div className="evr-dt-time-col">
                      <span className="evr-dt-time-col__head">Giờ</span>
                      <div className="evr-dt-time-list">
                        {HOURS_24.map((h) => {
                          const hDisabled = isHourDisabled(h);
                          const isSelected = selectedParts && selectedParts.hour === h;
                          return (
                            <button
                              key={h}
                              type="button"
                              disabled={hDisabled}
                              className={`evr-dt-time-item${isSelected ? ' evr-dt-time-item--selected' : ''}`}
                              onClick={() => handleSelectHour(h)}
                            >
                              {pad2(h)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="evr-dt-time-col">
                      <span className="evr-dt-time-col__head">Phút</span>
                      <div className="evr-dt-time-list">
                        {minuteOptions.map((m) => {
                          const mDisabled = isMinuteDisabled(m);
                          const isSelected = selectedParts && selectedParts.minute === m;
                          return (
                            <button
                              key={m}
                              type="button"
                              disabled={mDisabled}
                              className={`evr-dt-time-item${isSelected ? ' evr-dt-time-item--selected' : ''}`}
                              onClick={() => handleSelectMinute(m)}
                            >
                              {pad2(m)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="evr-dt-footer">
              <div className="evr-dt-footer-left">
                <button type="button" className="evr-dt-footer-btn" onClick={handlePickQuickNow}>
                  {includeTime && min ? 'Sớm nhất' : 'Hôm nay'}
                </button>
                {selectedParts && (
                  <span className="evr-dt-selected-badge">
                    {displayDatePart}
                    {includeTime ? ` • ${displayTimePart}` : ''}
                  </span>
                )}
              </div>
              <div className="evr-dt-footer-right">
                {!required && selectedParts && (
                  <button
                    type="button"
                    className="evr-dt-footer-btn evr-dt-footer-btn--muted"
                    onClick={handleClear}
                  >
                    Xóa
                  </button>
                )}
                <button
                  type="button"
                  className="evr-dt-footer-btn evr-dt-footer-btn--primary"
                  onClick={() => closePopover(true)}
                >
                  Xong
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default DateTimeInput;
