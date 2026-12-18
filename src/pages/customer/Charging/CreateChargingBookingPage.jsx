import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import { stationService } from '@services/station.service';
import { bookingService } from '@services/booking.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import DateTimeInput from '@components/common/DateTimeInput/DateTimeInput';
import { CHARGER_TYPE_LABELS, CHARGING_PORT_STATUS_LABELS } from '@utils/constants';

import './ChargingPages.css';

const formatLocalDateTimeInput = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const formatDisplayDateTime = (raw) => {
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.valueOf())
    ? raw
    : d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`;

const CreateChargingBookingPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const defaultStart = useMemo(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
    return formatLocalDateTimeInput(d);
  }, []);

  const [stations, setStations] = useState([]);
  const [eligibility, setEligibility] = useState(null);
  const [portRows, setPortRows] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingPorts, setLoadingPorts] = useState(false);

  const [vehicleSource, setVehicleSource] = useState('RENTED'); // 'RENTED' | 'EXTERNAL'

  const [formData, setFormData] = useState({
    contractId: '',
    externalPlate: '',
    externalBatteryCapacityKwh: '60',
    stationId: searchParams.get('stationId') || '',
    portId: searchParams.get('portId') || '',
    currentBatteryPercent: '35',
    targetBatteryPercent: '80',
    startTime: defaultStart,
    durationMinutes: '',
    notes: '',
  });

  const [estimation, setEstimation] = useState(null);
  const [estimating, setEstimating] = useState(false);
  const [estimateError, setEstimateError] = useState(null);

  // Step 6: 5-minute Slot Hold & Demo Payment state
  const [pendingBooking, setPendingBooking] = useState(null);
  const [holdSecondsLeft, setHoldSecondsLeft] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('E_WALLET');
  const [paying, setPaying] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Load stations & eligible vehicles (from active rental contracts)
  useEffect(() => {
    if (!user?.userId) return;
    setLoadingInit(true);
    Promise.all([
      stationService.getStations(),
      bookingService.getEligibleChargingVehicles(user.userId),
    ])
      .then(([stationsData, eligData]) => {
        const stList = Array.isArray(stationsData) ? stationsData : [];
        setStations(stList);
        setEligibility(eligData || null);

        const eligible = eligData?.eligibleVehicles || [];
        if (eligible.length === 0) {
          setVehicleSource('EXTERNAL');
        }
        setFormData((prev) => {
          const next = { ...prev };
          if (!next.contractId && eligible.length > 0) {
            next.contractId = String(eligible[0].contractId);
            const curBat = Number(eligible[0].batteryLevel ?? 35);
            next.currentBatteryPercent = curBat < 60 ? String(Math.round(curBat)) : '35';
            next.targetBatteryPercent = '80';
          }
          if (!next.stationId && stList.length > 0) {
            next.stationId = String(eligible[0]?.stationId || stList[0].stationId);
          }
          return next;
        });
      })
      .catch((err) => setError(err.response?.data?.message || 'Không thể tải dữ liệu đăng ký trạm sạc.'))
      .finally(() => setLoadingInit(false));
  }, [user]);

  const selectedVehicle = useMemo(() => {
    const list = eligibility?.eligibleVehicles || [];
    return list.find((v) => String(v.contractId) === String(formData.contractId)) || null;
  }, [eligibility, formData.contractId]);

  // Load ports with availability for selected station
  useEffect(() => {
    if (!formData.stationId) {
      setPortRows([]);
      return;
    }
    setLoadingPorts(true);
    bookingService
      .getStationPortsAvailability(Number(formData.stationId))
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : [];
        setPortRows(list);
        setFormData((prev) => {
          if (prev.portId && list.some((r) => String(r.port?.portId) === String(prev.portId))) {
            return prev;
          }
          const firstOp = list.find((r) => r.operational);
          return { ...prev, portId: firstOp ? String(firstOp.port.portId) : '' };
        });
      })
      .catch(() => setPortRows([]))
      .finally(() => setLoadingPorts(false));
  }, [formData.stationId]);

  const compatiblePorts = useMemo(() => {
    if (vehicleSource === 'EXTERNAL' || !selectedVehicle) {
      return portRows.map((row) => ({ ...row, compatible: true }));
    }
    const supported = selectedVehicle.supportedConnectorTypes || [];
    return portRows.map((row) => ({
      ...row,
      compatible: supported.length === 0 || supported.includes(row.port?.connectorType),
    }));
  }, [portRows, selectedVehicle, vehicleSource]);

  const selectedPortRow = useMemo(
    () => compatiblePorts.find((r) => String(r.port?.portId) === String(formData.portId)) || null,
    [compatiblePorts, formData.portId]
  );

  // Trigger live charging time & cost estimation when inputs are valid
  const runEstimate = useCallback(
    async (source, contractId, extBatCap, portId, curBat, tgtBat, reqDur) => {
      const isExt = source === 'EXTERNAL';
      if (!user?.userId || (!isExt && !contractId) || !portId || curBat === '' || tgtBat === '') {
        setEstimation(null);
        setEstimateError(null);
        return;
      }
      setEstimating(true);
      setEstimateError(null);
      try {
        const res = await bookingService.estimateCharging(user.userId, {
          ...(isExt
            ? { externalVehicle: true, externalBatteryCapacityKwh: Number(extBatCap || 60) }
            : { contractId: Number(contractId) }),
          portId: Number(portId),
          currentBatteryPercent: Number(curBat),
          targetBatteryPercent: Number(tgtBat),
          durationMinutes: reqDur ? Number(reqDur) : null,
        });
        setEstimation(res);
        setFormData((prev) => {
          const validOpts = res?.allowedDurationOptions || [];
          const curDurNum = Number(prev.durationMinutes);
          if (!validOpts.includes(curDurNum)) {
            return { ...prev, durationMinutes: String(res.recommendedDurationMinutes) };
          }
          return prev;
        });
      } catch (err) {
        setEstimation(null);
        setEstimateError(err.response?.data?.message || 'Thông số pin hoặc trụ sạc chưa hợp lệ.');
      } finally {
        setEstimating(false);
      }
    },
    [user]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      runEstimate(
        vehicleSource,
        formData.contractId,
        formData.externalBatteryCapacityKwh,
        formData.portId,
        formData.currentBatteryPercent,
        formData.targetBatteryPercent,
        formData.durationMinutes
      );
    }, 250);
    return () => clearTimeout(timer);
  }, [
    vehicleSource,
    formData.contractId,
    formData.externalBatteryCapacityKwh,
    formData.portId,
    formData.currentBatteryPercent,
    formData.targetBatteryPercent,
    formData.durationMinutes,
    runEstimate,
  ]);

  // Countdown timer for 5-minute slot hold
  useEffect(() => {
    if (!pendingBooking?.holdExpiresAt) {
      setHoldSecondsLeft(0);
      return;
    }
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((new Date(pendingBooking.holdExpiresAt).getTime() - Date.now()) / 1000));
      setHoldSecondsLeft(diff);
    };
    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [pendingBooking]);

  const estimatedEndTimeDisplay = useMemo(() => {
    if (!formData.startTime || !formData.durationMinutes) return '—';
    const startMs = new Date(formData.startTime).getTime();
    if (Number.isNaN(startMs)) return '—';
    const endDate = new Date(startMs + Number(formData.durationMinutes) * 60000);
    return formatDisplayDateTime(endDate.toISOString());
  }, [formData.startTime, formData.durationMinutes]);

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'stationId' ? { portId: '', durationMinutes: '' } : {}),
      ...(name === 'portId' || name === 'contractId' ? { durationMinutes: '' } : {}),
    }));
    setError(null);
    setSuccess(null);
  };

  // Step 5 -> Step 6: Create 5-minute slot hold (PENDING_PAYMENT)
  const handleCreateHold = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!estimation) {
      setError(estimateError || 'Vui lòng kiểm tra lại thông số pin và trụ sạc trước khi giữ chỗ.');
      return;
    }

    if (vehicleSource === 'EXTERNAL' && !formData.externalPlate.trim()) {
      setError('Vui lòng nhập biển số xe điện cá nhân để đăng ký trạm sạc.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...(vehicleSource === 'EXTERNAL'
          ? {
              externalVehicle: true,
              vehiclePlate: formData.externalPlate.trim().toUpperCase(),
              externalBatteryCapacityKwh: Number(formData.externalBatteryCapacityKwh || 60),
            }
          : { contractId: Number(formData.contractId) }),
        portId: Number(formData.portId),
        currentBatteryPercent: Number(formData.currentBatteryPercent),
        targetBatteryPercent: Number(formData.targetBatteryPercent),
        startTime: formData.startTime,
        durationMinutes: Number(formData.durationMinutes || estimation.recommendedDurationMinutes),
        notes: formData.notes.trim() || null,
      };
      const res = await bookingService.createChargingRegistration(user.userId, payload);
      setPendingBooking(res.booking);
      setSuccess(
        `Đã giữ slot tạm ${res.holdMinutes || 5} phút cho mã đăng ký ${res.booking?.registrationCode}. Vui lòng hoàn tất thanh toán mô phỏng bên dưới để xác nhận chính thức!`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể giữ chỗ trạm sạc. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  // Step 6 -> Step 7: Process Demo Payment
  const handleDemoPay = async (simulateResult = 'SUCCESS') => {
    if (!pendingBooking?.bookingId) return;
    setPaying(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await bookingService.payChargingRegistration(pendingBooking.bookingId, user.userId, {
        paymentMethod,
        simulateResult,
      });
      if (res.expired) {
        setError(res.message || 'Hết thời hạn 5 phút giữ slot. Vui lòng đặt lại.');
        setPendingBooking(null);
        return;
      }
      if (!res.paid) {
        setError(res.message || 'Thanh toán mô phỏng thất bại. Bạn có thể thử lại trong thời gian giữ chỗ còn lại.');
        return;
      }
      setSuccess(`Thanh toán mô phỏng thành công! Mã đăng ký ${res.booking?.registrationCode} đã được xác nhận.`);
      setTimeout(() => {
        navigate(`/bookings/${res.booking.bookingId}`);
      }, 1000);
    } catch (err) {
      setError(err.response?.data?.message || 'Lỗi xử lý thanh toán mô phỏng.');
    } finally {
      setPaying(false);
    }
  };

  const holdMin = String(Math.floor(holdSecondsLeft / 60)).padStart(2, '0');
  const holdSec = String(holdSecondsLeft % 60).padStart(2, '0');

  const isRestricted = Boolean(eligibility?.chargingBookingRestricted);
  const hasNoContract = eligibility && !eligibility.hasEligibleContract;
  const hasActiveReg = (eligibility?.activeRegistrationCount || 0) >= (eligibility?.policy?.maxActiveBookingsPerCustomer || 1);

  return (
    <CustomerLayout>
      <div className="evr-charging-page">
        <section className="evr-charging-hero">
          <div>
            <span className="evr-charging-hero__eyebrow">EV Charging Registration</span>
            <h1>Đăng ký sử dụng trạm sạc ô tô điện</h1>
            <p>
              Chọn xe từ hợp đồng thuê đang hiệu lực, nhập mức pin để hệ thống ước tính thời gian sạc chuẩn xác, giữ slot tạm 5 phút và thanh toán mô phỏng để nhận mã QR Check-in.
            </p>
          </div>
          <Link to="/bookings/history" className="btn btn-outline-primary">
            Lịch sử & Check-in sạc
          </Link>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        {loadingInit ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <LoadingSpinner />
          </div>
        ) : (
          <>
            {isRestricted && (
              <div className="evr-charging-banner evr-charging-banner--danger">
                <strong>Quyền đăng ký trạm sạc đang bị tạm khóa:</strong>{' '}
                {eligibility.chargingRestrictionReason || 'Tài khoản đã đạt ngưỡng vi phạm No-show.'} (Tài khoản đăng nhập của bạn vẫn hoạt động bình thường; vui lòng chờ Admin xem xét mở lại quyền).
              </div>
            )}

            {hasNoContract && (
              <div className="evr-charging-banner evr-charging-banner--info">
                <strong>Bạn chưa có hợp đồng thuê xe đang hiệu lực (ACTIVE):</strong> Hệ thống đã tự động chuyển sang chế độ{' '}
                <strong>Xe điện ngoài hợp đồng (xe cá nhân)</strong> để bạn vẫn có thể đặt lịch trạm sạc ngay! Hoặc{' '}
                <Link to="/contracts/create" style={{ fontWeight: 700, textDecoration: 'underline' }}>
                  Thuê xe EVR tại đây →
                </Link>
              </div>
            )}

            {hasActiveReg && !pendingBooking && (
              <div className="evr-charging-banner evr-charging-banner--info">
                <strong>Bạn đang có 1 đăng ký trạm sạc đang hoạt động.</strong> Mỗi khách hàng chỉ được duy trì 1 lượt đăng ký tại một thời điểm.{' '}
                {eligibility?.activeRegistrationId && (
                  <Link to={`/bookings/${eligibility.activeRegistrationId}`} style={{ fontWeight: 700, textDecoration: 'underline' }}>
                    Xem chi tiết lượt hiện tại (#{eligibility.activeRegistrationId}) →
                  </Link>
                )}
              </div>
            )}

            {/* STEP 6: 5-Minute Hold & Demo Payment Box */}
            {pendingBooking && (
              <section className="evr-charging-card" style={{ borderColor: 'var(--evr-primary)', borderWidth: 2 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                  <div>
                    <span className="evr-badge evr-badge--pending_payment">Đang giữ slot tạm</span>
                    <h2 style={{ margin: '6px 0 0' }}>
                      Bước 6: Thanh toán mô phỏng — Mã {pendingBooking.registrationCode}
                    </h2>
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, color: holdSecondsLeft < 60 ? '#b91c1c' : 'var(--evr-primary)' }}>
                    ⏳ Còn lại: {holdMin}:{holdSec}
                  </div>
                </div>

                <div className="evr-charging-banner evr-charging-banner--info" style={{ marginBottom: 16 }}>
                  <strong>Lưu ý DEMO:</strong> Đây là giao dịch thanh toán mô phỏng dùng cho kiểm thử nghiệp vụ, <strong>không phải giao dịch tiền thật</strong>. Nếu quá 5 phút chưa xác nhận, slot sẽ tự động giải phóng.
                </div>

                <div className="evr-charging-form-grid" style={{ marginBottom: 16 }}>
                  <div>
                    <div className="evr-charging-kv">
                      <span>Phí giữ trụ ({pendingBooking.bookedDurationMinutes} phút)</span>
                      <strong>{formatCurrency(pendingBooking.slotFee)}</strong>
                    </div>
                    <div className="evr-charging-kv">
                      <span>Phí điện dự kiến ({pendingBooking.estimatedEnergyKwh} kWh ước tính)</span>
                      <strong>{formatCurrency(pendingBooking.estimatedEnergyFee)}</strong>
                    </div>
                    <div className="evr-charging-kv">
                      <span>Tiền cọc trụ (quản lý độc lập)</span>
                      <strong>{formatCurrency(pendingBooking.depositAmount)}</strong>
                    </div>
                    <div className="evr-charging-kv">
                      <span><strong>Tổng thanh toán trước (Demo)</strong></span>
                      <strong style={{ fontSize: '1.15rem', color: 'var(--evr-primary)' }}>
                        {formatCurrency(pendingBooking.prepaidTotal)}
                      </strong>
                    </div>
                  </div>
                  <div className="evr-charging-field">
                    <label htmlFor="demoPayMethod">Phương thức thanh toán mô phỏng</label>
                    <select id="demoPayMethod" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                      <option value="E_WALLET">Ví điện tử mô phỏng (E-Wallet)</option>
                      <option value="VNPAY">QR mô phỏng (VNPay Demo)</option>
                      <option value="CARD">Thẻ ngân hàng mô phỏng (Card)</option>
                    </select>
                    <div className="evr-charging-actions" style={{ marginTop: 12 }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={paying || holdSecondsLeft === 0}
                        onClick={() => handleDemoPay('SUCCESS')}
                      >
                        {paying ? 'Đang xác nhận...' : '✓ Xác nhận thanh toán mô phỏng'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-danger"
                        disabled={paying || holdSecondsLeft === 0}
                        onClick={() => handleDemoPay('FAILED')}
                      >
                        Mô phỏng thanh toán lỗi
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* STEPS 1 - 5: Registration Form */}
            {!pendingBooking && (
              <div className="evr-charging-split">
                <form className="evr-charging-card" onSubmit={handleCreateHold}>
                  <div className="evr-charging-card__head">
                    <h2>Thông tin đăng ký trạm sạc</h2>
                  </div>

                  {/* Mode Switcher: Rented EV vs External Personal EV */}
                  <div className="d-flex flex-wrap gap-2 mb-3">
                    <button
                      type="button"
                      className={`btn btn-sm ${vehicleSource === 'RENTED' ? 'btn-primary' : 'btn-outline-secondary'}`}
                      disabled={hasNoContract}
                      onClick={() => {
                        setVehicleSource('RENTED');
                        setFormData((prev) => ({ ...prev, durationMinutes: '' }));
                      }}
                    >
                      🚗 Xe từ hợp đồng thuê ACTIVE
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${vehicleSource === 'EXTERNAL' ? 'btn-primary' : 'btn-outline-secondary'}`}
                      onClick={() => {
                        setVehicleSource('EXTERNAL');
                        setFormData((prev) => ({ ...prev, durationMinutes: '' }));
                      }}
                    >
                      ⚡ Xe điện ngoài hợp đồng (xe cá nhân)
                    </button>
                  </div>

                  <div className="evr-charging-form-grid">
                    {/* Step 1 & 2: Vehicle (Rented or External) + Station side-by-side */}
                    {vehicleSource === 'RENTED' ? (
                      <div className="evr-charging-field">
                        <label htmlFor="contractId">1. Xe từ hợp đồng thuê ACTIVE *</label>
                        <select
                          id="contractId"
                          name="contractId"
                          value={formData.contractId}
                          onChange={handleFieldChange}
                          required
                          disabled={hasNoContract || isRestricted}
                        >
                          <option value="">-- Chọn xe đang thuê --</option>
                          {(eligibility?.eligibleVehicles || []).map((v) => (
                            <option key={v.contractId} value={v.contractId}>
                              HĐ #{v.contractId} • {v.modelName} ({v.plateNumber})
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <>
                        <div className="evr-charging-field">
                          <label htmlFor="externalPlate">1a. Biển số xe điện cá nhân *</label>
                          <input
                            id="externalPlate"
                            name="externalPlate"
                            type="text"
                            placeholder="VD: 43A-88999"
                            value={formData.externalPlate}
                            onChange={handleFieldChange}
                            required
                            disabled={isRestricted}
                          />
                        </div>
                        <div className="evr-charging-field">
                          <label htmlFor="externalBatteryCapacityKwh">1b. Dung lượng pin xe (để ước tính thời gian sạc)</label>
                          <select
                            id="externalBatteryCapacityKwh"
                            name="externalBatteryCapacityKwh"
                            value={formData.externalBatteryCapacityKwh}
                            onChange={handleFieldChange}
                            disabled={isRestricted}
                          >
                            <option value="42">42 kWh (VF 5 / VF e34 / xe cỡ nhỏ)</option>
                            <option value="60">60 kWh (VF 6 / xe điện phổ thông)</option>
                            <option value="75">75 kWh (VF 7 / SUV cỡ trung)</option>
                            <option value="88">88 kWh (VF 8 / SUV cỡ lớn)</option>
                            <option value="123">123 kWh (VF 9 / pin dung lượng cao)</option>
                          </select>
                        </div>
                      </>
                    )}

                    <div className="evr-charging-field">
                      <label htmlFor="stationId">2. Chọn trạm sạc *</label>
                      <select id="stationId" name="stationId" value={formData.stationId} onChange={handleFieldChange} required>
                        <option value="">-- Chọn trạm sạc --</option>
                        {stations.map((st) => (
                          <option key={st.stationId} value={st.stationId}>
                            {st.name} ({st.operatingHours || '24/7'})
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedVehicle && (
                      <div className="evr-charging-field evr-charging-field--full">
                        <div className="evr-charging-spec-strip">
                          <div className="evr-charging-spec-item">
                            <span>Dung lượng pin</span>
                            <strong>{selectedVehicle.batteryCapacityKwh} kWh</strong>
                          </div>
                          <div className="evr-charging-spec-item">
                            <span>Chuẩn cổng xe</span>
                            <strong>{(selectedVehicle.supportedConnectorTypes || []).join(', ')}</strong>
                          </div>
                          <div className="evr-charging-spec-item">
                            <span>Công suất AC / DC</span>
                            <strong>{selectedVehicle.maxAcPowerKw} / {selectedVehicle.maxDcPowerKw} kW</strong>
                          </div>
                          <div className="evr-charging-spec-item">
                            <span>Hạn hợp đồng</span>
                            <strong>{formatDisplayDateTime(selectedVehicle.contractEndTime)}</strong>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Step 3: Battery % input */}
                    <div className="evr-charging-field">
                      <label htmlFor="currentBatteryPercent">3. Pin hiện tại (%) * (&lt; {eligibility?.policy?.maxCurrentBatteryPercent ?? 60}%)</label>
                      <input
                        id="currentBatteryPercent"
                        name="currentBatteryPercent"
                        type="number"
                        min="0"
                        max="59"
                        step="1"
                        value={formData.currentBatteryPercent}
                        onChange={handleFieldChange}
                        required
                      />
                    </div>

                    <div className="evr-charging-field">
                      <label htmlFor="targetBatteryPercent">4. Pin mong muốn (%) * (&le; 100%)</label>
                      <input
                        id="targetBatteryPercent"
                        name="targetBatteryPercent"
                        type="number"
                        min="1"
                        max="100"
                        step="1"
                        value={formData.targetBatteryPercent}
                        onChange={handleFieldChange}
                        required
                      />
                    </div>

                    {/* Step 4: Compatible Port */}
                    <div className="evr-charging-field evr-charging-field--full">
                      <label htmlFor="portId">5. Chọn trụ / cổng sạc tương thích *</label>
                      <select
                        id="portId"
                        name="portId"
                        value={formData.portId}
                        onChange={handleFieldChange}
                        required
                        disabled={!formData.stationId || loadingPorts}
                      >
                        <option value="">
                          {!formData.stationId ? 'Chọn trạm trước' : loadingPorts ? 'Đang tải trụ sạc...' : '-- Chọn trụ sạc --'}
                        </option>
                        {compatiblePorts.map((row) => {
                          const p = row.port;
                          const disabledOpt = !row.operational || row.compatible === false;
                          return (
                            <option key={p.portId} value={p.portId} disabled={disabledOpt}>
                              {p.portCode} {p.portName ? `(${p.portName})` : ''} • {CHARGER_TYPE_LABELS[p.chargerType] || p.chargerType} • {p.connectorType} • {p.maxPowerKw} kW • Cọc {formatCurrency(p.depositAmount)}
                              {!row.operational ? ` [${CHARGING_PORT_STATUS_LABELS[p.status] || p.status}]` : row.compatible === false ? ' [Không tương thích cổng]' : ''}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div className="evr-charging-field">
                      <label htmlFor="startTime">6. Thời gian bắt đầu sạc *</label>
                      <DateTimeInput
                        id="startTime"
                        name="startTime"
                        type="datetime-local"
                        value={formData.startTime}
                        onChange={handleFieldChange}
                        required
                      />
                    </div>

                    <div className="evr-charging-field">
                      <label>Thời gian kết thúc dự kiến</label>
                      <input type="text" value={estimatedEndTimeDisplay} disabled />
                    </div>

                    {/* Selectable 15-min duration options + Notes side-by-side */}
                    {estimation?.allowedDurationOptions?.length > 0 && (
                      <div className="evr-charging-field">
                        <label>
                          7. Thời lượng (ước tính {estimation.recommendedDurationMinutes}p, tối đa +{eligibility?.policy?.maxDurationBufferMinutes ?? 15}p) *
                        </label>
                        <div className="evr-charging-pill-row">
                          {estimation.allowedDurationOptions.map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              className={`evr-charging-duration-btn ${Number(formData.durationMinutes) === mins ? 'evr-charging-duration-btn--active' : ''}`}
                              onClick={() => setFormData((prev) => ({ ...prev, durationMinutes: String(mins) }))}
                            >
                              {mins}p {mins === estimation.recommendedDurationMinutes ? '(Đề xuất)' : '(+15p)'}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="evr-charging-field">
                      <label htmlFor="notes">Ghi chú (tùy chọn)</label>
                      <input
                        id="notes"
                        name="notes"
                        type="text"
                        placeholder="VD: Sạc giữa hành trình"
                        value={formData.notes}
                        onChange={handleFieldChange}
                      />
                    </div>
                  </div>

                  {estimateError && (
                    <div className="evr-charging-banner evr-charging-banner--danger" style={{ marginTop: 12 }}>
                      <strong>Không đạt điều kiện:</strong> {estimateError}
                    </div>
                  )}

                  {estimation?.highSocWarning && (
                    <div className="evr-charging-banner evr-charging-banner--warn" style={{ marginTop: 12 }}>
                      <strong>Lưu ý pin gần đầy:</strong> {estimation.highSocMessage}
                    </div>
                  )}

                  <div className="evr-charging-actions" style={{ marginTop: 16 }}>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={
                        submitting ||
                        estimating ||
                        !estimation ||
                        isRestricted ||
                        (vehicleSource === 'RENTED' && hasNoContract) ||
                        (vehicleSource === 'EXTERNAL' && !formData.externalPlate.trim()) ||
                        hasActiveReg
                      }
                    >
                      {submitting ? 'Đang giữ slot tạm...' : 'Giữ slot 5 phút & Tiếp tục thanh toán'}
                    </button>
                    <button type="button" className="btn btn-outline-secondary" onClick={() => navigate(-1)}>
                      Quay lại
                    </button>
                  </div>
                </form>

                {/* Right sidebar: Step 5 Cost Breakdown + Estimation + Booked Slots */}
                <aside className="evr-charging-aside">
                  <div className="evr-charging-card">
                    <h3 style={{ marginTop: 0 }}>Ước tính sạc & Bảng chi phí tách bạch</h3>
                    {estimating ? (
                      <p style={{ color: 'var(--evr-muted)' }}>Đang tính toán...</p>
                    ) : !estimation ? (
                      <p style={{ color: 'var(--evr-muted)', margin: 0 }}>
                        Chọn xe, nhập pin hiện tại (&lt;60%) và pin mục tiêu để xem thời gian sạc ước tính và chi phí chi tiết.
                      </p>
                    ) : (
                      <>
                        <div className="evr-charging-kv">
                          <span>Công suất hiệu dụng (min xe/trụ)</span>
                          <strong>{estimation.effectivePowerKw} kW</strong>
                        </div>
                        <div className="evr-charging-kv">
                          <span>Điện năng cần bổ sung (ước tính)</span>
                          <strong>{estimation.estimatedEnergyKwh} kWh</strong>
                        </div>
                        <div className="evr-charging-kv">
                          <span>Thời gian sạc ước tính (H={Math.round(Number(estimation.efficiency) * 100)}%)</span>
                          <strong>{estimation.rawEstimatedMinutes} phút → chọn {estimation.selectedDurationMinutes}p</strong>
                        </div>
                        <hr style={{ margin: '10px 0', borderColor: 'var(--evr-border)' }} />
                        <div className="evr-charging-kv">
                          <span>1. Phí giữ trụ ({formatCurrency(estimation.hourlyRate)}/giờ)</span>
                          <strong>{formatCurrency(estimation.slotFee)}</strong>
                        </div>
                        <div className="evr-charging-kv">
                          <span>2. Phí điện dự kiến ({formatCurrency(estimation.pricePerKwh)}/kWh)</span>
                          <strong>{formatCurrency(estimation.estimatedEnergyFee)}</strong>
                        </div>
                        <div className="evr-charging-kv">
                          <span>3. Tiền cọc trụ (tách riêng)</span>
                          <strong>{formatCurrency(estimation.depositAmount)}</strong>
                        </div>
                        <div className="evr-charging-kv">
                          <span><strong>Tổng thanh toán trước (Demo)</strong></span>
                          <strong style={{ fontSize: '1.15rem', color: 'var(--evr-primary)' }}>
                            {formatCurrency(estimation.prepaidTotal)}
                          </strong>
                        </div>
                        <p style={{ margin: '10px 0 0', fontSize: '0.8rem', color: 'var(--evr-muted)' }}>
                          Phí quá giờ sau {estimation.overtimeGraceMinutes}p ân hạn: {formatCurrency(estimation.idleFeePerMinute)}/phút. Khấu trừ đến muộn (cấu hình riêng): {formatCurrency(estimation.lateArrivalFeePerMinute)}/phút (không vượt quá tiền cọc).
                        </p>
                      </>
                    )}
                  </div>

                  <div className="evr-charging-card">
                    <h3 style={{ marginTop: 0 }}>Lịch đã đặt của trụ</h3>
                    {!selectedPortRow ? (
                      <p style={{ margin: 0, color: 'var(--evr-muted)', fontSize: '0.9rem' }}>Chọn trụ sạc để xem các khung giờ đã đặt.</p>
                    ) : (selectedPortRow.bookedSlots || []).length === 0 ? (
                      <p style={{ margin: 0, color: 'var(--evr-muted)', fontSize: '0.9rem' }}>Trụ {selectedPortRow.port?.portCode} hiện chưa có khung giờ nào bị chiếm.</p>
                    ) : (
                      <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem' }}>
                        {selectedPortRow.bookedSlots.map((slot) => (
                          <li key={slot.bookingId}>
                            {formatDisplayDateTime(slot.startTime)} – {formatDisplayDateTime(slot.endTime)} ({slot.status})
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </aside>
              </div>
            )}
          </>
        )}
      </div>
    </CustomerLayout>
  );
};

export default CreateChargingBookingPage;
