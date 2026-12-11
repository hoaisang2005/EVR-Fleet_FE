import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import { contractService } from '@services/contract.service';
import { vehicleService } from '@services/vehicle.service';
import { stationService } from '@services/station.service';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import FormSelect from '@components/forms/FormSelect/FormSelect';
import FormInput from '@components/forms/FormInput/FormInput';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import ContractDocument from '@components/common/ContractDocument/ContractDocument';
import { getVehicleImage as getModelImage } from '@utils/vehicleImage';
import { formatIsoToDisplay } from '@utils/dateTime';

import './CreateBookingPage.css';

const DEFAULT_PRICE_PER_DAY = 250000;
const TURNOVER_BUFFER_MS = 30 * 60 * 1000;
const DEPOSIT_RATE = 0.3;
const MIN_DEPOSIT = 200000;
const MAX_DEPOSIT = 2000000;

const DepositQrSvg = ({ payload }) => {
  const size = 21;
  const cells = [];
  let hash = 2166136261;
  const seedStr = payload || 'EVR-FLEET-VIETQR';
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinder = (r, c) => {
    const inBox = (br, bc) => r >= br && r < br + 7 && c >= bc && c < bc + 7;
    const drawFinder = (br, bc) => {
      const dr = r - br;
      const dc = c - bc;
      if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
      if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
      return false;
    };
    if (inBox(0, 0)) return drawFinder(0, 0);
    if (inBox(0, size - 7)) return drawFinder(0, size - 7);
    if (inBox(size - 7, 0)) return drawFinder(size - 7, 0);
    return null;
  };

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const finder = isFinder(r, c);
      let dark = false;
      if (finder !== null) {
        dark = finder;
      } else if (
        (r === 7 && (c < 8 || c >= size - 8)) ||
        (c === 7 && (r < 8 || r >= size - 8)) ||
        (r === size - 8 && c < 8) ||
        (c === size - 8 && r < 8)
      ) {
        dark = false;
      } else if (r === 6 || c === 6) {
        dark = (r + c) % 2 === 0;
      } else {
        const bit = Math.imul(hash ^ (r * 37 + c * 17), 2654435761) >>> 0;
        dark = (bit & 3) !== 0 && ((bit >> 3) & 1) === 1;
      }
      if (dark) {
        cells.push(<rect key={`${r}-${c}`} x={c + 2} y={r + 2} width="1" height="1" rx="0.15" />);
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size + 4} ${size + 4}`}
      className="booking-create__qr-svg"
      role="img"
      aria-label="Mã QR thanh toán đặt cọc EVR Fleet"
    >
      <rect width={size + 4} height={size + 4} fill="#ffffff" rx="1.5" />
      <g fill="#0a2540">{cells}</g>
    </svg>
  );
};

const calculateDepositAmount = (totalPrice) => {
  if (!totalPrice || totalPrice <= 0) return 0;
  const rounded = Math.round((totalPrice * DEPOSIT_RATE) / 1000) * 1000;
  return Math.min(totalPrice, Math.max(MIN_DEPOSIT, Math.min(MAX_DEPOSIT, rounded)));
};

const formatLocalDateTimeInput = (dateInput) => {
  if (!dateInput) return '';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.valueOf())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

const formatDisplayDateTime = (dateString) => {
  if (!dateString) return '—';
  const d = new Date(dateString);
  if (Number.isNaN(d.valueOf())) return dateString;
  return d.toLocaleString(undefined, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const CONTRACT_STEPS = [
  { title: 'Chọn trạm & xe', description: 'Chọn chi nhánh nhận/trả và mẫu xe điện phù hợp.' },
  { title: 'Chọn lịch nhận – trả', description: 'Chọn ngày dd/mm/yyyy & giờ nhận – trả trên lịch.' },
  { title: 'Đặt cọc giữ chỗ', description: 'Thanh toán tiền cọc 30% để nhận phiếu hẹn nhận xe.' },
  { title: 'Ký hợp đồng tại trạm', description: 'Đến trạm kiểm tra xe, ký hợp đồng & đối chiếu CCCD.' },
];

const CreateBookingPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const vehicleIdParam = searchParams.get('vehicleId');
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    stationId: '',
    vehicleId: vehicleIdParam || '',
    startTime: '',
    endTime: '',
  });
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [termsError, setTermsError] = useState('');
  const [createdAppointment, setCreatedAppointment] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [stations, setStations] = useState([]);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [vehicleResetWarning, setVehicleResetWarning] = useState('');
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const hasValidTimeRange = useMemo(() => {
    if (!formData.startTime || !formData.endTime) return false;
    const start = new Date(formData.startTime);
    const end = new Date(formData.endTime);
    return !Number.isNaN(start.valueOf()) && !Number.isNaN(end.valueOf()) && end > start;
  }, [formData.startTime, formData.endTime]);

  useEffect(() => {
    const fetchStations = async () => {
      try {
        const stationsData = await stationService.getStations();
        setStations(Array.isArray(stationsData) ? stationsData : []);
      } catch {
        setError('Không thể tải danh sách trạm.');
      } finally {
        setInitialLoading(false);
      }
    };

    fetchStations();
  }, []);

  useEffect(() => {
    const fetchVehicles = async () => {
      if (!formData.stationId) {
        setVehicles([]);
        setFormData((prev) => ({ ...prev, vehicleId: '' }));
        return;
      }

      setLoadingVehicles(true);
      try {
        const vehiclesData = await vehicleService.getAvailableVehicles(
          Number(formData.stationId),
          hasValidTimeRange ? formData.startTime : null,
          hasValidTimeRange ? formData.endTime : null
        );
        const vehiclesList = Array.isArray(vehiclesData) ? vehiclesData : [];
        setVehicles(vehiclesList);

        // Reset vehicle selection if current vehicle is not in the new list
        let wasResetByConflict = false;
        setFormData((prev) => {
          if (prev.vehicleId) {
            const vehicleExists = vehiclesList.some(
              (v) => v.vehicleId === Number(prev.vehicleId)
            );
            if (!vehicleExists) {
              wasResetByConflict = true;
              return { ...prev, vehicleId: '' };
            }
          }
          return prev;
        });

        if (wasResetByConflict && hasValidTimeRange) {
          setVehicleResetWarning(
            'Xe bạn vừa chọn đã có lịch đặt trùng (hoặc chưa đủ 30 phút đệm bàn giao/sạc pin) trong khung giờ này. Vui lòng chọn xe khác hoặc đổi thời gian.'
          );
        } else {
          setVehicleResetWarning('');
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải danh sách xe có sẵn.');
        setVehicles([]);
        setFormData((prev) => ({ ...prev, vehicleId: '' }));
      } finally {
        setLoadingVehicles(false);
      }
    };

    fetchVehicles();
  }, [formData.stationId, formData.startTime, formData.endTime, hasValidTimeRange]);

  useEffect(() => {
    if (!formData.vehicleId) {
      setBookedSlots([]);
      return;
    }
    let mounted = true;
    contractService
      .getVehicleBookedSlots(Number(formData.vehicleId))
      .then((slots) => {
        if (mounted) {
          setBookedSlots(Array.isArray(slots) ? slots : []);
        }
      })
      .catch(() => {
        if (mounted) setBookedSlots([]);
      });
    return () => {
      mounted = false;
    };
  }, [formData.vehicleId]);

  const selectedStation = useMemo(
    () => stations.find((station) => station.stationId === Number(formData.stationId)),
    [stations, formData.stationId]
  );

  const selectedVehicle = useMemo(
    () => vehicles.find((vehicle) => vehicle.vehicleId === Number(formData.vehicleId)),
    [vehicles, formData.vehicleId]
  );

  const dailyRate = useMemo(
    () => Number(selectedVehicle?.model?.basePrice) || DEFAULT_PRICE_PER_DAY,
    [selectedVehicle]
  );

  const conflictingSlot = useMemo(() => {
    if (!formData.startTime || !formData.endTime || bookedSlots.length === 0) return null;
    const newStart = new Date(formData.startTime).getTime();
    const newEnd = new Date(formData.endTime).getTime();
    if (Number.isNaN(newStart) || Number.isNaN(newEnd) || newEnd <= newStart) return null;

    return (
      bookedSlots.find((slot) => {
        const slotStart = new Date(slot.startTime).getTime();
        const slotEnd = new Date(slot.endTime).getTime();
        return newStart - TURNOVER_BUFFER_MS < slotEnd && newEnd + TURNOVER_BUFFER_MS > slotStart;
      }) || null
    );
  }, [formData.startTime, formData.endTime, bookedSlots]);

  const rentalSummary = useMemo(() => {
    if (!formData.startTime || !formData.endTime) {
      return { duration: 0, exactDays: 0, remainingHours: 0, total: 0 };
    }
    const start = new Date(formData.startTime);
    const end = new Date(formData.endTime);
    if (Number.isNaN(start.valueOf()) || Number.isNaN(end.valueOf()) || end <= start) {
      return { duration: 0, exactDays: 0, remainingHours: 0, total: 0 };
    }
    const milliseconds = end.getTime() - start.getTime();
    const totalMinutes = milliseconds / (1000 * 60);
    const duration = Math.max(1, Math.ceil(totalMinutes / 1440));
    const exactDays = Math.floor(milliseconds / (1000 * 60 * 60 * 24));
    const remainingHours = Math.floor((milliseconds % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const total = duration * dailyRate;
    const depositAmount = calculateDepositAmount(total);
    return { duration, exactDays, remainingHours, total, depositAmount };
  }, [formData.startTime, formData.endTime, dailyRate]);

  const missingProfileFields = useMemo(() => {
    const missing = [];
    if (!user?.phone) missing.push('Số điện thoại');
    if (!user?.address) missing.push('Địa chỉ');
    return missing;
  }, [user]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    // If station changes, reset vehicle selection
    if (name === 'stationId') {
      setFormData((prev) => ({
        ...prev,
        stationId: value,
        vehicleId: '' // Reset vehicle when station changes
      }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }

    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setTermsError('');

    if (!formData.startTime || !formData.endTime) {
      setError('Vui lòng chọn đầy đủ thời gian nhận xe và trả xe.');
      return;
    }

    if (new Date(formData.endTime) <= new Date(formData.startTime)) {
      setError('Thời gian trả xe phải sau thời gian nhận xe.');
      return;
    }

    if (!agreedToTerms) {
      setTermsError('Vui lòng đọc và đánh dấu đồng ý điều khoản đặt cọc & hợp đồng trước khi tiếp tục.');
      setError('Vui lòng đánh dấu đồng ý điều khoản hợp đồng bên dưới.');
      return;
    }

    setLoading(true);

    try {
      const contractPayload = {
        vehicle: { vehicleId: Number(formData.vehicleId) },
        station: { stationId: Number(formData.stationId) },
        startTime: formData.startTime,
        endTime: formData.endTime,
        totalPrice: rentalSummary.total,
        status: 'PENDING',
      };

      const created = await contractService.createContract(
        contractPayload,
        user.userId,
        'VNPAY'
      );
      setCreatedAppointment({
        contractId: created?.contractId,
        startTime: formData.startTime,
        endTime: formData.endTime,
        stationName: selectedStation?.name || created?.station?.name || '',
        stationAddress: selectedStation?.address || created?.station?.address || '',
        vehicleName: selectedVehicle?.model?.modelName || created?.vehicle?.model?.modelName || 'Xe điện',
        plateNumber: selectedVehicle?.plateNumber || created?.vehicle?.plateNumber || '',
        depositAmount: rentalSummary.depositAmount,
        totalPrice: rentalSummary.total,
      });
      setSuccess(
        `Đã thanh toán cọc ${rentalSummary.depositAmount.toLocaleString('vi-VN')} ₫ & tạo lịch hẹn nhận xe #${created?.contractId || ''} thành công!`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể đặt cọc và tạo lịch hẹn nhận xe. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <CustomerLayout>
      <div className="booking-create">
        {initialLoading ? (
          <div className="booking-create__loading">
            <LoadingSpinner />
          </div>
        ) : (
          <>
            <section className="booking-create__main">
              <form className="booking-create__form" onSubmit={handleSubmit}>
                <div className="booking-create__form-header">
                  <span>Đặt cọc &amp; Hẹn nhận xe</span>
                  <div>
                    <h2>Đặt cọc giữ xe &amp; Lịch hẹn ký hợp đồng</h2>
                    <p>Chọn trạm, xe, thời gian và thanh toán tiền cọc giữ chỗ. Bạn sẽ ký hợp đồng chính thức cùng nhân viên và xuất trình CCCD khi nhận xe tại trạm.</p>
                  </div>
                </div>
                <ErrorMessage message={error} onDismiss={() => setError(null)} />
                <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

                {missingProfileFields.length > 0 && !createdAppointment && (
                  <div className="alert alert-warning mb-0" role="alert">
                    Hồ sơ cá nhân của bạn chưa cập nhật: <strong>{missingProfileFields.join(', ')}</strong>.{' '}
                    <Link to="/profile/edit" className="alert-link">Cập nhật ngay</Link> để thông tin trên hợp đồng được đầy đủ.
                  </div>
                )}

                {createdAppointment && (
                  <div className="booking-create__appointment-card" role="status">
                    <div className="booking-create__appointment-head">
                      <span className="booking-create__appointment-badge">✓ Đã đặt cọc &amp; Xác nhận lịch hẹn</span>
                      <strong>Mã hợp đồng / Lịch hẹn: #EVR-HD-{String(createdAppointment.contractId || 0).padStart(5, '0')}</strong>
                    </div>
                    <div className="booking-create__appointment-grid">
                      <div>
                        <span>Thời gian hẹn nhận xe</span>
                        <strong>{formatIsoToDisplay(createdAppointment.startTime, true)}</strong>
                      </div>
                      <div>
                        <span>Thời gian dự kiến trả xe</span>
                        <strong>{formatIsoToDisplay(createdAppointment.endTime, true)}</strong>
                      </div>
                      <div>
                        <span>Địa điểm nhận xe</span>
                        <strong>{createdAppointment.stationName}</strong>
                        <small>{createdAppointment.stationAddress}</small>
                      </div>
                      <div>
                        <span>Tiền cọc đang giữ (HELD)</span>
                        <strong className="text-success">{createdAppointment.depositAmount.toLocaleString('vi-VN')} ₫</strong>
                        <small>Tự động hoàn cọc khi hoàn tất trả xe</small>
                      </div>
                    </div>
                    <p className="booking-create__appointment-note">
                      <strong>Lưu ý khi đến nhận xe:</strong> Vui lòng mang theo <strong>CCCD &amp; GPLX bản gốc</strong> để nhân viên đối chiếu, kiểm tra xe thực tế, ký hợp đồng và lưu ảnh hồ sơ bàn giao.
                    </p>
                    <div className="booking-create__actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => navigate(`/contracts/${createdAppointment.contractId}`)}
                      >
                        Xem chi tiết phiếu hẹn &amp; hợp đồng
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => navigate('/contracts/history')}
                      >
                        Danh sách hợp đồng của tôi
                      </button>
                    </div>
                  </div>
                )}

                <div className="booking-create__grid">
                  <FormSelect
                    label="Chọn trạm"
                    name="stationId"
                    value={formData.stationId}
                    onChange={handleChange}
                    options={stations.map((station) => ({
                      value: station.stationId,
                      label: `${station.name} – ${station.address}`,
                    }))}
                    placeholder="Chọn điểm nhận/trả phù hợp"
                    required
                    rules={{ required: true }}
                    helperText="Chọn trạm để xem danh sách xe có sẵn tại trạm đó."
                  />

                  <div className="booking-create__vehicle-select">
                    <FormSelect
                      label="Chọn xe"
                      name="vehicleId"
                      value={formData.vehicleId}
                      onChange={handleChange}
                      options={vehicles.map((vehicle) => ({
                        value: vehicle.vehicleId,
                        label: `${vehicle.model?.modelName || vehicle.model?.name || 'Mẫu xe'} – ${vehicle.plateNumber
                          } (Pin: ${vehicle.batteryLevel || 0}%)`,
                      }))}
                      placeholder={formData.stationId ? "Chọn mẫu xe bạn yêu thích" : "Vui lòng chọn trạm trước"}
                      required
                      disabled={!formData.stationId || loadingVehicles}
                      rules={{ required: true }}
                      helperText={
                        !formData.stationId
                          ? "Vui lòng chọn trạm trước để xem danh sách xe có sẵn."
                          : loadingVehicles
                            ? "Đang tải danh sách xe..."
                            : vehicles.length === 0
                              ? "Không có xe nào có sẵn tại trạm này."
                              : `Có ${vehicles.length} xe có sẵn tại trạm này.`
                      }
                    />
                    {loadingVehicles && (
                      <div className="booking-create__vehicle-loading">
                        <LoadingSpinner size="sm" />
                        <span>Đang tải danh sách xe...</span>
                      </div>
                    )}
                  </div>

                  <FormInput
                    label="Thời gian nhận xe"
                    name="startTime"
                    type="datetime-local"
                    value={formData.startTime}
                    onChange={handleChange}
                    placeholder="Chọn ngày & giờ nhận xe"
                    required
                    min={formatLocalDateTimeInput(new Date(Date.now() + 60 * 60 * 1000))}
                    rules={{
                      required: true,
                      date: {
                        min: formatLocalDateTimeInput(new Date(Date.now() + 60 * 60 * 1000)),
                        message: 'Thời gian nhận xe phải sau thời điểm hiện tại ít nhất 1 giờ.',
                      },
                    }}
                    helperText="Bấm để chọn ngày (dd/mm/yyyy) và giờ 24h sau hiện tại ít nhất 1 giờ."
                  />

                  <FormInput
                    label="Thời gian trả xe"
                    name="endTime"
                    type="datetime-local"
                    value={formData.endTime}
                    onChange={handleChange}
                    placeholder="Chọn ngày & giờ trả xe"
                    required
                    min={formData.startTime || formatLocalDateTimeInput(new Date(Date.now() + 60 * 60 * 1000))}
                    rules={{
                      required: true,
                      custom: (value) => {
                        if (formData.startTime && value) {
                          const start = new Date(formData.startTime);
                          const end = new Date(value);
                          if (end <= start) {
                            return 'Thời gian trả xe phải sau thời gian nhận.';
                          }
                        }
                        return true;
                      },
                    }}
                    helperText={
                      hasValidTimeRange
                        ? 'Danh sách xe đã được tự động lọc khả dụng theo khung giờ này.'
                        : 'Bấm để chọn ngày & giờ trả xe. Chi phí sẽ tự động cập nhật.'
                    }
                  />
                </div>

                <ContractDocument
                  isDraft
                  compact
                  showPrintButton={false}
                  title="Xem trước Mẫu Hợp đồng & Điều khoản thuê xe"
                  station={selectedStation}
                  vehicle={selectedVehicle}
                  user={user}
                  startTime={formData.startTime}
                  endTime={formData.endTime}
                  dailyRate={dailyRate}
                  totalPrice={rentalSummary.total}
                  depositAmount={rentalSummary.depositAmount}
                />

                <div className="booking-create__deposit-box">
                  <div className="booking-create__deposit-head">
                    <div>
                      <span className="booking-create__deposit-eyebrow">Bước 3 • Đặt cọc giữ xe qua mã QR (30%)</span>
                      <h3>Quét mã QR để thanh toán tiền cọc &amp; nhận lịch hẹn</h3>
                    </div>
                    <strong className="booking-create__deposit-amount">
                      {rentalSummary.depositAmount > 0
                        ? `${rentalSummary.depositAmount.toLocaleString('vi-VN')} ₫`
                        : 'Chọn thời gian'}
                    </strong>
                  </div>

                  <p className="booking-create__deposit-desc">
                    Tiền cọc được giữ an toàn (<strong>HELD</strong>) để khóa lịch xe cho bạn và <strong>hoàn lại 100%</strong> khi trả xe hoặc hủy trước lúc nhận xe. Bạn sẽ <strong>ký hợp đồng chính thức và xuất trình CCCD tại trạm</strong> khi đến nhận xe.
                  </p>

                  <div className="booking-create__qr-card">
                    <div className="booking-create__qr-frame">
                      <DepositQrSvg
                        payload={`EVR-VIETQR|${user?.userId || 0}|${selectedVehicle?.plateNumber || 'EV'}|${rentalSummary.depositAmount}`}
                      />
                      <span className="booking-create__qr-caption">VietQR • EVR Fleet</span>
                    </div>

                    <div className="booking-create__qr-info">
                      <div className="booking-create__qr-row">
                        <span>Ngân hàng</span>
                        <strong>Vietcombank (VCB)</strong>
                      </div>
                      <div className="booking-create__qr-row">
                        <span>Số tài khoản</span>
                        <strong>1038 8868 8888</strong>
                      </div>
                      <div className="booking-create__qr-row">
                        <span>Chủ tài khoản</span>
                        <strong>CONG TY CO PHAN EVR FLEET</strong>
                      </div>
                      <div className="booking-create__qr-row">
                        <span>Số tiền cọc</span>
                        <strong className="text-success">
                          {rentalSummary.depositAmount > 0
                            ? `${rentalSummary.depositAmount.toLocaleString('vi-VN')} ₫`
                            : 'Chưa tính (chọn giờ thuê)'}
                        </strong>
                      </div>
                      <div className="booking-create__qr-row">
                        <span>Nội dung CK</span>
                        <strong>
                          {`EVR COC U${user?.userId || '0'} ${(selectedVehicle?.plateNumber || 'XE').replace(/\s+/g, '')}`}
                        </strong>
                      </div>
                      <p className="booking-create__qr-hint">
                        Mở ứng dụng ngân hàng hoặc ví điện tử bất kỳ để quét mã QR trên, sau đó bấm nút xác nhận bên dưới để nhận phiếu hẹn nhận xe.
                      </p>
                    </div>
                  </div>
                </div>

                <div className={`booking-create__terms${termsError ? ' booking-create__terms--error' : ''}`}>
                  <label className="booking-create__terms-label">
                    <input
                      type="checkbox"
                      checked={agreedToTerms}
                      onChange={(e) => {
                        setAgreedToTerms(e.target.checked);
                        if (e.target.checked) {
                          setTermsError('');
                          setError(null);
                        }
                      }}
                    />
                    <span>
                      Tôi đã đọc kỹ điều khoản hợp đồng, quy định phạt trả xe trễ hạn, đồng ý thanh toán <strong>tiền cọc giữ chỗ</strong> và sẽ mang CCCD + GPLX gốc đến trạm đúng hẹn để ký hợp đồng &amp; nhận xe.
                    </span>
                  </label>
                  {termsError && <div className="booking-create__terms-error">{termsError}</div>}
                </div>

                {vehicleResetWarning && (
                  <div className="alert alert-warning my-2" role="alert">
                    {vehicleResetWarning}
                  </div>
                )}

                {conflictingSlot && (
                  <div className="alert alert-danger my-2" role="alert">
                    <strong>Khung giờ bị trùng lịch (kèm 30 phút đệm bàn giao/sạc):</strong>{' '}
                    {formatDisplayDateTime(conflictingSlot.startTime)} – {formatDisplayDateTime(conflictingSlot.endTime)}.
                    Vui lòng chọn thời gian khác hoặc đổi xe.
                  </div>
                )}

                {!createdAppointment && (
                  <div className="booking-create__actions">
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={loading || Boolean(conflictingSlot)}
                    >
                      {loading ? (
                        <LoadingSpinner size="sm" />
                      ) : rentalSummary.depositAmount > 0 ? (
                        `Tôi đã quét QR đặt cọc ${rentalSummary.depositAmount.toLocaleString('vi-VN')} ₫ & Nhận lịch hẹn`
                      ) : (
                        'Xác nhận đã quét QR đặt cọc & Nhận lịch hẹn'
                      )}
                    </button>
                    <button type="button" className="btn btn-link" onClick={() => navigate(-1)}>
                      Trở lại
                    </button>
                  </div>
                )}
              </form>

              <aside className="booking-create__summary">
                <div className="booking-create__summary-card">
                  <h3>Tổng chi phí</h3>
                  <div className="booking-create__summary-price">
                    <strong>{rentalSummary.total.toLocaleString('vi-VN')} ₫</strong>
                    {rentalSummary.duration > 0 && (
                      <>
                        <span>
                          {rentalSummary.duration} ngày ({rentalSummary.exactDays} ngày {rentalSummary.remainingHours} giờ) × {dailyRate.toLocaleString('vi-VN')} ₫
                        </span>
                        <span style={{ color: '#0f766e', fontWeight: 700, marginTop: '0.25rem' }}>
                          Tiền cọc giữ chỗ (30%): {rentalSummary.depositAmount.toLocaleString('vi-VN')} ₫
                        </span>
                      </>
                    )}
                  </div>
                  {rentalSummary.duration === 0 && (
                    <p className="booking-create__summary-hint">Chọn thời gian để xem giá dự kiến</p>
                  )}
                  <div
                    className="booking-create__late-policy"
                    style={{
                      marginTop: '0.75rem',
                      padding: '0.75rem 0.9rem',
                      borderRadius: '10px',
                      background: 'rgba(15, 118, 110, 0.06)',
                      border: '1px solid rgba(15, 118, 110, 0.16)',
                      fontSize: '0.84rem',
                      lineHeight: 1.5,
                      color: 'var(--evr-muted)',
                    }}
                  >
                    <strong style={{ color: 'var(--evr-text)', display: 'block', marginBottom: '0.25rem' }}>
                      Quy định phụ phí trả xe chậm:
                    </strong>
                    <div>• Trễ 30 phút – 1 giờ: <strong>Miễn phí</strong></div>
                    <div>• Trễ sau 2 giờ (trong vòng 24h): tối đa <strong>100.000 ₫</strong></div>
                    <div>• Trễ quá 24 giờ: tối đa <strong>200.000 ₫</strong></div>
                  </div>
                </div>
              </aside>
            </section>

            <section className="booking-create__body">
              <aside className="booking-create__aside">
                <div className="booking-create__aside-card booking-create__aside-card--vehicle">
                  <h3>Xe đã chọn</h3>
                  {selectedVehicle ? (
                    <>
                      <div className="booking-create__vehicle-preview">
                        <div className="booking-create__vehicle-image">
                          <img
                            src={getModelImage(selectedVehicle)}
                            alt={selectedVehicle.model?.modelName || selectedVehicle.model?.name || 'EVR Vehicle'}
                          />
                        </div>
                        <div className="booking-create__vehicle-header">
                          <div>
                            <h4>{selectedVehicle.model?.modelName || selectedVehicle.model?.name || 'Mẫu xe EV'}</h4>
                            <p className="booking-create__vehicle-plate">Biển số: {selectedVehicle.plateNumber}</p>
                          </div>
                          {selectedVehicle.model?.brand && (
                            <span className="booking-create__vehicle-brand">{selectedVehicle.model.brand}</span>
                          )}
                        </div>
                      </div>
                      <div className="booking-create__vehicle-specs">
                        <div className="booking-create__spec-item">
                          <span className="booking-create__spec-label">Mức pin</span>
                          <strong className="booking-create__spec-value">{selectedVehicle.batteryLevel ?? 0}%</strong>
                        </div>
                        <div className="booking-create__spec-item">
                          <span className="booking-create__spec-label">Trạng thái</span>
                          <strong className="booking-create__spec-value">{selectedVehicle.status || '—'}</strong>
                        </div>
                        <div className="booking-create__spec-item">
                          <span className="booking-create__spec-label">Số km</span>
                          <strong className="booking-create__spec-value">
                            {selectedVehicle.mileage ? `${selectedVehicle.mileage.toLocaleString('vi-VN')} km` : '—'}
                          </strong>
                        </div>
                        {selectedVehicle.model?.vehicleType && (
                          <div className="booking-create__spec-item">
                            <span className="booking-create__spec-label">Loại xe</span>
                            <strong className="booking-create__spec-value">{selectedVehicle.model.vehicleType}</strong>
                          </div>
                        )}
                      </div>
                      <small>Giá thuê mẫu xe: {dailyRate.toLocaleString('vi-VN')} ₫/ngày.</small>
                      <div className="booking-create__booked-slots" style={{ marginTop: '12px' }}>
                        <strong>Lịch hợp đồng hiện có của xe này:</strong>
                        {bookedSlots.length === 0 ? (
                          <p style={{ margin: '4px 0 0', fontSize: '0.875rem', opacity: 0.8 }}>
                            Chưa có hợp đồng trùng lịch trong thời gian tới.
                          </p>
                        ) : (
                          <ul style={{ margin: '6px 0 0', paddingLeft: '18px', fontSize: '0.875rem' }}>
                            {bookedSlots.map((slot) => (
                              <li key={slot.contractId}>
                                {formatDisplayDateTime(slot.startTime)} – {formatDisplayDateTime(slot.endTime)}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="booking-create__vehicle-empty">
                      <div className="booking-create__vehicle-empty-icon">🚗</div>
                      <p>Chọn một chiếc xe để xem thông tin chi tiết</p>
                    </div>
                  )}
                </div>

                <div className="booking-create__aside-card booking-create__aside-card--tips">
                  <h3>Mẹo đặt xe nhanh</h3>
                  <ul>
                    <li>Đặt xe sớm giúp đảm bảo nguồn xe và được ưu đãi tốt nhất.</li>
                    <li>Kiểm tra lại thời gian trả xe để tránh phát sinh phụ phí.</li>
                    <li>Liên hệ tổng đài EVR khi cần hỗ trợ thay đổi lịch trình.</li>
                  </ul>
                </div>
              </aside>
            </section>
          </>
        )}
      </div>
    </CustomerLayout>
  );
};

export default CreateBookingPage;

