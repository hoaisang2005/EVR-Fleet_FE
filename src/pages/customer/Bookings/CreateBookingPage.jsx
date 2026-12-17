import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import { contractService } from '@services/contract.service';
import { vehicleService } from '@services/vehicle.service';
import { stationService } from '@services/station.service';
import { userService } from '@services/user.service';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import FormSelect from '@components/forms/FormSelect/FormSelect';
import FormInput from '@components/forms/FormInput/FormInput';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import ContractDocument from '@components/common/ContractDocument/ContractDocument';
import ImageUploadBox from '@components/common/ImageUploadBox/ImageUploadBox';
import { getVehicleImage as getModelImage } from '@utils/vehicleImage';
import { formatIsoToDisplay } from '@utils/dateTime';
import { resolveMediaUrl } from '@utils/mediaUrl';

import './CreateBookingPage.css';

const DEFAULT_PRICE_PER_DAY = 250000;
const TURNOVER_BUFFER_MS = 30 * 60 * 1000;
const DEPOSIT_RATE = 0.3;
const MIN_DEPOSIT = 200000;
const MAX_DEPOSIT = 2000000;

const VEHICLE_STATUS_VI = {
  AVAILABLE: 'Sẵn sàng giao xe',
  RENTED: 'Đang cho thuê',
  PENDING_INSPECTION: 'Chờ kiểm tra',
  CLEANING: 'Đang vệ sinh',
  TEMPORARILY_UNAVAILABLE: 'Tạm ngừng hoạt động',
  MAINTENANCE: 'Đang bảo dưỡng',
  REPAIRING: 'Đang sửa chữa',
  OUT_OF_SERVICE: 'Ngừng hoạt động',
  CHARGING: 'Đang sạc pin',
};

const DAMAGE_SEVERITY_VI = { LOW: 'Nhẹ', MEDIUM: 'Trung bình', HIGH: 'Nặng', CRITICAL: 'Nghiêm trọng' };
const isVideoMedia = (url = '') => /\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(String(url));

const REPORT_TYPE_VI = {
  PRE_RENTAL: 'Kiểm tra trước giao xe',
  POST_RENTAL: 'Kiểm tra sau trả xe',
};

const MAINTENANCE_STATUS_VI = {
  OPEN: 'Đang chờ xử lý',
  IN_PROGRESS: 'Đang bảo dưỡng',
  CLOSED: 'Đã hoàn tất',
};

const formatDateOnlyVi = (value) => {
  if (!value) return 'Chưa có dữ liệu';
  const formatted = typeof value === 'string' ? formatIsoToDisplay(value, false) : '';
  if (formatted) return formatted;
  const d = new Date(value);
  if (Number.isNaN(d.valueOf())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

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
  const { user, updateUser } = useAuth();
  const userId = user?.userId;
  const [freshUser, setFreshUser] = useState(user);
  const [renterIdCardImage, setRenterIdCardImage] = useState(user?.personalIdImage || '');
  const [renterLicenseImage, setRenterLicenseImage] = useState(user?.licenseImage || '');
  const [docsPreloaded, setDocsPreloaded] = useState(
    Boolean(user?.personalIdImage && user?.licenseImage)
  );
  const [documentsError, setDocumentsError] = useState('');
  const [formData, setFormData] = useState({
    stationId: '',
    vehicleId: vehicleIdParam || '',
    startTime: '',
    endTime: '',
  });
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [termsError, setTermsError] = useState('');
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrCountdown, setQrCountdown] = useState(15 * 60);
  const [qrImgFailed, setQrImgFailed] = useState(false);
  const [copiedField, setCopiedField] = useState('');
  const [createdAppointment, setCreatedAppointment] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [stations, setStations] = useState([]);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [vehicleCondition, setVehicleCondition] = useState(null);
  const [loadingCondition, setLoadingCondition] = useState(false);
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
    if (!userId) return undefined;
    let active = true;
    userService
      .getUserById(userId)
      .then((profile) => {
        if (!active || !profile) return;
        setFreshUser(profile);
        setRenterIdCardImage((prev) => prev || profile.personalIdImage || '');
        setRenterLicenseImage((prev) => prev || profile.licenseImage || '');
        setDocsPreloaded(Boolean(profile.personalIdImage && profile.licenseImage));
      })
      .catch(() => {
        // Fallback to cached auth user
      });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (!qrModalOpen) return undefined;
    const timer = setInterval(() => {
      setQrCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [qrModalOpen]);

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
      setVehicleCondition(null);
      return;
    }
    let mounted = true;
    setLoadingCondition(true);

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

    vehicleService
      .getVehicleCondition(Number(formData.vehicleId))
      .then((condition) => {
        if (mounted) setVehicleCondition(condition || null);
      })
      .catch(() => {
        if (mounted) setVehicleCondition(null);
      })
      .finally(() => {
        if (mounted) setLoadingCondition(false);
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

  const activeUser = freshUser || user;

  const previewUser = useMemo(
    () => ({
      ...(activeUser || {}),
      personalIdImage: renterIdCardImage || '',
      licenseImage: renterLicenseImage || '',
    }),
    [activeUser, renterIdCardImage, renterLicenseImage]
  );

  const missingProfileFields = useMemo(() => {
    const missing = [];
    if (!activeUser?.phone) missing.push('Số điện thoại');
    if (!activeUser?.address) missing.push('Địa chỉ');
    if (!activeUser?.dateOfBirth) missing.push('Ngày sinh');
    return missing;
  }, [activeUser]);

  const depositTransferContent = useMemo(
    () => `EVR COC U${activeUser?.userId || '0'} ${(selectedVehicle?.plateNumber || 'XE').replace(/[^a-zA-Z0-9]/g, '')}`,
    [activeUser?.userId, selectedVehicle?.plateNumber]
  );

  const vietQrUrl = useMemo(() => {
    if (!rentalSummary.depositAmount) return '';
    const params = new URLSearchParams({
      amount: String(rentalSummary.depositAmount),
      addInfo: depositTransferContent,
      accountName: 'CONG TY CO PHAN EVR FLEET',
    });
    return `https://img.vietqr.io/image/VCB-103888688888-compact2.png?${params.toString()}`;
  }, [rentalSummary.depositAmount, depositTransferContent]);

  const handleCopyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(''), 1800);
    } catch {
      // Ignore clipboard permission errors on non-HTTPS origins
    }
  };

  const formatCountdown = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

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

  const validateBeforePayment = () => {
    setError(null);
    setSuccess(null);
    setTermsError('');
    setDocumentsError('');

    if (!formData.stationId || !formData.vehicleId) {
      setError('Vui lòng chọn trạm và xe cần thuê trước khi đặt cọc.');
      return false;
    }

    if (!formData.startTime || !formData.endTime) {
      setError('Vui lòng chọn đầy đủ thời gian nhận xe và trả xe.');
      return false;
    }

    if (new Date(formData.endTime) <= new Date(formData.startTime)) {
      setError('Thời gian trả xe phải sau thời gian nhận xe.');
      return false;
    }

    if (conflictingSlot) {
      setError('Khung giờ đã chọn bị trùng lịch. Vui lòng chọn khung giờ khác hoặc đổi xe.');
      return false;
    }

    if (!renterIdCardImage || !renterLicenseImage) {
      const msg =
        'Vui lòng tải lên đầy đủ ảnh CCCD/CMND và Giấy phép lái xe ô tô (GPLX) hợp lệ. Người chưa có bằng lái không đủ điều kiện làm hợp đồng thuê xe tự lái.';
      setDocumentsError(msg);
      setError(msg);
      return false;
    }

    if (!agreedToTerms) {
      setTermsError('Vui lòng đọc và đánh dấu đồng ý điều khoản hợp đồng, phạt nguội, hư hỏng & đặt cọc trước khi tiếp tục.');
      setError('Vui lòng đánh dấu đồng ý điều khoản hợp đồng bên dưới.');
      return false;
    }

    return true;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!validateBeforePayment()) return;
    setQrImgFailed(false);
    setQrCountdown(15 * 60);
    setQrModalOpen(true);
  };

  const handleConfirmDepositPayment = async () => {
    if (loading) return;
    setError(null);
    setLoading(true);

    try {
      const docsChanged =
        renterIdCardImage !== (activeUser?.personalIdImage || '') ||
        renterLicenseImage !== (activeUser?.licenseImage || '');

      if (docsChanged && activeUser?.userId) {
        const updatedProfile = await userService.updateUser(activeUser.userId, {
          personalIdImage: renterIdCardImage,
          licenseImage: renterLicenseImage,
        });
        if (updatedProfile) {
          setFreshUser(updatedProfile);
          updateUser(updatedProfile);
        }
      }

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
        activeUser.userId,
        'VNPAY'
      );
      setQrModalOpen(false);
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
      setQrModalOpen(false);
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

                {selectedVehicle && (
                  <div className="booking-create__condition-box" aria-live="polite">
                    <div className="booking-create__condition-head">
                      <div>
                        <span className="booking-create__deposit-eyebrow">
                          Tình trạng xe thực tế trước khi đặt
                        </span>
                        <h3>
                          {selectedVehicle.model?.brand ? `${selectedVehicle.model.brand} ` : ''}
                          {selectedVehicle.model?.modelName || selectedVehicle.model?.name || 'Xe điện'} —{' '}
                          <span className="text-muted">{selectedVehicle.plateNumber}</span>
                        </h3>
                      </div>
                      <span
                        className={`booking-create__condition-badge booking-create__condition-badge--${(
                          vehicleCondition?.conditionGrade || 'EXCELLENT'
                        ).toLowerCase()}`}
                      >
                        {vehicleCondition?.conditionGrade === 'GOOD_WITH_NOTES'
                          ? '⚠ '
                          : vehicleCondition?.conditionGrade === 'MAINTENANCE'
                            ? '🔧 '
                            : '✓ '}
                        {vehicleCondition?.conditionLabel || 'Đạt chuẩn bàn giao'}
                      </span>
                    </div>

                    {loadingCondition ? (
                      <div className="d-flex align-items-center gap-2 py-2 text-muted small">
                        <LoadingSpinner size="sm" />
                        <span>Đang tải hồ sơ kiểm định tình trạng xe...</span>
                      </div>
                    ) : (
                      <>
                        {(() => {
                          const batteryVal = Math.max(
                            0,
                            Math.min(100, Number(vehicleCondition?.batteryLevel ?? selectedVehicle.batteryLevel ?? 0))
                          );
                          const batteryTone = batteryVal >= 70 ? 'high' : batteryVal >= 40 ? 'medium' : 'low';
                          const estRange = vehicleCondition?.estimatedRangeKm;
                          const fullRange = vehicleCondition?.fullRangeKm;
                          return (
                            <div className="booking-create__battery-card">
                              <div className="booking-create__battery-top">
                                <span>Mức pin hiện tại &amp; Quãng đường dự kiến</span>
                                <strong>
                                  {batteryVal}% Pin
                                  {estRange != null ? ` • Ước tính đi được ~${estRange} km` : ''}
                                  {fullRange ? ` (đầy pin ~${fullRange} km)` : ''}
                                </strong>
                              </div>
                              <div className="booking-create__battery-track" role="progressbar" aria-valuenow={batteryVal} aria-valuemin={0} aria-valuemax={100}>
                                <div
                                  className={`booking-create__battery-fill booking-create__battery-fill--${batteryTone}`}
                                  style={{ width: `${batteryVal}%` }}
                                />
                              </div>
                            </div>
                          );
                        })()}

                        <div className="booking-create__condition-metrics">
                          <div className="booking-create__condition-metric">
                            <span>Trạng thái sẵn sàng</span>
                            <strong>
                              {VEHICLE_STATUS_VI[(selectedVehicle.status || '').toUpperCase()] || selectedVehicle.status || 'Sẵn sàng'}
                            </strong>
                          </div>
                          <div className="booking-create__condition-metric">
                            <span>Số km đã đi (ODO)</span>
                            <strong>
                              {selectedVehicle.mileage != null
                                ? `${Number(selectedVehicle.mileage).toLocaleString('vi-VN')} km`
                                : 'Chưa cập nhật'}
                            </strong>
                          </div>
                          <div className="booking-create__condition-metric">
                            <span>Bảo dưỡng gần nhất</span>
                            <strong>
                              {formatDateOnlyVi(vehicleCondition?.lastMaintenanceDate || selectedVehicle.lastMaintenanceDate)}
                            </strong>
                          </div>
                          <div className="booking-create__condition-metric">
                            <span>Phân khúc / Loại xe</span>
                            <strong>{selectedVehicle.model?.vehicleType || 'Xe điện EV'}</strong>
                          </div>
                        </div>

                        {Array.isArray(vehicleCondition?.features) && vehicleCondition.features.length > 0 && (
                          <div className="booking-create__features">
                            <span className="booking-create__features-label">Trang bị nổi bật:</span>
                            <div className="booking-create__features-list">
                              {vehicleCondition.features.map((feat) => (
                                <span key={feat} className="booking-create__feature-chip">
                                  {feat}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {Array.isArray(vehicleCondition?.checklist) && vehicleCondition.checklist.length > 0 && (
                          <div className="booking-create__checklist">
                            {vehicleCondition.checklist.map((item) => (
                              <div
                                key={item.key}
                                className={`booking-create__check-item${
                                  item.status === 'NOTICE' ? ' booking-create__check-item--notice' : ''
                                }`}
                              >
                                <span className="booking-create__check-icon" aria-hidden="true">
                                  {item.status === 'NOTICE' ? '⚠' : '✓'}
                                </span>
                                <div>
                                  <strong>{item.title}</strong>
                                  <p>{item.detail}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {Array.isArray(vehicleCondition?.activeDamages) && vehicleCondition.activeDamages.length > 0 && (
                          <div className="booking-create__inspection-note booking-create__inspection-note--warn">
                            <div className="booking-create__inspection-meta">
                              <strong>
                                ⚠ Danh sách lỗi hiện hữu đã ghi nhận trước khi đặt ({vehicleCondition.activeDamages.length}):
                              </strong>
                              <span>Dữ liệu đối chiếu khi bàn giao &amp; trả xe</span>
                            </div>
                            <div className="d-grid gap-2 mt-1">
                              {vehicleCondition.activeDamages.map((dmg) => (
                                <div key={dmg.damageId} className="bg-white border rounded p-2 small">
                                  <div>
                                    <code>{dmg.damageCode}</code> · <strong>{dmg.location}</strong> (
                                    {DAMAGE_SEVERITY_VI[dmg.severity] || dmg.severity}
                                    {dmg.affectsSafety ? ' — Ảnh hưởng an toàn' : ' — Đủ điều kiện vận hành'})
                                  </div>
                                  <div>{dmg.description}</div>
                                  {[...(dmg.beforePhotos || []), ...(dmg.beforeVideos || [])].length > 0 && (
                                    <div className="d-flex flex-wrap gap-2 mt-1">
                                      {[...(dmg.beforePhotos || []), ...(dmg.beforeVideos || [])].map((url) => {
                                        const src = resolveMediaUrl(url);
                                        if (!src) return null;
                                        return isVideoMedia(src) ? (
                                          <video key={url} src={src} controls style={{ width: 108, height: 76, borderRadius: 8 }} />
                                        ) : (
                                          <a key={url} href={src} target="_blank" rel="noreferrer">
                                            <img
                                              src={src}
                                              alt={dmg.location}
                                              style={{ width: 96, height: 70, objectFit: 'cover', borderRadius: 8 }}
                                            />
                                          </a>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {vehicleCondition?.latestInspection && (
                          <div
                            className={`booking-create__inspection-note${
                              vehicleCondition.latestInspection.hasNotice
                                ? ' booking-create__inspection-note--warn'
                                : ''
                            }`}
                          >
                            <div className="booking-create__inspection-meta">
                              <strong>
                                {vehicleCondition.latestInspection.hasNotice
                                  ? '⚠ Ghi nhận tình trạng xe gần nhất (vết cũ đã lưu trên biên bản):'
                                  : '✓ Biên bản kiểm tra gần nhất của nhân viên trạm:'}
                              </strong>
                              <span>
                                {REPORT_TYPE_VI[vehicleCondition.latestInspection.reportType] || 'Kiểm tra tại trạm'} •{' '}
                                {formatDisplayDateTime(vehicleCondition.latestInspection.reportTime)} • NV:{' '}
                                {vehicleCondition.latestInspection.staffName}
                              </span>
                            </div>
                            <p>
                              {vehicleCondition.latestInspection.damageDescription ||
                                'Xe nguyên vẹn, không ghi nhận hư hỏng hay trầy xước.'}
                            </p>
                          </div>
                        )}

                        {vehicleCondition?.latestMaintenance && (
                          <div className="booking-create__maint-row">
                            <span>
                              🔧 <strong>Lịch sử bảo dưỡng gần nhất:</strong>{' '}
                              {vehicleCondition.latestMaintenance.issueDescription} (
                              {MAINTENANCE_STATUS_VI[vehicleCondition.latestMaintenance.status] ||
                                vehicleCondition.latestMaintenance.status}
                              )
                              {vehicleCondition.latestMaintenance.remarks
                                ? ` — ${vehicleCondition.latestMaintenance.remarks}`
                                : ''}
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                <div className={`booking-create__docs-box${documentsError ? ' booking-create__docs-box--error' : ''}`}>
                  <div className="booking-create__docs-head">
                    <div>
                      <span className="booking-create__deposit-eyebrow">
                        Bước 2 • Giấy tờ thuê xe tự lái (chỉ yêu cầu khi làm hợp đồng)
                      </span>
                      <h3>Tải lên CCCD &amp; Giấy phép lái xe ô tô (GPLX)</h3>
                    </div>
                    <span
                      className={`booking-create__docs-status${
                        renterIdCardImage && renterLicenseImage ? ' is-ready' : ''
                      }`}
                    >
                      {renterIdCardImage && renterLicenseImage
                        ? docsPreloaded
                          ? '✓ Tự động dùng lại từ hồ sơ'
                          : '✓ Đã đủ giấy tờ'
                        : 'Bắt buộc khi thuê xe'}
                    </span>
                  </div>

                  <p className="booking-create__docs-desc">
                    {docsPreloaded
                      ? 'Hệ thống tự động điền lại ảnh CCCD & GPLX từ lần thuê trước để bạn không phải tải lại (bạn vẫn có thể bấm Đổi ảnh nếu giấy tờ thay đổi).'
                      : 'Tài khoản không cần nộp giấy tờ khi đăng ký — bạn chỉ cần tải ảnh CCCD/CMND và GPLX ô tô hợp lệ khi làm hợp đồng thuê xe tự lái. Người chưa có bằng lái không đủ điều kiện nhận xe.'}
                  </p>

                  <div className="booking-create__docs-grid">
                    <ImageUploadBox
                      label="Ảnh Căn cước công dân (CCCD / CMND)"
                      value={renterIdCardImage}
                      onChange={(val) => {
                        setRenterIdCardImage(val);
                        setDocsPreloaded(false);
                        setDocumentsError('');
                        setError(null);
                      }}
                      required
                      helperText="Chụp rõ mặt trước CCCD còn hiệu lực (PNG, JPG, WEBP)."
                      disabled={loading || Boolean(createdAppointment)}
                    />
                    <ImageUploadBox
                      label="Ảnh Giấy phép lái xe ô tô (GPLX)"
                      value={renterLicenseImage}
                      onChange={(val) => {
                        setRenterLicenseImage(val);
                        setDocsPreloaded(false);
                        setDocumentsError('');
                        setError(null);
                      }}
                      required
                      helperText="Bắt buộc có GPLX ô tô (hạng B1/B2+) để làm hợp đồng thuê xe tự lái."
                      disabled={loading || Boolean(createdAppointment)}
                    />
                  </div>
                  {documentsError && <div className="booking-create__docs-error">{documentsError}</div>}
                </div>

                <ContractDocument
                  isDraft
                  compact
                  showPrintButton={false}
                  title="Xem trước Mẫu Hợp đồng & Điều khoản thuê xe"
                  station={selectedStation}
                  vehicle={selectedVehicle}
                  user={previewUser}
                  startTime={formData.startTime}
                  endTime={formData.endTime}
                  dailyRate={dailyRate}
                  totalPrice={rentalSummary.total}
                  depositAmount={rentalSummary.depositAmount}
                />

                <div className="booking-create__deposit-box">
                  <div className="booking-create__deposit-head">
                    <div>
                      <span className="booking-create__deposit-eyebrow">Bước 3 • Chính sách đặt cọc giữ xe minh bạch (30%)</span>
                      <h3>Tóm tắt tiền cọc VietQR &amp; đối trừ khi trả xe</h3>
                    </div>
                    <strong className="booking-create__deposit-amount">
                      {rentalSummary.depositAmount > 0
                        ? `${rentalSummary.depositAmount.toLocaleString('vi-VN')} ₫`
                        : 'Chọn thời gian'}
                    </strong>
                  </div>

                  <div className="booking-create__deposit-breakdown">
                    <div className="booking-create__deposit-stat">
                      <span>Tổng tiền thuê dự kiến</span>
                      <strong>{rentalSummary.total > 0 ? `${rentalSummary.total.toLocaleString('vi-VN')} ₫` : '—'}</strong>
                    </div>
                    <div className="booking-create__deposit-stat booking-create__deposit-stat--highlight">
                      <span>Thanh toán cọc ngay (30%)</span>
                      <strong>
                        {rentalSummary.depositAmount > 0 ? `${rentalSummary.depositAmount.toLocaleString('vi-VN')} ₫` : '—'}
                      </strong>
                    </div>
                    <div className="booking-create__deposit-stat">
                      <span>Thực chi thêm dự kiến khi trả xe</span>
                      <strong>
                        {rentalSummary.total > 0
                          ? `${Math.max(0, rentalSummary.total - rentalSummary.depositAmount).toLocaleString('vi-VN')} ₫`
                          : '—'}
                      </strong>
                    </div>
                  </div>

                  <ul className="booking-create__deposit-rules">
                    <li><strong>Mức cọc hợp lý:</strong> 30% tổng tiền thuê (tối thiểu 200.000 ₫, tối đa 2.000.000 ₫, không vượt quá tổng giá trị hợp đồng).</li>
                    <li><strong>Hoàn cọc 100%:</strong> Khi hủy hợp đồng trước giờ nhận xe (trạng thái <code>PENDING</code>) hoặc bàn giao trả xe nguyên vẹn theo biên bản <code>POST_RENTAL</code>.</li>
                    <li><strong>An toàn giao dịch:</strong> Sau khi đánh dấu đồng ý điều khoản và bấm nút bên dưới, hệ thống sẽ mở mã <strong>VietQR chính xác theo số tiền cọc</strong> để bạn quét thanh toán và nhận phiếu hẹn ngay.</li>
                  </ul>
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
                      Tôi đã đọc kỹ <strong>8 Điều khoản hợp đồng</strong> (bao gồm quy định tiền cọc, phạt trả xe trễ hạn, <strong>phạt nguội giao thông, xử lý hư hỏng/tai nạn và bảo dưỡng pin</strong>) và cam kết mang CCCD + GPLX gốc đến trạm đúng hẹn.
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
                        `Tiếp tục quét mã VietQR đặt cọc (${rentalSummary.depositAmount.toLocaleString('vi-VN')} ₫)`
                      ) : (
                        'Tiếp tục quét mã VietQR đặt cọc'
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
                        <span style={{ color: 'var(--evr-muted)', fontSize: '0.84rem' }}>
                          Thực chi thêm dự kiến khi trả xe: {Math.max(0, rentalSummary.total - rentalSummary.depositAmount).toLocaleString('vi-VN')} ₫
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
                          <strong className="booking-create__spec-value">
                            {selectedVehicle.batteryLevel ?? 0}%
                            {vehicleCondition?.estimatedRangeKm != null ? ` (~${vehicleCondition.estimatedRangeKm} km)` : ''}
                          </strong>
                        </div>
                        <div className="booking-create__spec-item">
                          <span className="booking-create__spec-label">Trạng thái</span>
                          <strong className="booking-create__spec-value">
                            {VEHICLE_STATUS_VI[(selectedVehicle.status || '').toUpperCase()] || selectedVehicle.status || '—'}
                          </strong>
                        </div>
                        <div className="booking-create__spec-item">
                          <span className="booking-create__spec-label">Số km (ODO)</span>
                          <strong className="booking-create__spec-value">
                            {selectedVehicle.mileage ? `${Number(selectedVehicle.mileage).toLocaleString('vi-VN')} km` : '—'}
                          </strong>
                        </div>
                        <div className="booking-create__spec-item">
                          <span className="booking-create__spec-label">Bảo dưỡng gần nhất</span>
                          <strong className="booking-create__spec-value">
                            {formatDateOnlyVi(vehicleCondition?.lastMaintenanceDate || selectedVehicle.lastMaintenanceDate)}
                          </strong>
                        </div>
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

        {qrModalOpen &&
          createPortal(
            <div
              className="booking-qr-modal-backdrop"
              role="presentation"
              onClick={() => !loading && setQrModalOpen(false)}
            >
              <div
                className="booking-qr-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="booking-qr-modal-title"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="booking-qr-modal__header">
                  <div>
                    <span className="booking-create__deposit-eyebrow">Thanh toán cọc an toàn • VietQR 24/7</span>
                    <h3 id="booking-qr-modal-title">Quét mã QR để đặt cọc giữ xe</h3>
                  </div>
                  <div className="booking-qr-modal__timer-wrap">
                    <span className="booking-qr-modal__timer">⏱ {formatCountdown(qrCountdown)}</span>
                    <button
                      type="button"
                      className="booking-qr-modal__close"
                      aria-label="Đóng"
                      onClick={() => setQrModalOpen(false)}
                      disabled={loading}
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div className="booking-create__qr-card">
                  <div className="booking-create__qr-frame">
                    {vietQrUrl && !qrImgFailed ? (
                      <img
                        src={vietQrUrl}
                        alt="Mã VietQR đặt cọc EVR Fleet"
                        className="booking-create__qr-img"
                        onError={() => setQrImgFailed(true)}
                      />
                    ) : (
                      <DepositQrSvg
                        payload={`EVR-VIETQR|${activeUser?.userId || 0}|${selectedVehicle?.plateNumber || 'EV'}|${rentalSummary.depositAmount}`}
                      />
                    )}
                    <span className="booking-create__qr-caption">VietQR • EVR Fleet</span>
                  </div>

                  <div className="booking-create__qr-info">
                    <div className="booking-create__qr-row">
                      <span>Ngân hàng</span>
                      <strong>Vietcombank (VCB)</strong>
                    </div>
                    <div className="booking-create__qr-row">
                      <span>Số tài khoản</span>
                      <div className="booking-create__qr-copy-wrap">
                        <strong>1038 8868 8888</strong>
                        <button
                          type="button"
                          className="booking-create__copy-btn"
                          onClick={() => handleCopyText('acc', '103888688888')}
                        >
                          {copiedField === 'acc' ? '✓ Đã copy' : 'Copy'}
                        </button>
                      </div>
                    </div>
                    <div className="booking-create__qr-row">
                      <span>Chủ tài khoản</span>
                      <strong>CONG TY CO PHAN EVR FLEET</strong>
                    </div>
                    <div className="booking-create__qr-row">
                      <span>Số tiền cọc (30%)</span>
                      <strong className="text-success" style={{ fontSize: '1.05rem' }}>
                        {rentalSummary.depositAmount.toLocaleString('vi-VN')} ₫
                      </strong>
                    </div>
                    <div className="booking-create__qr-row">
                      <span>Nội dung CK</span>
                      <div className="booking-create__qr-copy-wrap">
                        <strong>{depositTransferContent}</strong>
                        <button
                          type="button"
                          className="booking-create__copy-btn"
                          onClick={() => handleCopyText('ref', depositTransferContent)}
                        >
                          {copiedField === 'ref' ? '✓ Đã copy' : 'Copy'}
                        </button>
                      </div>
                    </div>
                    <p className="booking-create__qr-hint">
                      Tiền cọc được giữ ở trạng thái <strong>HELD</strong> và <strong>hoàn lại 100%</strong> khi hủy hợp đồng trước giờ nhận hoặc hoàn tất trả xe nguyên vẹn.
                    </p>
                  </div>
                </div>

                <div className="booking-qr-modal__footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setQrModalOpen(false)}
                    disabled={loading}
                  >
                    Quay lại kiểm tra
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleConfirmDepositPayment}
                    disabled={loading}
                  >
                    {loading ? (
                      <LoadingSpinner size="sm" />
                    ) : (
                      `Tôi đã chuyển khoản ${rentalSummary.depositAmount.toLocaleString('vi-VN')} ₫ — Nhận lịch hẹn`
                    )}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}
      </div>
    </CustomerLayout>
  );
};

export default CreateBookingPage;

