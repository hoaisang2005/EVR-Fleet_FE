import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import { vehicleLifecycleService } from '@services/vehicleLifecycle.service';
import { bookingService } from '@services/booking.service';
import { stationService } from '@services/station.service';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import AdminLayout from '@components/layout/AdminLayout/AdminLayout';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import { formatIsoToDisplay } from '@utils/dateTime';
import { resolveMediaUrl } from '@utils/mediaUrl';
import './VehicleLifecyclePage.css';

const OP_STATUS_LABELS = {
  AVAILABLE: { label: 'Sẵn sàng cho thuê', cls: 'bg-success-subtle text-success border-success' },
  RENTED: { label: 'Đang được thuê', cls: 'bg-primary-subtle text-primary border-primary' },
  PENDING_INSPECTION: { label: 'Chờ kiểm tra', cls: 'bg-warning-subtle text-warning-emphasis border-warning' },
  CLEANING: { label: 'Đang vệ sinh', cls: 'bg-info-subtle text-info-emphasis border-info' },
  TEMPORARILY_UNAVAILABLE: { label: 'Tạm ngừng hoạt động', cls: 'bg-danger-subtle text-danger border-danger' },
  MAINTENANCE: { label: 'Đang bảo dưỡng', cls: 'bg-warning-subtle text-warning-emphasis border-warning' },
  REPAIRING: { label: 'Đang sửa chữa', cls: 'bg-danger-subtle text-danger border-danger' },
  OUT_OF_SERVICE: { label: 'Ngừng hoạt động', cls: 'bg-secondary-subtle text-secondary border-secondary' },
};

const DMG_VEHICLE_STATUS_LABELS = {
  NO_DAMAGE: { label: 'Không có lỗi', cls: 'bg-success-subtle text-success' },
  NEW_DAMAGE: { label: 'Có lỗi mới', cls: 'bg-danger-subtle text-danger' },
  PENDING_VERIFICATION: { label: 'Chờ xác minh', cls: 'bg-warning-subtle text-warning-emphasis' },
  PENDING_ACTION: { label: 'Chờ xử lý', cls: 'bg-warning-subtle text-warning-emphasis' },
  UNDER_REPAIR: { label: 'Đang sửa chữa', cls: 'bg-info-subtle text-info-emphasis' },
  RESOLVED: { label: 'Đã khắc phục', cls: 'bg-success-subtle text-success' },
};

const DAMAGE_STATUS_LABELS = {
  NEWLY_RECORDED: 'Mới ghi nhận',
  PENDING_VERIFICATION: 'Chờ xác minh',
  PENDING_ACTION: 'Chờ xử lý',
  UNDER_REPAIR: 'Đang sửa chữa',
  RESOLVED: 'Đã khắc phục',
};

const SEVERITY_LABELS = {
  LOW: 'Nhẹ',
  MEDIUM: 'Trung bình',
  HIGH: 'Nặng',
  CRITICAL: 'Nghiêm trọng',
};

const ORIGIN_LABELS = {
  PRE_EXISTING: 'Lỗi cũ / trước giao',
  NEW_ON_RETURN: 'Lỗi mới khi trả xe',
  PENDING_VERIFICATION: 'Chờ xác minh bằng chứng',
};

const CYCLE_LABELS = {
  NONE: 'Không cố định (tự quyết định)',
  EVERY_3_MONTHS: 'Định kỳ 3 tháng/lần',
  EVERY_6_MONTHS: 'Định kỳ 6 tháng/lần',
  EVERY_12_MONTHS: 'Định kỳ 12 tháng/lần',
  BY_MILEAGE: 'Theo số kilomet',
  CUSTOM_DAYS: 'Chu kỳ ngày tùy chỉnh',
};

const DUE_STATUS_LABELS = {
  OVERDUE: { label: 'Quá hạn bảo dưỡng', cls: 'bg-danger text-white' },
  UPCOMING: { label: 'Sắp đến hạn', cls: 'bg-warning text-dark' },
  OK: { label: 'Ổn định', cls: 'bg-success text-white' },
  UNSCHEDULED: { label: 'Không cố định', cls: 'bg-secondary text-white' },
};

const isVideoUrl = (url = '') => /\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(String(url));

const formatDt = (value) => {
  if (!value) return '—';
  const s = typeof value === 'string' ? formatIsoToDisplay(value, true) : '';
  if (s) return s;
  const d = new Date(value);
  return Number.isNaN(d.valueOf()) ? String(value) : d.toLocaleString('vi-VN');
};

const formatDateOnly = (value) => {
  if (!value) return '—';
  const s = typeof value === 'string' ? formatIsoToDisplay(value, false) : '';
  if (s) return s;
  const d = new Date(value);
  return Number.isNaN(d.valueOf()) ? String(value) : d.toLocaleDateString('vi-VN');
};

const MediaGallery = ({ photos = [], videos = [] }) => {
  const all = [...(photos || []), ...(videos || [])].filter(Boolean);
  if (all.length === 0) return null;
  return (
    <div className="vl-media-strip">
      {all.map((rawUrl) => {
        const src = resolveMediaUrl(rawUrl);
        if (!src) return null;
        return isVideoUrl(src) ? (
          <video key={rawUrl} src={src} controls className="vl-media-item" />
        ) : (
          <a key={rawUrl} href={src} target="_blank" rel="noreferrer">
            <img src={src} alt="Minh chứng tình trạng xe" className="vl-media-item" />
          </a>
        );
      })}
    </div>
  );
};

const VehicleLifecyclePage = ({ portal = 'staff' }) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'vehicles';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [vehicles, setVehicles] = useState([]);
  const [damages, setDamages] = useState([]);
  const [maintenanceOverview, setMaintenanceOverview] = useState(null);
  const [stations, setStations] = useState([]);
  const [dispatches, setDispatches] = useState([]);
  const [dispatchForm, setDispatchForm] = useState({ vehicleId: '', toStationId: '', reason: '' });
  const [dispatchFilterVehicleId, setDispatchFilterVehicleId] = useState('');

  // Selected vehicle modal / forms
  const [editingBaseline, setEditingBaseline] = useState(null);
  const [cleaningTarget, setCleaningTarget] = useState(null);
  const [damageFormOpen, setDamageFormOpen] = useState(false);
  const [newDamageForm, setNewDamageForm] = useState({
    vehicleId: '',
    contractId: '',
    location: '',
    description: '',
    severity: 'LOW',
    affectsSafety: false,
    originType: 'PRE_EXISTING',
    notes: '',
    beforePhotos: [],
    beforeVideos: [],
  });

  // Damage filters & repair action modal
  const [damageFilter, setDamageFilter] = useState({ q: '', status: '', originType: '' });
  const [repairAction, setRepairAction] = useState(null); // { mode: 'plan' | 'start' | 'complete', damage }

  // Maintenance modals
  const [scheduleTarget, setScheduleTarget] = useState(null);
  const [newMaintForm, setNewMaintForm] = useState(null);
  const [completeMaintTarget, setCompleteMaintTarget] = useState(null);

  // History & Multi-criteria Search
  const [searchFilters, setSearchFilters] = useState({
    customerName: '',
    phone: '',
    customerId: '',
    vehicleId: '',
    plateNumber: '',
    contractId: '',
    rentalDate: '',
    returnDate: '',
    damageDate: '',
    status: '',
  });
  const [searchResult, setSearchResult] = useState(null);
  const [vehicleHistory, setVehicleHistory] = useState(null);
  const [customerHistory, setCustomerHistory] = useState(null);

  const Layout = portal === 'admin' ? AdminLayout : StaffLayout;
  const actorId = user?.userId || null;

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [vList, dList, mOverview, stList, dispList] = await Promise.all([
        vehicleLifecycleService.listVehicles(actorId),
        vehicleLifecycleService.searchDamages({}),
        vehicleLifecycleService.getMaintenanceOverview(actorId),
        stationService.getStations().catch(() => []),
        vehicleLifecycleService.getDispatchHistory().catch(() => []),
      ]);
      setVehicles(Array.isArray(vList) ? vList : []);
      setDamages(Array.isArray(dList) ? dList : []);
      setMaintenanceOverview(mOverview || null);
      setStations(Array.isArray(stList) ? stList : []);
      setDispatches(Array.isArray(dispList) ? dispList : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải dữ liệu tình trạng và vòng đời xe.');
    } finally {
      setLoading(false);
    }
  }, [actorId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSubmitDispatch = async (e) => {
    e.preventDefault();
    if (!dispatchForm.vehicleId || !dispatchForm.toStationId) {
      setError('Vui lòng chọn xe và trạm đích để điều phối.');
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const created = await vehicleLifecycleService.dispatchVehicle(
        Number(dispatchForm.vehicleId),
        {
          toStationId: Number(dispatchForm.toStationId),
          reason: dispatchForm.reason.trim() || 'Điều phối cân bằng đội xe giữa các trạm',
        },
        actorId
      );
      setSuccess(
        `Đã điều phối xe ${created.plateNumber} từ ${created.fromStationName} sang ${created.toStationName} và lưu lịch sử điều phối!`
      );
      setDispatchForm({ vehicleId: '', toStationId: '', reason: '' });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể điều phối xe sang trạm mới.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadMediaFiles = async (fileList) => {
    if (!fileList || fileList.length === 0) return { photos: [], videos: [] };
    const res = await vehicleLifecycleService.uploadMedia(fileList);
    const urls = Array.isArray(res?.urls) ? res.urls : [];
    return {
      photos: urls.filter((u) => !isVideoUrl(u)),
      videos: urls.filter((u) => isVideoUrl(u)),
    };
  };

  // --- Stage 1: Baseline update ---
  const openBaselineModal = (item) => {
    setEditingBaseline({
      vehicleId: item.vehicle.vehicleId,
      plateNumber: item.vehicle.plateNumber,
      operationalStatus: item.operationalStatus,
      batteryLevel: item.vehicle.batteryLevel ?? 0,
      mileage: item.vehicle.mileage ?? 0,
      overallConditionNotes: item.vehicle.overallConditionNotes || '',
      galleryMedia: item.galleryMedia || [],
    });
  };

  const saveBaseline = async (e) => {
    e.preventDefault();
    if (!editingBaseline) return;
    setBusy(true);
    setError(null);
    try {
      await vehicleLifecycleService.updateVehicleProfile(editingBaseline.vehicleId, editingBaseline, actorId);
      setSuccess(`Đã cập nhật hồ sơ tình trạng xe ${editingBaseline.plateNumber}.`);
      setEditingBaseline(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể cập nhật tình trạng xe.');
    } finally {
      setBusy(false);
    }
  };

  // --- Stage 6: Mandatory Cleaning ---
  const openCleaningModal = (item) => {
    setCleaningTarget({
      vehicleId: item.vehicle.vehicleId,
      plateNumber: item.vehicle.plateNumber,
      cleanedExterior: true,
      cleanedInterior: true,
      vacuumed: true,
      wipedSeatsAndDashboard: true,
      cleanedTrunk: true,
      checkedAccessories: true,
      notes: '',
      photos: [],
      status: 'COMPLETED',
    });
  };

  const saveCleaning = async (e) => {
    e.preventDefault();
    if (!cleaningTarget) return;
    setBusy(true);
    setError(null);
    try {
      const res = await vehicleLifecycleService.recordCleaning(cleaningTarget.vehicleId, cleaningTarget, actorId);
      setSuccess(
        `Đã hoàn tất vệ sinh xe ${cleaningTarget.plateNumber} → Trạng thái hoạt động: ${
          OP_STATUS_LABELS[res?.operationalStatus]?.label || res?.operationalStatus
        }.`
      );
      setCleaningTarget(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu phiếu vệ sinh xe.');
    } finally {
      setBusy(false);
    }
  };

  // --- Section IV: Create Damage ---
  const handleCreateDamage = async (e) => {
    e.preventDefault();
    if (!newDamageForm.vehicleId) {
      setError('Vui lòng chọn xe cần ghi nhận hư hỏng.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await vehicleLifecycleService.createDamage(
        Number(newDamageForm.vehicleId),
        {
          ...newDamageForm,
          contractId: newDamageForm.contractId ? Number(newDamageForm.contractId) : null,
        },
        actorId
      );
      setSuccess(`Đã tạo hồ sơ lỗi ${created?.damageCode || ''} thành công.`);
      setDamageFormOpen(false);
      setNewDamageForm({
        vehicleId: '',
        contractId: '',
        location: '',
        description: '',
        severity: 'LOW',
        affectsSafety: false,
        originType: 'PRE_EXISTING',
        notes: '',
        beforePhotos: [],
        beforeVideos: [],
      });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tạo hồ sơ hư hỏng.');
    } finally {
      setBusy(false);
    }
  };

  // --- Section VI: Damage Plan / Start Repair / Complete Repair ---
  const submitRepairAction = async (e) => {
    e.preventDefault();
    if (!repairAction) return;
    setBusy(true);
    setError(null);
    try {
      const { mode, damage, form } = repairAction;
      if (mode === 'plan') {
        await vehicleLifecycleService.updateDamagePlan(damage.damageId, form, actorId);
        setSuccess(`Đã cập nhật đánh giá / kế hoạch xử lý cho ${damage.damageCode}.`);
      } else if (mode === 'start') {
        await vehicleLifecycleService.startDamageRepair(damage.damageId, form, actorId);
        setSuccess(`Đã chuyển ${damage.damageCode} sang trạng thái Đang sửa chữa tại "${form.repairVendor}".`);
      } else if (mode === 'complete') {
        await vehicleLifecycleService.completeDamageRepair(damage.damageId, form, actorId);
        setSuccess(
          `Đã xác nhận khắc phục ${damage.damageCode}. Lỗi đã được ẩn khỏi danh sách hiện tại nhưng vẫn lưu trọn vẹn trong lịch sử.`
        );
      }
      setRepairAction(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể cập nhật tiến trình sửa chữa.');
    } finally {
      setBusy(false);
    }
  };

  // --- Section V: Maintenance Schedule & Records ---
  const saveSchedule = async (e) => {
    e.preventDefault();
    if (!scheduleTarget) return;
    setBusy(true);
    setError(null);
    try {
      await vehicleLifecycleService.updateMaintenanceSchedule(scheduleTarget.vehicleId, scheduleTarget, actorId);
      setSuccess(`Đã cập nhật chu kỳ bảo dưỡng cho xe ${scheduleTarget.plateNumber}.`);
      setScheduleTarget(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu chu kỳ bảo dưỡng.');
    } finally {
      setBusy(false);
    }
  };

  const saveNewMaintenance = async (e) => {
    e.preventDefault();
    if (!newMaintForm) return;
    setBusy(true);
    setError(null);
    try {
      await vehicleLifecycleService.createMaintenanceRecord(newMaintForm.vehicleId, newMaintForm, actorId);
      setSuccess(`Đã tạo phiếu bảo dưỡng thực tế cho xe ${newMaintForm.plateNumber}.`);
      setNewMaintForm(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tạo phiếu bảo dưỡng.');
    } finally {
      setBusy(false);
    }
  };

  const saveCompleteMaintenance = async (e) => {
    e.preventDefault();
    if (!completeMaintTarget) return;
    setBusy(true);
    setError(null);
    try {
      await vehicleLifecycleService.completeMaintenanceRecord(
        completeMaintTarget.maintenanceId,
        completeMaintTarget,
        actorId
      );
      setSuccess(`Đã xác nhận hoàn tất phiếu bảo dưỡng #${completeMaintTarget.maintenanceId}.`);
      setCompleteMaintTarget(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể xác nhận hoàn tất bảo dưỡng.');
    } finally {
      setBusy(false);
    }
  };

  // --- Section VIII: History & Search ---
  const openVehicleHistory = async (vehicleId) => {
    setBusy(true);
    setError(null);
    try {
      const [data, chargingHist] = await Promise.all([
        vehicleLifecycleService.getVehicleHistory(vehicleId),
        bookingService.getVehicleChargingHistory(vehicleId).catch(() => null),
      ]);
      setVehicleHistory({ ...data, chargingHistory: chargingHist });
      setCustomerHistory(null);
      setActiveTab('history');
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải lịch sử xe.');
    } finally {
      setBusy(false);
    }
  };

  const openCustomerHistory = async (customerId) => {
    setBusy(true);
    setError(null);
    try {
      const data = await vehicleLifecycleService.getCustomerHistory(customerId);
      setCustomerHistory(data);
      setVehicleHistory(null);
      setActiveTab('history');
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải lịch sử khách hàng.');
    } finally {
      setBusy(false);
    }
  };

  const runSearch = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await vehicleLifecycleService.searchLifecycle(searchFilters);
      setSearchResult(res);
    } catch (err) {
      setError(err.response?.data?.message || 'Tra cứu thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const filteredDamages = damages.filter((d) => {
    if (damageFilter.status && d.status !== damageFilter.status) return false;
    if (damageFilter.originType && d.originType !== damageFilter.originType) return false;
    if (damageFilter.q) {
      const q = damageFilter.q.toLowerCase();
      const hay = `${d.damageCode || ''} ${d.plateNumber || ''} ${d.location || ''} ${d.description || ''} ${
        d.customerName || ''
      } ${d.customerPhone || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const kpis = {
    available: vehicles.filter((v) => v.operationalStatus === 'AVAILABLE').length,
    needsCleaning: vehicles.filter((v) => v.requiresCleaning || v.operationalStatus === 'CLEANING').length,
    activeDamages: damages.filter((d) => d.status !== 'RESOLVED').length,
    maintenanceAlerts: (maintenanceOverview?.overdueCount || 0) + (maintenanceOverview?.upcomingCount || 0),
  };

  return (
    <Layout>
      <div className="vl-page">
        <header className="vl-header">
          <div>
            <span className="vl-eyebrow">
              {portal === 'admin' ? 'Giám sát vòng đời đội xe (Admin)' : 'Vận hành tình trạng xe tại trạm (Staff)'}
            </span>
            <h1>Quản lý Tình trạng, Vệ sinh, Hư hỏng, Bảo dưỡng &amp; Sửa chữa</h1>
            <p>
              Tách biệt trạng thái hoạt động và trạng thái hư hỏng; kiểm tra &amp; vệ sinh bắt buộc sau mỗi lượt trả xe;
              bảo dưỡng &amp; sửa chữa gara ngoài vận hành độc lập và lưu trữ lịch sử trọn đời.
            </p>
          </div>
          <div className="vl-header-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setActiveTab('damages');
                setDamageFormOpen(true);
              }}
            >
              + Ghi nhận hư hỏng
            </button>
            <button type="button" className="btn btn-outline-secondary" onClick={loadAll} disabled={loading}>
              Làm mới
            </button>
          </div>
        </header>

        <section className="vl-kpis">
          <div className="vl-kpi-card">
            <span>Xe sẵn sàng cho thuê</span>
            <strong className="text-success">{kpis.available} / {vehicles.length}</strong>
          </div>
          <div className="vl-kpi-card">
            <span>Cần vệ sinh sau trả xe</span>
            <strong className="text-info">{kpis.needsCleaning}</strong>
          </div>
          <div className="vl-kpi-card">
            <span>Hồ sơ lỗi đang mở</span>
            <strong className="text-warning">{kpis.activeDamages}</strong>
          </div>
          <div className="vl-kpi-card">
            <span>Cảnh báo bảo dưỡng (Quá hạn/Sắp tới)</span>
            <strong className="text-danger">{kpis.maintenanceAlerts}</strong>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        <nav className="vl-tabs" role="tablist">
          <button
            type="button"
            className={`vl-tab ${activeTab === 'vehicles' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('vehicles')}
          >
            1. Đội xe, Tình trạng &amp; Vệ sinh ({vehicles.length})
          </button>
          <button
            type="button"
            className={`vl-tab ${activeTab === 'damages' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('damages')}
          >
            2. Hư hỏng &amp; Sửa chữa Gara ({damages.length})
          </button>
          <button
            type="button"
            className={`vl-tab ${activeTab === 'maintenance' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('maintenance')}
          >
            3. Kế hoạch Bảo dưỡng ({maintenanceOverview?.overdueCount || 0} quá hạn)
          </button>
          <button
            type="button"
            className={`vl-tab ${activeTab === 'history' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            4. Lịch sử Xe &amp; Khách hàng / Tra cứu
          </button>
          <button
            type="button"
            className={`vl-tab ${activeTab === 'dispatches' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('dispatches')}
          >
            5. Điều phối &amp; Lịch sử điều phối ({dispatches.length})
          </button>
        </nav>

        {loading ? (
          <div className="py-5 d-flex justify-content-center">
            <LoadingSpinner />
          </div>
        ) : (
          <>
            {/* TAB 1: VEHICLES, BASELINE CONDITION & MANDATORY CLEANING */}
            {activeTab === 'vehicles' && (
              <div className="vl-grid">
                {vehicles.map((item) => {
                  const v = item.vehicle;
                  const opInfo = OP_STATUS_LABELS[item.operationalStatus] || { label: item.operationalStatus, cls: 'bg-light' };
                  const dmgInfo = DMG_VEHICLE_STATUS_LABELS[item.damageStatus] || { label: item.damageStatus, cls: 'bg-light' };
                  const dueInfo = DUE_STATUS_LABELS[item.maintenanceDueStatus] || DUE_STATUS_LABELS.UNSCHEDULED;

                  return (
                    <article key={v.vehicleId} className="vl-card">
                      <div className="vl-card__head">
                        <div>
                          <h3>
                            {v.model?.brand} {v.model?.modelName} — <span>{v.plateNumber}</span>
                          </h3>
                          <small className="text-muted">
                            Trạm: {v.station?.name || '—'} · Pin: <strong>{v.batteryLevel ?? 0}%</strong> · ODO:{' '}
                            <strong>{Number(v.mileage || 0).toLocaleString('vi-VN')} km</strong>
                          </small>
                        </div>
                        <div className="vl-badges">
                          <span className={`badge border ${opInfo.cls}`}>Hoạt động: {opInfo.label}</span>
                          <span className={`badge ${dmgInfo.cls}`}>Hư hỏng: {dmgInfo.label}</span>
                          <span className={`badge ${dueInfo.cls}`}>Bảo dưỡng: {dueInfo.label}</span>
                        </div>
                      </div>

                      {item.requiresCleaning && (
                        <div className="alert alert-info py-2 px-3 small mb-2">
                          🧹 <strong>Bắt buộc vệ sinh sau lượt trả xe</strong> trước khi mở cho thuê lại.
                        </div>
                      )}
                      {item.hasUnsafeDamage && (
                        <div className="alert alert-danger py-2 px-3 small mb-2">
                          ⚠️ <strong>Đang có hư hỏng ảnh hưởng an toàn:</strong> Xe tự động khóa khỏi danh sách cho thuê.
                        </div>
                      )}

                      <p className="vl-note">
                        <strong>Ghi nhận tình trạng tổng thể:</strong>{' '}
                        {v.overallConditionNotes || 'Chưa có mô tả chi tiết.'}
                      </p>

                      <MediaGallery photos={item.galleryMedia} />

                      {item.activeDamages?.length > 0 && (
                        <div className="vl-inline-damages">
                          <strong>Lỗi hiện hữu đang mở ({item.activeDamages.length}):</strong>
                          <ul>
                            {item.activeDamages.map((d) => (
                              <li key={d.damageId}>
                                <code>{d.damageCode}</code> · <strong>{d.location}</strong> ({SEVERITY_LABELS[d.severity] || d.severity}
                                {d.affectsSafety ? ' — Ảnh hưởng an toàn' : ' — Vẫn đủ ĐK cho thuê'}): {d.description}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {item.latestCleaning && (
                        <small className="text-muted d-block mt-2">
                          🧹 Vệ sinh gần nhất: <strong>{formatDt(item.latestCleaning.cleanedAt)}</strong> bởi{' '}
                          {item.latestCleaning.staffName}
                        </small>
                      )}

                      <div className="vl-card__actions">
                        <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => openBaselineModal(item)}>
                          Cập nhật tình trạng / Ảnh
                        </button>
                        <button type="button" className="btn btn-sm btn-info text-white" onClick={() => openCleaningModal(item)}>
                          {item.requiresCleaning ? 'Vệ sinh xe (Bắt buộc)' : 'Ghi nhận vệ sinh'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-warning"
                          onClick={() => {
                            setNewDamageForm((prev) => ({ ...prev, vehicleId: String(v.vehicleId) }));
                            setDamageFormOpen(true);
                            setActiveTab('damages');
                          }}
                        >
                          + Báo lỗi xe
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => openVehicleHistory(v.vehicleId)}
                        >
                          Xem lịch sử xe
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* TAB 2: DAMAGES & EXTERNAL GARAGE REPAIR WORKFLOW */}
            {activeTab === 'damages' && (
              <div className="vl-section">
                <div className="vl-toolbar">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Tìm theo mã lỗi, biển số, vị trí, tên/SĐT khách..."
                    value={damageFilter.q}
                    onChange={(e) => setDamageFilter((p) => ({ ...p, q: e.target.value }))}
                  />
                  <select
                    className="form-select"
                    value={damageFilter.status}
                    onChange={(e) => setDamageFilter((p) => ({ ...p, status: e.target.value }))}
                  >
                    <option value="">Tất cả trạng thái xử lý</option>
                    {Object.entries(DAMAGE_STATUS_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <select
                    className="form-select"
                    value={damageFilter.originType}
                    onChange={(e) => setDamageFilter((p) => ({ ...p, originType: e.target.value }))}
                  >
                    <option value="">Tất cả phân loại lỗi</option>
                    {Object.entries(ORIGIN_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-primary text-nowrap"
                    onClick={() => setDamageFormOpen((o) => !o)}
                  >
                    {damageFormOpen ? 'Đóng form' : '+ Tạo hồ sơ lỗi mới'}
                  </button>
                </div>

                {damageFormOpen && (
                  <form className="vl-panel-form" onSubmit={handleCreateDamage}>
                    <h4>Ghi nhận hồ sơ hư hỏng mới</h4>
                    <div className="vl-form-grid">
                      <div>
                        <label className="form-label">Xe *</label>
                        <select
                          className="form-select"
                          required
                          value={newDamageForm.vehicleId}
                          onChange={(e) => setNewDamageForm((p) => ({ ...p, vehicleId: e.target.value }))}
                        >
                          <option value="">-- Chọn xe --</option>
                          {vehicles.map((item) => (
                            <option key={item.vehicle.vehicleId} value={item.vehicle.vehicleId}>
                              {item.vehicle.plateNumber} — {item.vehicle.model?.modelName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="form-label">Mã hợp đồng liên quan (nếu có)</label>
                        <input
                          type="number"
                          className="form-control"
                          placeholder="Bỏ trống nếu lỗi ban đầu"
                          value={newDamageForm.contractId}
                          onChange={(e) => setNewDamageForm((p) => ({ ...p, contractId: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label className="form-label">Phân loại nguồn gốc lỗi *</label>
                        <select
                          className="form-select"
                          value={newDamageForm.originType}
                          onChange={(e) => setNewDamageForm((p) => ({ ...p, originType: e.target.value }))}
                        >
                          {Object.entries(ORIGIN_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="form-label">Mức độ hư hỏng *</label>
                        <select
                          className="form-select"
                          value={newDamageForm.severity}
                          onChange={(e) => setNewDamageForm((p) => ({ ...p, severity: e.target.value }))}
                        >
                          {Object.entries(SEVERITY_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="form-label">Vị trí hư hỏng *</label>
                        <input
                          type="text"
                          className="form-control"
                          required
                          placeholder="Vd: Cản trước phải, Cửa sau trái, Kính lái..."
                          value={newDamageForm.location}
                          onChange={(e) => setNewDamageForm((p) => ({ ...p, location: e.target.value }))}
                        />
                      </div>
                      <div className="d-flex align-items-end">
                        <label className="form-check">
                          <input
                            type="checkbox"
                            className="form-check-input"
                            checked={newDamageForm.affectsSafety}
                            onChange={(e) => setNewDamageForm((p) => ({ ...p, affectsSafety: e.target.checked }))}
                          />
                          <span className="form-check-label fw-semibold text-danger">
                            Ảnh hưởng an toàn vận hành (tự khóa xe khỏi cho thuê)
                          </span>
                        </label>
                      </div>
                      <div className="vl-span-full">
                        <label className="form-label">Mô tả chi tiết lỗi *</label>
                        <textarea
                          className="form-control"
                          rows="2"
                          required
                          value={newDamageForm.description}
                          onChange={(e) => setNewDamageForm((p) => ({ ...p, description: e.target.value }))}
                        />
                      </div>
                      <div className="vl-span-full">
                        <label className="form-label">Upload Hình ảnh / Video minh chứng trước sửa (JPG, PNG, WEBP, MP4, WEBM)</label>
                        <input
                          type="file"
                          className="form-control"
                          accept="image/*,video/*"
                          multiple
                          onChange={async (e) => {
                            try {
                              setBusy(true);
                              const uploaded = await handleUploadMediaFiles(e.target.files);
                              setNewDamageForm((p) => ({
                                ...p,
                                beforePhotos: [...p.beforePhotos, ...uploaded.photos],
                                beforeVideos: [...p.beforeVideos, ...uploaded.videos],
                              }));
                            } catch (err) {
                              setError(err.response?.data?.message || 'Upload ảnh/video thất bại.');
                            } finally {
                              setBusy(false);
                            }
                          }}
                        />
                        <MediaGallery photos={newDamageForm.beforePhotos} videos={newDamageForm.beforeVideos} />
                      </div>
                    </div>
                    <div className="mt-3 d-flex gap-2">
                      <button type="submit" className="btn btn-primary" disabled={busy}>
                        Lưu hồ sơ lỗi
                      </button>
                      <button type="button" className="btn btn-outline-secondary" onClick={() => setDamageFormOpen(false)}>
                        Hủy
                      </button>
                    </div>
                  </form>
                )}

                <div className="vl-damage-list">
                  {filteredDamages.length === 0 ? (
                    <div className="alert alert-light border">Không có hồ sơ hư hỏng nào khớp bộ lọc.</div>
                  ) : (
                    filteredDamages.map((d) => (
                      <article
                        key={d.damageId}
                        className={`vl-card ${d.status === 'RESOLVED' ? 'vl-card--resolved' : ''}`}
                      >
                        <div className="vl-card__head">
                          <div>
                            <h3>
                              <code>{d.damageCode}</code> · {d.plateNumber} ({d.modelName}) — {d.location}
                            </h3>
                            <small className="text-muted">
                              Phát hiện: {formatDt(d.detectedAt)} · Người ghi nhận: {d.recordedByName || '—'}
                              {d.contractId ? ` · Hợp đồng #${d.contractId}` : ''}
                              {d.customerName ? ` · Khách: ${d.customerName} (${d.customerPhone || '—'})` : ''}
                            </small>
                          </div>
                          <div className="vl-badges">
                            <span className="badge bg-secondary-subtle text-dark">{ORIGIN_LABELS[d.originType] || d.originType}</span>
                            <span className={`badge ${d.affectsSafety ? 'bg-danger' : 'bg-warning text-dark'}`}>
                              {SEVERITY_LABELS[d.severity] || d.severity}
                              {d.affectsSafety ? ' · Mất an toàn' : ' · An toàn'}
                            </span>
                            <span className={`badge ${d.status === 'RESOLVED' ? 'bg-success' : 'bg-primary'}`}>
                              {DAMAGE_STATUS_LABELS[d.status] || d.status}
                            </span>
                          </div>
                        </div>

                        <p className="mb-1">{d.description}</p>
                        <div className="small text-muted mb-2">
                          Trách nhiệm khách hàng:{' '}
                          <strong>
                            {d.customerResponsible === true
                              ? 'Đã xác nhận khách chịu trách nhiệm'
                              : d.customerResponsible === false
                                ? 'Không thuộc trách nhiệm khách'
                                : 'Chưa kết luận / Chờ xác minh'}
                          </strong>
                          {d.repairPlan ? ` · Kế hoạch: ${d.repairPlan}` : ''}
                          {d.repairVendor ? ` · Gara sửa: ${d.repairVendor}` : ''}
                          {d.actualRepairCost != null
                            ? ` · Chi phí thực tế: ${Number(d.actualRepairCost).toLocaleString('vi-VN')} ₫`
                            : d.estimatedRepairCost != null
                              ? ` · Dự kiến: ${Number(d.estimatedRepairCost).toLocaleString('vi-VN')} ₫`
                              : ''}
                        </div>

                        {(d.beforePhotos?.length > 0 || d.beforeVideos?.length > 0) && (
                          <div className="mb-2">
                            <small className="fw-semibold d-block">Ảnh/Video trước sửa chữa:</small>
                            <MediaGallery photos={d.beforePhotos} videos={d.beforeVideos} />
                          </div>
                        )}
                        {d.repairSummary && (
                          <div className="alert alert-success py-2 px-3 small mb-2">
                            <strong>Kết quả sửa chữa ({formatDt(d.repairCompletedAt)}):</strong> {d.repairSummary}
                            <MediaGallery photos={d.afterPhotos} videos={d.afterVideos} />
                          </div>
                        )}

                        <div className="vl-card__actions">
                          {d.status !== 'RESOLVED' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary"
                                onClick={() =>
                                  setRepairAction({
                                    mode: 'plan',
                                    damage: d,
                                    form: {
                                      status: d.status === 'NEWLY_RECORDED' ? 'PENDING_ACTION' : d.status,
                                      severity: d.severity,
                                      affectsSafety: d.affectsSafety,
                                      repairPlan: d.repairPlan || '',
                                      estimatedRepairCost: d.estimatedRepairCost || '',
                                      customerResponsible:
                                        d.customerResponsible === null || d.customerResponsible === undefined
                                          ? ''
                                          : String(d.customerResponsible),
                                      notes: d.notes || '',
                                    },
                                  })
                                }
                              >
                                Đánh giá / Kế hoạch &amp; Xác minh
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-warning"
                                onClick={() =>
                                  setRepairAction({
                                    mode: 'start',
                                    damage: d,
                                    form: {
                                      repairVendor: d.repairVendor || '',
                                      estimatedRepairCost: d.estimatedRepairCost || '',
                                      estimatedCompletionDate: '',
                                      lockVehicleForRepair: true,
                                      repairNotes: d.repairNotes || '',
                                    },
                                  })
                                }
                              >
                                Đưa ra Gara sửa chữa
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-success"
                                onClick={() =>
                                  setRepairAction({
                                    mode: 'complete',
                                    damage: d,
                                    form: {
                                      repairVendor: d.repairVendor || '',
                                      repairSummary: '',
                                      actualRepairCost: d.estimatedRepairCost || '',
                                      repairNotes: '',
                                      afterPhotos: [],
                                      afterVideos: [],
                                    },
                                  })
                                }
                              >
                                Xác nhận đã khắc phục
                              </button>
                            </>
                          )}
                          {d.customerId && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => openCustomerHistory(d.customerId)}
                            >
                              Lịch sử khách hàng
                            </button>
                          )}
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: INDEPENDENT MAINTENANCE SCHEDULES & RECORDS */}
            {activeTab === 'maintenance' && (
              <div className="vl-section">
                <div className="alert alert-light border small">
                  Bảo dưỡng vận hành <strong>độc lập với quy trình trả xe</strong>. Hệ thống nhắc nhở theo chu kỳ thời gian
                  hoặc kilomet, và <strong>chỉ tính hoàn thành khi nhân viên xác nhận thực tế</strong>.
                </div>
                <div className="vl-grid">
                  {(maintenanceOverview?.schedules || []).map((s) => {
                    const dueInfo = DUE_STATUS_LABELS[s.dueStatus] || DUE_STATUS_LABELS.UNSCHEDULED;
                    return (
                      <article key={s.vehicleId} className="vl-card">
                        <div className="vl-card__head">
                          <div>
                            <h3>
                              {s.modelName} — <span>{s.plateNumber}</span>
                            </h3>
                            <small className="text-muted">
                              {s.stationName} · ODO hiện tại: <strong>{Number(s.mileage || 0).toLocaleString('vi-VN')} km</strong>
                            </small>
                          </div>
                          <span className={`badge ${dueInfo.cls}`}>{dueInfo.label}</span>
                        </div>

                        <div className="vl-maint-meta">
                          <div>
                            <span>Chu kỳ:</span> <strong>{CYCLE_LABELS[s.maintenanceCycleType] || s.maintenanceCycleType}</strong>
                          </div>
                          <div>
                            <span>Lần gần nhất:</span> <strong>{formatDateOnly(s.lastMaintenanceDate)}</strong>
                            {s.lastMaintenanceMileage != null
                              ? ` (${Number(s.lastMaintenanceMileage).toLocaleString('vi-VN')} km)`
                              : ''}
                          </div>
                          <div>
                            <span>Dự kiến tiếp theo:</span>{' '}
                            <strong>
                              {s.nextMaintenanceDate ? formatDateOnly(s.nextMaintenanceDate) : 'Chưa đặt ngày'}
                              {s.nextMaintenanceMileage != null
                                ? ` / ${Number(s.nextMaintenanceMileage).toLocaleString('vi-VN')} km`
                                : ''}
                            </strong>
                          </div>
                        </div>

                        <div className="vl-card__actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() =>
                              setScheduleTarget({
                                vehicleId: s.vehicleId,
                                plateNumber: s.plateNumber,
                                maintenanceCycleType: s.maintenanceCycleType || 'EVERY_6_MONTHS',
                                maintenanceIntervalDays: s.maintenanceIntervalDays || '',
                                maintenanceIntervalKm: s.maintenanceIntervalKm || '',
                                nextMaintenanceDate: s.nextMaintenanceDate ? String(s.nextMaintenanceDate).slice(0, 10) : '',
                                nextMaintenanceMileage: s.nextMaintenanceMileage || '',
                              })
                            }
                          >
                            Thiết lập chu kỳ
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() =>
                              setNewMaintForm({
                                vehicleId: s.vehicleId,
                                plateNumber: s.plateNumber,
                                maintenanceType: 'Bảo dưỡng định kỳ',
                                issueDescription: '',
                                vendorName: '',
                                cost: '',
                                status: 'IN_PROGRESS',
                                remarks: '',
                                photos: [],
                                videos: [],
                              })
                            }
                          >
                            + Tạo phiếu bảo dưỡng
                          </button>
                        </div>

                        {s.records?.length > 0 && (
                          <div className="mt-3">
                            <strong className="small d-block mb-1">Lịch sử bảo dưỡng ({s.records.length}):</strong>
                            <div className="table-responsive">
                              <table className="table table-sm mb-0 small">
                                <thead>
                                  <tr>
                                    <th>Nội dung</th>
                                    <th>Đơn vị</th>
                                    <th>Chi phí</th>
                                    <th>Trạng thái</th>
                                    <th />
                                  </tr>
                                </thead>
                                <tbody>
                                  {s.records.map((r) => (
                                    <tr key={r.maintenanceId}>
                                      <td>
                                        <strong>{r.issueDescription}</strong>
                                        <div className="text-muted">Lịch: {formatDt(r.scheduledAt)}</div>
                                      </td>
                                      <td>{r.vendorName || 'Nội bộ trạm'}</td>
                                      <td>{r.cost != null ? `${Number(r.cost).toLocaleString('vi-VN')} ₫` : '—'}</td>
                                      <td>
                                        <span className={`badge ${r.status === 'CLOSED' ? 'bg-success' : 'bg-warning text-dark'}`}>
                                          {r.status === 'CLOSED' ? 'Đã hoàn tất' : r.status === 'IN_PROGRESS' ? 'Đang thực hiện' : 'Đã lên lịch'}
                                        </span>
                                      </td>
                                      <td>
                                        {r.status !== 'CLOSED' && (
                                          <button
                                            type="button"
                                            className="btn btn-xs btn-success"
                                            onClick={() =>
                                              setCompleteMaintTarget({
                                                maintenanceId: r.maintenanceId,
                                                plateNumber: s.plateNumber,
                                                vendorName: r.vendorName || '',
                                                cost: r.cost || '',
                                                mileageAtMaintenance: s.mileage || '',
                                                remarks: r.remarks || '',
                                                photos: [],
                                                videos: [],
                                              })
                                            }
                                          >
                                            Hoàn tất
                                          </button>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 4: MULTI-CRITERIA SEARCH & FULL VEHICLE / CUSTOMER HISTORY */}
            {activeTab === 'history' && (
              <div className="vl-section">
                <form className="vl-panel-form" onSubmit={runSearch}>
                  <h4>Tra cứu đa tiêu chí (Xe · Khách hàng · Hợp đồng · Lỗi hư hỏng)</h4>
                  <div className="vl-search-grid">
                    <input
                      className="form-control"
                      placeholder="Tên khách hàng"
                      value={searchFilters.customerName}
                      onChange={(e) => setSearchFilters((p) => ({ ...p, customerName: e.target.value }))}
                    />
                    <input
                      className="form-control"
                      placeholder="Số điện thoại"
                      value={searchFilters.phone}
                      onChange={(e) => setSearchFilters((p) => ({ ...p, phone: e.target.value }))}
                    />
                    <input
                      className="form-control"
                      placeholder="Mã khách hàng"
                      value={searchFilters.customerId}
                      onChange={(e) => setSearchFilters((p) => ({ ...p, customerId: e.target.value }))}
                    />
                    <input
                      className="form-control"
                      placeholder="Biển số xe"
                      value={searchFilters.plateNumber}
                      onChange={(e) => setSearchFilters((p) => ({ ...p, plateNumber: e.target.value }))}
                    />
                    <input
                      className="form-control"
                      placeholder="Mã xe"
                      value={searchFilters.vehicleId}
                      onChange={(e) => setSearchFilters((p) => ({ ...p, vehicleId: e.target.value }))}
                    />
                    <input
                      className="form-control"
                      placeholder="Mã hợp đồng"
                      value={searchFilters.contractId}
                      onChange={(e) => setSearchFilters((p) => ({ ...p, contractId: e.target.value }))}
                    />
                    <input
                      type="date"
                      className="form-control"
                      title="Ngày thuê"
                      value={searchFilters.rentalDate}
                      onChange={(e) => setSearchFilters((p) => ({ ...p, rentalDate: e.target.value }))}
                    />
                    <input
                      type="date"
                      className="form-control"
                      title="Ngày phát hiện lỗi"
                      value={searchFilters.damageDate}
                      onChange={(e) => setSearchFilters((p) => ({ ...p, damageDate: e.target.value }))}
                    />
                    <select
                      className="form-select"
                      value={searchFilters.status}
                      onChange={(e) => setSearchFilters((p) => ({ ...p, status: e.target.value }))}
                    >
                      <option value="">Trạng thái sửa chữa</option>
                      {Object.entries(DAMAGE_STATUS_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className="btn btn-primary" disabled={busy}>
                      Tra cứu
                    </button>
                  </div>
                </form>

                {searchResult && (
                  <div className="vl-card">
                    <h4>
                      Kết quả tra cứu ({searchResult.contracts?.length || 0} hợp đồng · {searchResult.damages?.length || 0} hồ sơ lỗi)
                    </h4>
                    {searchResult.contracts?.length > 0 && (
                      <div className="table-responsive mb-3">
                        <table className="table table-sm">
                          <thead>
                            <tr>
                              <th>HĐ</th>
                              <th>Xe</th>
                              <th>Khách hàng</th>
                              <th>Thời gian thuê</th>
                              <th>Trạng thái</th>
                              <th>Xem nhanh</th>
                            </tr>
                          </thead>
                          <tbody>
                            {searchResult.contracts.map((c) => (
                              <tr key={c.contractId}>
                                <td>#{c.contractId}</td>
                                <td>{c.plateNumber} ({c.modelName})</td>
                                <td>
                                  {c.customerName} ({c.customerPhone || '—'})
                                </td>
                                <td>
                                  {formatDt(c.startTime)} → {formatDt(c.actualReturnTime || c.endTime)}
                                </td>
                                <td>{c.status}</td>
                                <td className="d-flex gap-1">
                                  {c.vehicleId && (
                                    <button
                                      type="button"
                                      className="btn btn-xs btn-outline-primary"
                                      onClick={() => openVehicleHistory(c.vehicleId)}
                                    >
                                      Hồ sơ xe
                                    </button>
                                  )}
                                  {c.customerId && (
                                    <button
                                      type="button"
                                      className="btn btn-xs btn-outline-secondary"
                                      onClick={() => openCustomerHistory(c.customerId)}
                                    >
                                      Hồ sơ khách
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {searchResult.damages?.length > 0 && (
                      <ul className="small mb-0">
                        {searchResult.damages.map((d) => (
                          <li key={d.damageId}>
                            <code>{d.damageCode}</code> · <strong>{d.plateNumber}</strong> · {d.location} (
                            {DAMAGE_STATUS_LABELS[d.status]}) — {d.description}
                            {d.customerName ? ` [Khách: ${d.customerName}]` : ''}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {vehicleHistory && (
                  <div className="vl-card">
                    <div className="vl-card__head">
                      <div>
                        <h3>
                          Hồ sơ vòng đời xe: {vehicleHistory.vehicle?.model?.modelName} — {vehicleHistory.vehicle?.plateNumber}
                        </h3>
                        <small className="text-muted">
                          Tổng chi phí sửa chữa: <strong>{Number(vehicleHistory.totalRepairCost || 0).toLocaleString('vi-VN')} ₫</strong> · Tổng
                          chi phí bảo dưỡng: <strong>{Number(vehicleHistory.totalMaintenanceCost || 0).toLocaleString('vi-VN')} ₫</strong>
                        </small>
                      </div>
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setVehicleHistory(null)}>
                        Đóng
                      </button>
                    </div>
                    <div className="vl-history-sections">
                      {vehicleHistory.chargingHistory && (
                        <div>
                          <h5>
                            Lịch sử sử dụng trạm sạc của xe ({vehicleHistory.chargingHistory.totalSessions || 0} lượt · Tổng chi phí:{' '}
                            {Number(vehicleHistory.chargingHistory.totalChargingCost || 0).toLocaleString('vi-VN')} ₫)
                          </h5>
                          {(vehicleHistory.chargingHistory.stationsUsed || []).length > 0 && (
                            <p className="small text-muted mb-2">
                              Các trạm đã sạc: <strong>{vehicleHistory.chargingHistory.stationsUsed.join(', ')}</strong>
                            </p>
                          )}
                          {(vehicleHistory.chargingHistory.sessions || []).length === 0 ? (
                            <p className="small text-muted">Xe chưa có phiên sạc nào.</p>
                          ) : (
                            (vehicleHistory.chargingHistory.sessions || []).map((s) => (
                              <div key={s.bookingId} className="border rounded p-2 mb-2 small">
                                <strong>{s.registrationCode || `#${s.bookingId}`}</strong> · {s.station?.name} ({s.port?.portCode}) ·{' '}
                                {formatDt(s.startTime)} · Pin: {s.startBattery ?? s.currentBatteryPercent ?? '—'}% → {s.endBattery ?? '—'}% · Chi phí:{' '}
                                <strong>{Number(s.totalPrice ?? s.estimatedPrice ?? 0).toLocaleString('vi-VN')} ₫</strong> ({s.bookingStatus})
                              </div>
                            ))
                          )}
                        </div>
                      )}
                      <div>
                        <h5>Toàn bộ lịch sử hư hỏng (kể cả đã sửa — {vehicleHistory.damages?.length || 0})</h5>
                        {(vehicleHistory.damages || []).map((d) => (
                          <div key={d.damageId} className="border rounded p-2 mb-2 small">
                            <strong>{d.damageCode}</strong> — {d.location} ({DAMAGE_STATUS_LABELS[d.status]} · {ORIGIN_LABELS[d.originType]})
                            <div>{d.description}</div>
                            {d.repairSummary && <div className="text-success">Đã sửa: {d.repairSummary}</div>}
                            <MediaGallery
                              photos={[...(d.beforePhotos || []), ...(d.afterPhotos || [])]}
                              videos={[...(d.beforeVideos || []), ...(d.afterVideos || [])]}
                            />
                          </div>
                        ))}
                      </div>
                      <div>
                        <h5>Phiếu kiểm tra bàn giao &amp; trả xe ({vehicleHistory.inspectionReports?.length || 0})</h5>
                        {(vehicleHistory.inspectionReports || []).map((r) => (
                          <div key={r.reportId} className="border rounded p-2 mb-2 small">
                            <strong>{r.reportType}</strong> ({formatDt(r.reportTime)}) · Pin {r.battery}% · ODO {r.mileage ?? '—'} km · NV: {r.staffName}
                            <div>{r.damageDescription || r.exteriorNotes || 'Không ghi nhận bất thường'}</div>
                            <MediaGallery photos={r.photos} videos={r.videos} />
                          </div>
                        ))}
                      </div>
                      <div>
                        <h5>Lịch sử vệ sinh ({vehicleHistory.cleaningLogs?.length || 0})</h5>
                        {(vehicleHistory.cleaningLogs || []).map((c) => (
                          <div key={c.cleaningId} className="border rounded p-2 mb-2 small">
                            <strong>{formatDt(c.cleanedAt)}</strong> · NV: {c.staffName} · {c.status}
                            <div>{c.notes || 'Đã hoàn tất đầy đủ 6 hạng mục vệ sinh.'}</div>
                            <MediaGallery photos={c.photos} />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-top">
                      <h5>Lịch sử điều phối giữa các trạm ({vehicleHistory.dispatchHistory?.length || 0})</h5>
                      {(vehicleHistory.dispatchHistory || []).length === 0 ? (
                        <p className="small text-muted mb-0">Xe chưa có lượt điều phối nào giữa các trạm.</p>
                      ) : (
                        <ul className="small mb-0">
                          {vehicleHistory.dispatchHistory.map((dp) => (
                            <li key={dp.dispatchId}>
                              <strong>{formatDt(dp.dispatchedAt)}</strong>: {dp.fromStationName} →{' '}
                              <strong>{dp.toStationName}</strong> ({dp.reason || 'Điều phối trạm'}) — Bởi:{' '}
                              {dp.dispatchedByName}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}

                {customerHistory && (
                  <div className="vl-card">
                    <div className="vl-card__head">
                      <div>
                        <h3>
                          Hồ sơ lịch sử khách hàng: {customerHistory.customer?.name} (#{customerHistory.customer?.userId})
                        </h3>
                        <small className="text-muted">
                          Email: {customerHistory.customer?.email} · SĐT: {customerHistory.customer?.phone || '—'} · CCCD:{' '}
                          {customerHistory.customer?.personalIdImage ? 'Đã lưu' : 'Chưa có'} · GPLX:{' '}
                          {customerHistory.customer?.licenseImage ? 'Đã lưu' : 'Chưa có'}
                        </small>
                      </div>
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setCustomerHistory(null)}>
                        Đóng
                      </button>
                    </div>
                    <h5>Các hợp đồng đã thuê ({customerHistory.contracts?.length || 0})</h5>
                    <ul className="small">
                      {(customerHistory.contracts || []).map((c) => (
                        <li key={c.contractId}>
                          HĐ #{c.contractId} · {c.plateNumber} ({c.modelName}) · {formatDt(c.startTime)} →{' '}
                          {formatDt(c.actualReturnTime || c.endTime)} · <strong>{c.status}</strong>
                        </li>
                      ))}
                    </ul>
                    <h5>Hồ sơ hư hỏng liên quan ({customerHistory.damages?.length || 0})</h5>
                    {(customerHistory.damages || []).length === 0 ? (
                      <p className="small text-muted">Không có hư hỏng nào ghi nhận liên quan tới khách hàng này.</p>
                    ) : (
                      customerHistory.damages.map((d) => (
                        <div key={d.damageId} className="border rounded p-2 mb-2 small">
                          <strong>{d.damageCode}</strong> · HĐ #{d.contractId || '—'} · {d.plateNumber} · {d.location} (
                          {DAMAGE_STATUS_LABELS[d.status]})
                          <div>{d.description}</div>
                          <MediaGallery
                            photos={[...(d.beforePhotos || []), ...(d.afterPhotos || [])]}
                            videos={[...(d.beforeVideos || []), ...(d.afterVideos || [])]}
                          />
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: VEHICLE INTER-STATION DISPATCH & DISPATCH HISTORY */}
            {activeTab === 'dispatches' && (
              <div className="vl-section">
                <div className="vl-card mb-4">
                  <div className="vl-card__head">
                    <div>
                      <h3 className="mb-1">Điều phối xe giữa các trạm</h3>
                      <small className="text-muted">
                        Chuyển xe (không ở trạng thái đang thuê) sang chi nhánh khác và tự động lưu vết vào lịch sử điều phối trọn đời.
                      </small>
                    </div>
                  </div>

                  <form onSubmit={handleSubmitDispatch}>
                    <div className="row g-3">
                      <div className="col-md-4">
                        <label className="form-label fw-semibold">Chọn xe cần điều phối *</label>
                        <select
                          className="form-select"
                          value={dispatchForm.vehicleId}
                          onChange={(e) => setDispatchForm((p) => ({ ...p, vehicleId: e.target.value, toStationId: '' }))}
                          required
                        >
                          <option value="">-- Chọn xe --</option>
                          {vehicles.map((v) => (
                            <option
                              key={v.vehicleId}
                              value={v.vehicleId}
                              disabled={v.operationalStatus === 'RENTED'}
                            >
                              {v.plateNumber} · {v.modelName} — {v.stationName} ({OP_STATUS_LABELS[v.operationalStatus]?.label || v.operationalStatus})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-md-4">
                        <label className="form-label fw-semibold">Trạm đích *</label>
                        <select
                          className="form-select"
                          value={dispatchForm.toStationId}
                          onChange={(e) => setDispatchForm((p) => ({ ...p, toStationId: e.target.value }))}
                          required
                          disabled={!dispatchForm.vehicleId}
                        >
                          <option value="">-- Chọn trạm đích --</option>
                          {stations
                            .filter((st) => {
                              const sel = vehicles.find((v) => String(v.vehicleId) === String(dispatchForm.vehicleId));
                              return !sel || String(st.stationId) !== String(sel.stationId);
                            })
                            .map((st) => (
                              <option key={st.stationId} value={st.stationId}>
                                {st.name}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="col-md-4">
                        <label className="form-label fw-semibold">Lý do điều phối</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="VD: Cân bằng nhu cầu cao điểm"
                          value={dispatchForm.reason}
                          onChange={(e) => setDispatchForm((p) => ({ ...p, reason: e.target.value }))}
                        />
                        <div className="d-flex flex-wrap gap-1 mt-2">
                          {['Cân bằng nhu cầu cao điểm', 'Bổ sung xe sau bảo dưỡng', 'Hỗ trợ chi nhánh thiếu xe'].map((r) => (
                            <button
                              key={r}
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => setDispatchForm((p) => ({ ...p, reason: r }))}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="col-12 d-flex justify-content-end">
                        <button type="submit" className="btn btn-primary px-4" disabled={busy}>
                          {busy ? 'Đang điều phối...' : 'Xác nhận điều phối xe'}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>

                <div className="vl-card">
                  <div className="vl-card__head">
                    <div>
                      <h3 className="mb-0">Lịch sử điều phối giữa các trạm ({dispatches.length})</h3>
                    </div>
                    <div style={{ minWidth: '240px' }}>
                      <select
                        className="form-select form-select-sm"
                        value={dispatchFilterVehicleId}
                        onChange={(e) => setDispatchFilterVehicleId(e.target.value)}
                      >
                        <option value="">Tất cả xe</option>
                        {vehicles.map((v) => (
                          <option key={v.vehicleId} value={v.vehicleId}>
                            {v.plateNumber} — {v.modelName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {dispatches.filter((d) => !dispatchFilterVehicleId || String(d.vehicleId) === String(dispatchFilterVehicleId)).length === 0 ? (
                    <p className="text-muted text-center py-4 mb-0">Chưa có lịch sử điều phối nào.</p>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-hover align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Thời gian</th>
                            <th>Xe / Biển số</th>
                            <th>Trạm nguồn → Trạm đích</th>
                            <th>Người thực hiện</th>
                            <th>Lý do điều phối</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dispatches
                            .filter((d) => !dispatchFilterVehicleId || String(d.vehicleId) === String(dispatchFilterVehicleId))
                            .map((dp) => (
                              <tr key={dp.dispatchId}>
                                <td className="small">{formatDt(dp.dispatchedAt)}</td>
                                <td>
                                  <div className="fw-bold">{dp.plateNumber}</div>
                                  <small className="text-muted">{dp.vehicleName}</small>
                                </td>
                                <td>
                                  <span className="badge bg-light text-dark border">{dp.fromStationName}</span>
                                  <span className="mx-2 fw-bold text-primary">→</span>
                                  <span className="badge bg-primary">{dp.toStationName}</span>
                                </td>
                                <td>{dp.dispatchedByName || 'Quản trị viên'}</td>
                                <td>{dp.reason || '—'}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* MODAL: BASELINE CONDITION UPDATE */}
        {editingBaseline && (
          <div className="vl-modal-backdrop" onClick={() => !busy && setEditingBaseline(null)}>
            <form className="vl-modal" onSubmit={saveBaseline} onClick={(e) => e.stopPropagation()}>
              <h3>Cập nhật tình trạng ban đầu — {editingBaseline.plateNumber}</h3>
              <div className="vl-form-grid">
                <div>
                  <label className="form-label">Trạng thái hoạt động</label>
                  <select
                    className="form-select"
                    value={editingBaseline.operationalStatus}
                    onChange={(e) => setEditingBaseline((p) => ({ ...p, operationalStatus: e.target.value }))}
                  >
                    {Object.entries(OP_STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label">Mức pin (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="form-control"
                    value={editingBaseline.batteryLevel}
                    onChange={(e) => setEditingBaseline((p) => ({ ...p, batteryLevel: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="form-label">Số km (ODO)</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control"
                    value={editingBaseline.mileage}
                    onChange={(e) => setEditingBaseline((p) => ({ ...p, mileage: e.target.value }))}
                  />
                </div>
                <div className="vl-span-full">
                  <label className="form-label">Mô tả ngoại thất &amp; nội thất tổng thể</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    value={editingBaseline.overallConditionNotes}
                    onChange={(e) => setEditingBaseline((p) => ({ ...p, overallConditionNotes: e.target.value }))}
                  />
                </div>
                <div className="vl-span-full">
                  <label className="form-label">Upload thêm ảnh/video tổng thể xe</label>
                  <input
                    type="file"
                    className="form-control"
                    accept="image/*,video/*"
                    multiple
                    onChange={async (e) => {
                      setBusy(true);
                      try {
                        const uploaded = await handleUploadMediaFiles(e.target.files);
                        setEditingBaseline((p) => ({
                          ...p,
                          galleryMedia: [...(p.galleryMedia || []), ...uploaded.photos, ...uploaded.videos],
                        }));
                      } catch (err) {
                        setError(err.response?.data?.message || 'Upload thất bại.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                  <MediaGallery photos={editingBaseline.galleryMedia} />
                </div>
              </div>
              <div className="mt-3 d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setEditingBaseline(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL: MANDATORY POST-RETURN CLEANING */}
        {cleaningTarget && (
          <div className="vl-modal-backdrop" onClick={() => !busy && setCleaningTarget(null)}>
            <form className="vl-modal" onSubmit={saveCleaning} onClick={(e) => e.stopPropagation()}>
              <h3>Phiếu vệ sinh xe — {cleaningTarget.plateNumber}</h3>
              <p className="small text-muted">
                Hoàn thành vệ sinh bắt buộc sau trả xe. Nếu xe không có lỗi mất an toàn, trạng thái hoạt động sẽ tự động
                mở lại <strong>Sẵn sàng cho thuê</strong>.
              </p>
              <div className="vl-check-grid">
                {[
                  ['cleanedExterior', 'Vệ sinh ngoại thất'],
                  ['cleanedInterior', 'Vệ sinh nội thất'],
                  ['vacuumed', 'Hút bụi sàn & khoang xe'],
                  ['wipedSeatsAndDashboard', 'Lau ghế & taplo'],
                  ['cleanedTrunk', 'Vệ sinh khoang hành lý'],
                  ['checkedAccessories', 'Kiểm tra phụ kiện (thẻ xe, cáp sạc, thảm)'],
                ].map(([field, label]) => (
                  <label key={field} className="form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      checked={Boolean(cleaningTarget[field])}
                      onChange={(e) => setCleaningTarget((p) => ({ ...p, [field]: e.target.checked }))}
                    />
                    <span className="form-check-label">{label}</span>
                  </label>
                ))}
              </div>
              <div className="mt-2">
                <label className="form-label">Ghi chú vệ sinh</label>
                <textarea
                  className="form-control"
                  rows="2"
                  value={cleaningTarget.notes}
                  onChange={(e) => setCleaningTarget((p) => ({ ...p, notes: e.target.value }))}
                />
              </div>
              <div className="mt-2">
                <label className="form-label">Ảnh sau vệ sinh (tùy chọn)</label>
                <input
                  type="file"
                  className="form-control"
                  accept="image/*"
                  multiple
                  onChange={async (e) => {
                    setBusy(true);
                    try {
                      const uploaded = await handleUploadMediaFiles(e.target.files);
                      setCleaningTarget((p) => ({ ...p, photos: [...(p.photos || []), ...uploaded.photos] }));
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
                <MediaGallery photos={cleaningTarget.photos} />
              </div>
              <div className="mt-3 d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setCleaningTarget(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Xác nhận hoàn thành vệ sinh
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL: REPAIR WORKFLOW ACTION (PLAN / START / COMPLETE) */}
        {repairAction && (
          <div className="vl-modal-backdrop" onClick={() => !busy && setRepairAction(null)}>
            <form className="vl-modal" onSubmit={submitRepairAction} onClick={(e) => e.stopPropagation()}>
              <h3>
                {repairAction.mode === 'plan'
                  ? `Đánh giá & Kế hoạch xử lý — ${repairAction.damage.damageCode}`
                  : repairAction.mode === 'start'
                    ? `Đưa xe đến Gara sửa chữa — ${repairAction.damage.damageCode}`
                    : `Xác nhận hoàn tất sửa chữa — ${repairAction.damage.damageCode}`}
              </h3>
              <div className="vl-form-grid">
                {repairAction.mode === 'plan' && (
                  <>
                    <div>
                      <label className="form-label">Trạng thái xử lý</label>
                      <select
                        className="form-select"
                        value={repairAction.form.status}
                        onChange={(e) =>
                          setRepairAction((p) => ({ ...p, form: { ...p.form, status: e.target.value } }))
                        }
                      >
                        <option value="NEWLY_RECORDED">Mới ghi nhận</option>
                        <option value="PENDING_VERIFICATION">Chờ xác minh</option>
                        <option value="PENDING_ACTION">Chờ xử lý</option>
                      </select>
                    </div>
                    <div>
                      <label className="form-label">Kết luận trách nhiệm khách hàng</label>
                      <select
                        className="form-select"
                        value={repairAction.form.customerResponsible}
                        onChange={(e) =>
                          setRepairAction((p) => ({ ...p, form: { ...p.form, customerResponsible: e.target.value } }))
                        }
                      >
                        <option value="">Chưa kết luận / Chờ xác minh</option>
                        <option value="true">Xác nhận khách hàng chịu trách nhiệm</option>
                        <option value="false">Không thuộc trách nhiệm khách hàng</option>
                      </select>
                    </div>
                    <div>
                      <label className="form-label">Chi phí dự kiến (₫)</label>
                      <input
                        type="number"
                        className="form-control"
                        value={repairAction.form.estimatedRepairCost}
                        onChange={(e) =>
                          setRepairAction((p) => ({ ...p, form: { ...p.form, estimatedRepairCost: e.target.value } }))
                        }
                      />
                    </div>
                    <div className="d-flex align-items-end">
                      <label className="form-check">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={Boolean(repairAction.form.affectsSafety)}
                          onChange={(e) =>
                            setRepairAction((p) => ({ ...p, form: { ...p.form, affectsSafety: e.target.checked } }))
                          }
                        />
                        <span className="form-check-label text-danger fw-semibold">Ảnh hưởng an toàn</span>
                      </label>
                    </div>
                    <div className="vl-span-full">
                      <label className="form-label">Phương án xử lý</label>
                      <textarea
                        className="form-control"
                        rows="2"
                        value={repairAction.form.repairPlan}
                        onChange={(e) =>
                          setRepairAction((p) => ({ ...p, form: { ...p.form, repairPlan: e.target.value } }))
                        }
                      />
                    </div>
                  </>
                )}

                {repairAction.mode === 'start' && (
                  <>
                    <div className="vl-span-full">
                      <label className="form-label">Tên Gara / Đơn vị sửa chữa bên ngoài *</label>
                      <input
                        type="text"
                        required
                        className="form-control"
                        placeholder="Vd: Xưởng dịch vụ VinFast Đà Nẵng"
                        value={repairAction.form.repairVendor}
                        onChange={(e) =>
                          setRepairAction((p) => ({ ...p, form: { ...p.form, repairVendor: e.target.value } }))
                        }
                      />
                    </div>
                    <div>
                      <label className="form-label">Chi phí dự kiến (₫)</label>
                      <input
                        type="number"
                        className="form-control"
                        value={repairAction.form.estimatedRepairCost}
                        onChange={(e) =>
                          setRepairAction((p) => ({ ...p, form: { ...p.form, estimatedRepairCost: e.target.value } }))
                        }
                      />
                    </div>
                    <div>
                      <label className="form-label">Ngày dự kiến xong</label>
                      <input
                        type="date"
                        className="form-control"
                        value={repairAction.form.estimatedCompletionDate}
                        onChange={(e) =>
                          setRepairAction((p) => ({
                            ...p,
                            form: { ...p.form, estimatedCompletionDate: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="vl-span-full">
                      <label className="form-check">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={Boolean(repairAction.form.lockVehicleForRepair)}
                          onChange={(e) =>
                            setRepairAction((p) => ({
                              ...p,
                              form: { ...p.form, lockVehicleForRepair: e.target.checked },
                            }))
                          }
                        />
                        <span className="form-check-label">Chuyển trạng thái xe sang Đang sửa chữa (ngừng nhận đặt)</span>
                      </label>
                    </div>
                  </>
                )}

                {repairAction.mode === 'complete' && (
                  <>
                    <div className="vl-span-full">
                      <label className="form-label">Nội dung đã sửa chữa *</label>
                      <textarea
                        required
                        rows="2"
                        className="form-control"
                        placeholder="Vd: Đã sơn dặm cản trước, đánh bóng, kiểm tra cảm biến hoàn hảo."
                        value={repairAction.form.repairSummary}
                        onChange={(e) =>
                          setRepairAction((p) => ({ ...p, form: { ...p.form, repairSummary: e.target.value } }))
                        }
                      />
                    </div>
                    <div>
                      <label className="form-label">Chi phí thực tế (₫)</label>
                      <input
                        type="number"
                        className="form-control"
                        value={repairAction.form.actualRepairCost}
                        onChange={(e) =>
                          setRepairAction((p) => ({ ...p, form: { ...p.form, actualRepairCost: e.target.value } }))
                        }
                      />
                    </div>
                    <div>
                      <label className="form-label">Đơn vị thực hiện</label>
                      <input
                        type="text"
                        className="form-control"
                        value={repairAction.form.repairVendor}
                        onChange={(e) =>
                          setRepairAction((p) => ({ ...p, form: { ...p.form, repairVendor: e.target.value } }))
                        }
                      />
                    </div>
                    <div className="vl-span-full">
                      <label className="form-label">Ảnh / Video sau khi sửa chữa</label>
                      <input
                        type="file"
                        className="form-control"
                        accept="image/*,video/*"
                        multiple
                        onChange={async (e) => {
                          setBusy(true);
                          try {
                            const uploaded = await handleUploadMediaFiles(e.target.files);
                            setRepairAction((p) => ({
                              ...p,
                              form: {
                                ...p.form,
                                afterPhotos: [...(p.form.afterPhotos || []), ...uploaded.photos],
                                afterVideos: [...(p.form.afterVideos || []), ...uploaded.videos],
                              },
                            }));
                          } finally {
                            setBusy(false);
                          }
                        }}
                      />
                      <MediaGallery photos={repairAction.form.afterPhotos} videos={repairAction.form.afterVideos} />
                    </div>
                  </>
                )}
              </div>
              <div className="mt-3 d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setRepairAction(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Xác nhận lưu
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL: MAINTENANCE SCHEDULE */}
        {scheduleTarget && (
          <div className="vl-modal-backdrop" onClick={() => !busy && setScheduleTarget(null)}>
            <form className="vl-modal" onSubmit={saveSchedule} onClick={(e) => e.stopPropagation()}>
              <h3>Thiết lập chu kỳ bảo dưỡng — {scheduleTarget.plateNumber}</h3>
              <div className="vl-form-grid">
                <div className="vl-span-full">
                  <label className="form-label">Chu kỳ bảo dưỡng</label>
                  <select
                    className="form-select"
                    value={scheduleTarget.maintenanceCycleType}
                    onChange={(e) => setScheduleTarget((p) => ({ ...p, maintenanceCycleType: e.target.value }))}
                  >
                    {Object.entries(CYCLE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                {scheduleTarget.maintenanceCycleType === 'CUSTOM_DAYS' && (
                  <div>
                    <label className="form-label">Số ngày / chu kỳ</label>
                    <input
                      type="number"
                      min="1"
                      className="form-control"
                      value={scheduleTarget.maintenanceIntervalDays}
                      onChange={(e) => setScheduleTarget((p) => ({ ...p, maintenanceIntervalDays: e.target.value }))}
                    />
                  </div>
                )}
                {scheduleTarget.maintenanceCycleType === 'BY_MILEAGE' && (
                  <div>
                    <label className="form-label">Số km / chu kỳ</label>
                    <input
                      type="number"
                      min="100"
                      className="form-control"
                      value={scheduleTarget.maintenanceIntervalKm}
                      onChange={(e) => setScheduleTarget((p) => ({ ...p, maintenanceIntervalKm: e.target.value }))}
                    />
                  </div>
                )}
                <div>
                  <label className="form-label">Ngày dự kiến tiếp theo (tùy chọn)</label>
                  <input
                    type="date"
                    className="form-control"
                    value={scheduleTarget.nextMaintenanceDate}
                    onChange={(e) => setScheduleTarget((p) => ({ ...p, nextMaintenanceDate: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="form-label">Số km dự kiến tiếp theo (tùy chọn)</label>
                  <input
                    type="number"
                    className="form-control"
                    value={scheduleTarget.nextMaintenanceMileage}
                    onChange={(e) => setScheduleTarget((p) => ({ ...p, nextMaintenanceMileage: e.target.value }))}
                  />
                </div>
              </div>
              <div className="mt-3 d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setScheduleTarget(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Lưu chu kỳ
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL: NEW MAINTENANCE RECORD */}
        {newMaintForm && (
          <div className="vl-modal-backdrop" onClick={() => !busy && setNewMaintForm(null)}>
            <form className="vl-modal" onSubmit={saveNewMaintenance} onClick={(e) => e.stopPropagation()}>
              <h3>Tạo phiếu bảo dưỡng thực tế — {newMaintForm.plateNumber}</h3>
              <div className="vl-form-grid">
                <div>
                  <label className="form-label">Loại bảo dưỡng</label>
                  <input
                    type="text"
                    className="form-control"
                    value={newMaintForm.maintenanceType}
                    onChange={(e) => setNewMaintForm((p) => ({ ...p, maintenanceType: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="form-label">Đơn vị thực hiện</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Vd: Xưởng VinFast Đà Nẵng"
                    value={newMaintForm.vendorName}
                    onChange={(e) => setNewMaintForm((p) => ({ ...p, vendorName: e.target.value }))}
                  />
                </div>
                <div className="vl-span-full">
                  <label className="form-label">Nội dung bảo dưỡng *</label>
                  <textarea
                    required
                    rows="2"
                    className="form-control"
                    value={newMaintForm.issueDescription}
                    onChange={(e) => setNewMaintForm((p) => ({ ...p, issueDescription: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="form-label">Trạng thái ban đầu</label>
                  <select
                    className="form-select"
                    value={newMaintForm.status}
                    onChange={(e) => setNewMaintForm((p) => ({ ...p, status: e.target.value }))}
                  >
                    <option value="OPEN">Đã lên lịch (Mở)</option>
                    <option value="IN_PROGRESS">Đang bảo dưỡng (khóa xe tạm thời)</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Chi phí dự kiến (₫)</label>
                  <input
                    type="number"
                    className="form-control"
                    value={newMaintForm.cost}
                    onChange={(e) => setNewMaintForm((p) => ({ ...p, cost: e.target.value }))}
                  />
                </div>
              </div>
              <div className="mt-3 d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setNewMaintForm(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Tạo phiếu
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL: COMPLETE MAINTENANCE */}
        {completeMaintTarget && (
          <div className="vl-modal-backdrop" onClick={() => !busy && setCompleteMaintTarget(null)}>
            <form className="vl-modal" onSubmit={saveCompleteMaintenance} onClick={(e) => e.stopPropagation()}>
              <h3>Xác nhận hoàn tất bảo dưỡng #{completeMaintTarget.maintenanceId} — {completeMaintTarget.plateNumber}</h3>
              <div className="vl-form-grid">
                <div>
                  <label className="form-label">Đơn vị thực hiện</label>
                  <input
                    type="text"
                    className="form-control"
                    value={completeMaintTarget.vendorName}
                    onChange={(e) => setCompleteMaintTarget((p) => ({ ...p, vendorName: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="form-label">Chi phí thực tế (₫)</label>
                  <input
                    type="number"
                    className="form-control"
                    value={completeMaintTarget.cost}
                    onChange={(e) => setCompleteMaintTarget((p) => ({ ...p, cost: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="form-label">Số km lúc bảo dưỡng</label>
                  <input
                    type="number"
                    className="form-control"
                    value={completeMaintTarget.mileageAtMaintenance}
                    onChange={(e) => setCompleteMaintTarget((p) => ({ ...p, mileageAtMaintenance: e.target.value }))}
                  />
                </div>
                <div className="vl-span-full">
                  <label className="form-label">Kết quả / Ghi chú sau bảo dưỡng</label>
                  <textarea
                    rows="2"
                    className="form-control"
                    value={completeMaintTarget.remarks}
                    onChange={(e) => setCompleteMaintTarget((p) => ({ ...p, remarks: e.target.value }))}
                  />
                </div>
              </div>
              <div className="mt-3 d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setCompleteMaintTarget(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-success" disabled={busy}>
                  Xác nhận hoàn tất &amp; Cập nhật chu kỳ tiếp theo
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default VehicleLifecyclePage;
