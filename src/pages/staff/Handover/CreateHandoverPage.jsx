import { useState, useEffect } from 'react';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import { staffService } from '@services/staff.service';
import { vehicleService } from '@services/vehicle.service';
import { contractService } from '@services/contract.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';

import './CreateHandoverPage.css';

const CreateHandoverPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const initialContractId = searchParams.get('contractId') || '';
  const initialVehicleId = searchParams.get('vehicleId') || '';
  const initialReportType = searchParams.get('reportType') || 'PRE_RENTAL';

  const [formData, setFormData] = useState({
    contractId: initialContractId,
    vehicleId: initialVehicleId,
    battery: '',
    damageDescription: '',
    reportType: initialReportType === 'POST_RENTAL' ? 'POST_RENTAL' : 'PRE_RENTAL',
  });
  const [vehicles, setVehicles] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [vehiclesResponse, contractsResponse] = await Promise.all([
          vehicleService.getVehicles(),
          contractService.getStaffContracts(user.userId).catch(() => ({ contracts: [] })),
        ]);

        const vehicleList = Array.isArray(vehiclesResponse)
          ? vehiclesResponse
          : Array.isArray(vehiclesResponse?.vehicles)
          ? vehiclesResponse.vehicles
          : [];
        setVehicles(vehicleList);

        const rawContracts = Array.isArray(contractsResponse?.contracts)
          ? contractsResponse.contracts
          : [];
        const normalizedContracts = rawContracts
          .map((item) => item?.contract || item)
          .filter((c) => c?.contractId);
        setContracts(normalizedContracts);

        if (initialContractId) {
          const matched = normalizedContracts.find(
            (c) => String(c.contractId) === String(initialContractId)
          );
          if (matched) {
            setFormData((prev) => ({
              ...prev,
              vehicleId: prev.vehicleId || String(matched.vehicle?.vehicleId || ''),
              battery:
                prev.battery ||
                (matched.vehicle?.batteryLevel != null
                  ? String(matched.vehicle.batteryLevel)
                  : ''),
            }));
          }
        }
      } catch (err) {
        console.error('Error fetching handover data:', err);
        setError('Không thể tải dữ liệu hợp đồng hoặc xe. Vui lòng thử lại.');
      } finally {
        setLoadingData(false);
      }
    };

    if (user?.userId) {
      fetchData();
    }
  }, [user, initialContractId]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    if (name === 'contractId' && value) {
      const selectedItem = contracts.find(
        (c) => String(c.contractId) === String(value)
      );
      if (selectedItem) {
        const veh = selectedItem.vehicle;
        setFormData((prev) => ({
          ...prev,
          contractId: value,
          vehicleId: veh?.vehicleId ? String(veh.vehicleId) : prev.vehicleId,
          battery: veh?.batteryLevel != null ? String(veh.batteryLevel) : prev.battery,
        }));
      } else {
        setFormData((prev) => ({ ...prev, [name]: value }));
      }
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }

    setError(null);
    setSuccess(null);
  };

  const handleFileChange = (event) => {
    const files = Array.from(event.target.files || []).slice(0, 5);
    setPhotos(files);
  };

  const selectedContract = contracts.find((c) => String(c.contractId) === String(formData.contractId)) || null;
  const isBeforeStartTime = Boolean(
    formData.reportType === 'PRE_RENTAL' &&
      selectedContract?.startTime &&
      new Date() < new Date(selectedContract.startTime)
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (isBeforeStartTime) {
      setError(
        `Chưa đến thời gian nhận xe theo hợp đồng (bắt đầu lúc ${new Date(selectedContract.startTime).toLocaleString('vi-VN')}). Nhân viên không được bàn giao xe trước giờ hẹn.`
      );
      return;
    }

    const batteryVal = Number(formData.battery);
    if (Number.isNaN(batteryVal) || batteryVal < 0 || batteryVal > 100) {
      setError('Mức pin phải nằm trong khoảng từ 0 đến 100%.');
      return;
    }

    setSubmitting(true);

    try {
      await staffService.createHandover(
        user.userId,
        Number(formData.contractId),
        Number(formData.vehicleId),
        batteryVal,
        formData.damageDescription || null,
        photos,
        formData.reportType
      );
      setSuccess('Đã tạo biên bản bàn giao xe và cập nhật mức pin thành công.');
      setTimeout(() => {
        if (formData.contractId) {
          navigate(`/staff/contracts/${formData.contractId}`);
        } else {
          navigate('/staff/contracts');
        }
      }, 1200);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tạo biên bản bàn giao.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <StaffLayout>
      <div className="staff-handover">
        <section className="staff-handover__hero">
          <div>
            <span>Biên bản bàn giao</span>
            <h1>Lập biên bản bàn giao xe</h1>
            <p>Ghi nhận mức pin, hiện trạng và hình ảnh xe khi giao xe (Pre-Rental) hoặc nhận lại xe (Post-Rental).</p>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        {loadingData ? (
          <div className="staff-handover__loading">
            <LoadingSpinner />
          </div>
        ) : (
          <form className="staff-handover__form" onSubmit={handleSubmit}>
            <div className="staff-handover__grid">
              <div className="staff-handover__field">
                <label htmlFor="contractId">Hợp đồng đã ký</label>
                <select
                  id="contractId"
                  name="contractId"
                  value={formData.contractId}
                  onChange={handleChange}
                  required
                  disabled={contracts.length === 0}
                >
                  <option value="">Chọn hợp đồng</option>
                  {contracts.length > 0 ? (
                    contracts.map((c) => (
                      <option key={c.contractId} value={c.contractId}>
                        Hợp đồng #{c.contractId} – {c.vehicle?.plateNumber || 'Chưa có biển số'} –{' '}
                        {c.user?.name || 'Khách hàng'}
                        {c.startTime ? ` (Nhận: ${new Date(c.startTime).toLocaleString('vi-VN')})` : ''}
                      </option>
                    ))
                  ) : (
                    <option value="" disabled>
                      Chưa có hợp đồng nào được ký
                    </option>
                  )}
                </select>
                {contracts.length === 0 && !loadingData && (
                  <small style={{ color: 'var(--evr-muted)', display: 'block', marginTop: '0.5rem' }}>
                    Chưa có hợp đồng nào được ký tại trạm của bạn. Vào mục Hợp đồng để ký hợp đồng trước khi bàn giao.
                  </small>
                )}
              </div>

              <div className="staff-handover__field">
                <label htmlFor="vehicleId">Xe bàn giao</label>
                <select
                  id="vehicleId"
                  name="vehicleId"
                  value={formData.vehicleId}
                  onChange={handleChange}
                  required
                >
                  <option value="">Chọn xe</option>
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.vehicleId} value={vehicle.vehicleId}>
                      {vehicle.model?.modelName || vehicle.model?.name || 'EV'} – {vehicle.plateNumber} (Pin: {vehicle.batteryLevel ?? 0}%)
                    </option>
                  ))}
                </select>
              </div>

              <div className="staff-handover__field">
                <label htmlFor="battery">Mức pin hiện tại (%)</label>
                <input
                  id="battery"
                  name="battery"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={formData.battery}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="staff-handover__field">
                <label htmlFor="reportType">Loại biên bản</label>
                <select id="reportType" name="reportType" value={formData.reportType} onChange={handleChange} required>
                  <option value="PRE_RENTAL">Bàn giao nhận xe (Pre-Rental)</option>
                  <option value="POST_RENTAL">Bàn giao trả xe (Post-Rental)</option>
                </select>
              </div>

              <div className="staff-handover__field staff-handover__field--full">
                <label htmlFor="damageDescription">Ghi chú hiện trạng & hư hỏng</label>
                <textarea
                  id="damageDescription"
                  name="damageDescription"
                  rows="4"
                  value={formData.damageDescription}
                  onChange={handleChange}
                  placeholder="Ghi chú trầy xước, phụ kiện kèm theo, tình trạng nội thất…"
                />
              </div>

              <div className="staff-handover__field staff-handover__field--full">
                <label htmlFor="photos">Ảnh minh họa tình trạng xe</label>
                <input id="photos" name="photos" type="file" accept="image/*" multiple onChange={handleFileChange} />
                <small>Tải lên tối đa 5 ảnh minh họa tình trạng xe.</small>
              </div>
            </div>

            {isBeforeStartTime && (
              <div className="alert alert-warning border-0 mt-3 mb-0" role="alert">
                <strong>⏳ Chưa đến thời gian nhận xe theo hợp đồng:</strong> Hợp đồng #{selectedContract.contractId} bắt đầu lúc{' '}
                <strong>{new Date(selectedContract.startTime).toLocaleString('vi-VN')}</strong>. Nhân viên không được lập biên bản bàn giao xe (Pre-Rental) trước giờ hẹn.
              </div>
            )}

            <div className="staff-handover__actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || contracts.length === 0 || isBeforeStartTime}
              >
                {submitting ? <LoadingSpinner size="sm" /> : 'Lưu biên bản bàn giao'}
              </button>
              <button type="button" className="btn btn-outline-secondary" onClick={() => navigate(-1)}>
                Hủy
              </button>
            </div>
          </form>
        )}
      </div>
    </StaffLayout>
  );
};

export default CreateHandoverPage;
