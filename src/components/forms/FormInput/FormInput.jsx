import { useState } from 'react';
import { getValidationError } from '@utils/validation';
import DateTimeInput from '@components/common/DateTimeInput/DateTimeInput';

const FormInput = ({
  label,
  name,
  type = 'text',
  value,
  onChange,
  placeholder,
  required = false,
  error,
  helperText,
  icon,
  rules,
  onBlur,
  ...props
}) => {
  const [touched, setTouched] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [invalidDateText, setInvalidDateText] = useState(false);

  const isDateType = type === 'date' || type === 'datetime-local';
  const formatErrorMessage =
    type === 'datetime-local'
      ? 'Định dạng không hợp lệ (dd/mm/yyyy HH:mm)'
      : 'Định dạng không hợp lệ (dd/mm/yyyy)';

  const handleBlur = (e) => {
    setTouched(true);
    const currentValue = e?.target?.value !== undefined ? e.target.value : value;
    if (rules) {
      const validationError = getValidationError(label || name, currentValue, rules);
      setLocalError(validationError);
    }
    if (onBlur) {
      onBlur(e);
    }
  };

  const handleChange = (e) => {
    if (touched && rules) {
      const validationError = getValidationError(label || name, e.target.value, rules);
      setLocalError(validationError);
    }
    onChange(e);
  };

  const displayError = error || (invalidDateText ? formatErrorMessage : (touched && localError));
  const inputClassName = `form-control ${displayError ? 'is-invalid' : ''} ${touched && !displayError && value ? 'is-valid' : ''}`;

  return (
    <div className="mb-3">
      {label && (
        <label htmlFor={name} className="form-label">
          {label}
          {required && <span className="text-danger"> *</span>}
        </label>
      )}
      <div className="input-group">
        {icon && (
          <span className="input-group-text">
            {icon}
          </span>
        )}
        {isDateType ? (
          <DateTimeInput
            {...props}
            type={type}
            className={inputClassName}
            id={name}
            name={name}
            value={value || ''}
            onChange={handleChange}
            onBlur={handleBlur}
            onInvalidTextChange={setInvalidDateText}
            placeholder={placeholder}
            required={required}
            min={props.min ?? rules?.date?.min}
            max={props.max ?? rules?.date?.max}
          />
        ) : (
          <input
            type={type}
            className={inputClassName}
            id={name}
            name={name}
            value={value || ''}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={placeholder}
            required={required}
            {...props}
          />
        )}
      </div>
      {displayError && (
        <div className="invalid-feedback d-block">
          {displayError}
        </div>
      )}
      {helperText && !displayError && (
        <div className="form-text">
          {helperText}
        </div>
      )}
    </div>
  );
};

export default FormInput;

