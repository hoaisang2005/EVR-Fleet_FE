import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import { contractService } from '@services/contract.service';
import { vehicleService } from '@services/vehicle.service';
import { vehicleLifecycleService } from '@services/vehicleLifecycle.service';
import { useAuth } from '@contexts/AuthContext';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';

import './ReturnInspectionPage.css';

const isVideoUrl = (url = '') => /\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(String(url));

const ReturnInspectionPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [booking, setBooking] = useState(null);
  const [existingDamages, setExistingDamages] = useState([]);
  const [formData, setFormData] = useState({
    battery: '',
    mileage: '',
    exteriorNotes: '',
    interiorNotes: '',
    criticalPartsNotes: '',
    damageDescription: '',
    evidenceStatus: 'CONFIRMED',
  });
  const [mediaFiles, setMediaFiles] = useState([]);
  const [newDamages, setNewDamages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const fetchBooking = async () => {
      try {
        const data = await contractService.getContract(id);
        setBooking(data);
        setFormData((prev) => ({
          ...prev,
          battery: data?.vehicle?.batteryLevel != null ? String(data.vehicle.batteryLevel) : '',
          mileage: data?.vehicle?.mileage != null ? String(data.vehicle.mileage) : '',
        }));
        if (data?.vehicle?.vehicleId) {
          const cond = await vehicleService.getVehicleCondition(data.vehicle.vehicleId).catch(() => null);
          setExistingDamages(Array.isArray(cond?.activeDamages) ? cond.activeDamages : []);
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải thông tin hợp đồng.');
      } finally {
        setLoading(false);
      }
    };

    fetchBooking();
  }, [id]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError(null);
    setSuccess(null);
  };

  const addNewDamageDraft = () => {
    setNewDamages((prev) => [
      ...prev,
      {
        location: '',
        description: '',
        severity: 'LOW',
        affectsSafety: false,
        pendingVerification: formData.evidenceStatus === 'PENDING_VERIFICATION',
        notes: '',
      },
    ]);
  };

  const updateDamageDraft = (idx, field, value) => {
    setNewDamages((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)));
  };

  const removeDamageDraft = (idx) => {
    setNewDamages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    try {
      let photos = [];
      let videos = [];
      if (mediaFiles.length > 0) {
        const uploaded = await vehicleLifecycleService.uploadMedia(mediaFiles);
        const urls = Array.isArray(uploaded?.urls) ? uploaded.urls : [];
        photos = urls.filter((u) => !isVideoUrl(u));
        videos = urls.filter((u) => isVideoUrl(u));
      }

      const validNewDamages = newDamages
        .filter((d) => d.location.trim() && d.description.trim())
        .map((d) => ({
          ...d,
          beforePhotos: photos,
          beforeVideos: videos,
        }));

      await vehicleLifecycleService.recordReturnInspection(
        id,
        {
          battery: formData.battery,
          mileage: formData.mileage,
          exteriorNotes: formData.exteriorNotes,
          interiorNotes: formData.interiorNotes,
          criticalPartsNotes: formData.criticalPartsNotes,
          damageDescription: formData.damageDescription,
          evidenceStatus: formData.evidenceStatus,
          photos,
          videos,
          newDamages: validNewDamages,
        },
        user?.userId
      );

      setSuccess(
        'Đã lưu phiếu kiểm tra trả xe (Post-Rental) và chuyển xe sang bước Vệ sinh bắt buộc! Đang chuyển sang trang Vệ sinh & Vòng đời xe...'
      );
      setTimeout(() => {
        navigate('/staff/vehicle-lifecycle?tab=vehicles');
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu biên bản kiểm tra trả xe.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <StaffLayout>
      <div className="staff-inspection">
        <section className="staff-inspection__hero">
          <div>
            <span>Bước bắt buộc sau trả xe • Kiểm tra &amp; Đối chiếu lỗi</span>
            <h1>Biên bản nhận lại xe — Hợp đồng #{id}</h1>
            <p>
              Đối chiếu lỗi cũ đã có trước khi giao xe, ghi nhận số km/pin, chụp ảnh/video bằng chứng và chỉ tạo hồ sơ lỗi
              mới khi phát hiện hư hỏng mới (chưa đủ bằng chứng chọn Chờ xác minh).
            </p>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        {loading ? (
          <div className="staff-inspection__loading">
            <LoadingSpinner />
          </div>
        ) : !booking ? (
          <div className="staff-inspection__empty">Không tìm thấy thông tin hợp đồng.</div>
        ) : (
          <>
            <section className="staff-inspection__details">
              <article>
                <header>
                  <h2>Thông tin xe</h2>
                </header>
                <dl>
                  <div>
                    <dt>Model</dt>
                    <dd>{booking.vehicle?.model?.modelName || booking.vehicle?.model?.name || 'EV'}</dd>
                  </div>
                  <div>
                    <dt>Biển số</dt>
                    <dd>{booking.vehicle?.plateNumber || '—'}</dd>
                  </div>
                  <div>
                    <dt>Trạm trả</dt>
                    <dd>{booking.station?.name || '—'}</dd>
                  </div>
                </dl>
              </article>
              <article>
                <header>
                  <h2>Khách hàng</h2>
                </header>
                <dl>
                  <div>
                    <dt>Tên khách</dt>
                    <dd>{booking.user?.name || 'Chưa cập nhật'}</dd>
                  </div>
                  <div>
                    <dt>Thời gian trả dự kiến</dt>
                    <dd>{booking.endTime ? new Date(booking.endTime).toLocaleString('vi-VN') : '—'}</dd>
                  </div>
                  <div>
                    <dt>Tổng phí</dt>
                    <dd>{booking.totalPrice ? `${booking.totalPrice.toLocaleString('vi-VN')} ₫` : '—'}</dd>
                  </div>
                </dl>
              </article>
            </section>

            <div className="alert alert-warning mb-3">
              <strong>Đối chiếu lỗi cũ đang tồn tại trước khi giao xe ({existingDamages.length}):</strong>
              {existingDamages.length === 0 ? (
                <span className="ms-1">Xe không có lỗi tồn đọng trước khi giao.</span>
              ) : (
                <ul className="mb-0 mt-1 small">
                  {existingDamages.map((d) => (
                    <li key={d.damageId}>
                      <code>{d.damageCode}</code> · <strong>{d.location}</strong>: {d.description} (KHÔNG tạo bản ghi trùng
                      cho lỗi cũ này)
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <section className="staff-inspection__form">
              <form onSubmit={handleSubmit}>
                <div className="staff-inspection__grid">
                  <div className="staff-inspection__field">
                    <label htmlFor="battery">Mức pin khi trả (%) *</label>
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
                  <div className="staff-inspection__field">
                    <label htmlFor="mileage">Số kilomet (ODO) khi trả *</label>
                    <input
                      id="mileage"
                      name="mileage"
                      type="number"
                      min="0"
                      step="1"
                      value={formData.mileage}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div className="staff-inspection__field">
                    <label htmlFor="evidenceStatus">Trạng thái xác minh bằng chứng</label>
                    <select
                      id="evidenceStatus"
                      name="evidenceStatus"
                      value={formData.evidenceStatus}
                      onChange={handleChange}
                    >
                      <option value="CONFIRMED">Đủ bằng chứng xác nhận</option>
                      <option value="PENDING_VERIFICATION">Chưa đủ bằng chứng — Chờ xác minh (không quy trách nhiệm ngay)</option>
                    </select>
                  </div>
                  <div className="staff-inspection__field staff-inspection__field--full">
                    <label htmlFor="exteriorNotes">Kiểm tra ngoại thất</label>
                    <input
                      id="exteriorNotes"
                      name="exteriorNotes"
                      type="text"
                      value={formData.exteriorNotes}
                      onChange={handleChange}
                      placeholder="Thân vỏ, cản trước/sau, đèn, gương, kính..."
                    />
                  </div>
                  <div className="staff-inspection__field staff-inspection__field--full">
                    <label htmlFor="interiorNotes">Kiểm tra nội thất &amp; phụ kiện</label>
                    <input
                      id="interiorNotes"
                      name="interiorNotes"
                      type="text"
                      value={formData.interiorNotes}
                      onChange={handleChange}
                      placeholder="Ghế, taplo, cốp, thẻ xe, cáp sạc, mùi..."
                    />
                  </div>
                  <div className="staff-inspection__field staff-inspection__field--full">
                    <label htmlFor="damageDescription">Ghi chú tổng quan khi nhận lại xe</label>
                    <textarea
                      id="damageDescription"
                      name="damageDescription"
                      rows="3"
                      value={formData.damageDescription}
                      onChange={handleChange}
                      placeholder="Vd: Xe nguyên vẹn, không phát sinh lỗi mới..."
                    />
                  </div>
                  <div className="staff-inspection__field staff-inspection__field--full">
                    <label htmlFor="photos">Ảnh &amp; Video kiểm tra thực tế (JPG, PNG, WEBP, MP4, WEBM)</label>
                    <input
                      id="photos"
                      name="photos"
                      type="file"
                      accept="image/*,video/*"
                      multiple
                      onChange={(e) => setMediaFiles(Array.from(e.target.files || []).slice(0, 8))}
                    />
                    <small>Chụp rõ 4 góc xe, nội thất và ảnh/video vị trí lỗi mới nếu phát hiện (tối đa 8 tệp).</small>
                  </div>
                </div>

                <div className="mt-4 p-3 border rounded bg-light">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                    <strong>Phát hiện lỗi mới trong lượt trả xe này? ({newDamages.length})</strong>
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={addNewDamageDraft}>
                      + Thêm hồ sơ lỗi mới
                    </button>
                  </div>
                  {newDamages.length === 0 ? (
                    <p className="small text-muted mb-0">
                      Không có lỗi mới → bấm Lưu phiếu trả xe để chuyển sang bước Vệ sinh bắt buộc.
                    </p>
                  ) : (
                    newDamages.map((dmg, idx) => (
                      <div key={idx} className="border rounded bg-white p-3 mb-2">
                        <div className="row g-2">
                          <div className="col-md-4">
                            <label className="form-label small">Vị trí hư hỏng *</label>
                            <input
                              className="form-control form-control-sm"
                              required
                              placeholder="Vd: Cửa sau trái"
                              value={dmg.location}
                              onChange={(e) => updateDamageDraft(idx, 'location', e.target.value)}
                            />
                          </div>
                          <div className="col-md-4">
                            <label className="form-label small">Mức độ</label>
                            <select
                              className="form-select form-select-sm"
                              value={dmg.severity}
                              onChange={(e) => updateDamageDraft(idx, 'severity', e.target.value)}
                            >
                              <option value="LOW">Nhẹ</option>
                              <option value="MEDIUM">Trung bình</option>
                              <option value="HIGH">Nặng</option>
                              <option value="CRITICAL">Nghiêm trọng</option>
                            </select>
                          </div>
                          <div className="col-md-4 d-flex align-items-end justify-content-end">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => removeDamageDraft(idx)}
                            >
                              Xóa dòng
                            </button>
                          </div>
                          <div className="col-12">
                            <label className="form-label small">Mô tả chi tiết lỗi mới *</label>
                            <input
                              className="form-control form-control-sm"
                              required
                              value={dmg.description}
                              onChange={(e) => updateDamageDraft(idx, 'description', e.target.value)}
                            />
                          </div>
                          <div className="col-md-6">
                            <label className="form-check small">
                              <input
                                type="checkbox"
                                className="form-check-input"
                                checked={dmg.affectsSafety}
                                onChange={(e) => updateDamageDraft(idx, 'affectsSafety', e.target.checked)}
                              />
                              <span className="form-check-label text-danger fw-semibold">
                                Ảnh hưởng an toàn (tự động ngừng cho thuê xe)
                              </span>
                            </label>
                          </div>
                          <div className="col-md-6">
                            <label className="form-check small">
                              <input
                                type="checkbox"
                                className="form-check-input"
                                checked={dmg.pendingVerification}
                                onChange={(e) => updateDamageDraft(idx, 'pendingVerification', e.target.checked)}
                              />
                              <span className="form-check-label">Chờ xác minh bằng chứng (chưa quy trách nhiệm khách)</span>
                            </label>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="staff-inspection__actions mt-3">
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? <LoadingSpinner size="sm" /> : 'Lưu phiếu kiểm tra & Chuyển sang Vệ sinh xe'}
                  </button>
                  <Link to="/staff/vehicle-lifecycle?tab=vehicles" className="btn btn-outline-info">
                    Mở quản lý Vệ sinh &amp; Vòng đời xe
                  </Link>
                  <button type="button" className="btn btn-outline-secondary" onClick={() => navigate(-1)}>
                    Hủy
                  </button>
                </div>
              </form>
            </section>
          </>
        )}
      </div>
    </StaffLayout>
  );
};

export default ReturnInspectionPage;
