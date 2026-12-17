import { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import MainLayout from '@components/layout/MainLayout/MainLayout';
import { vehicleService } from '@services/vehicle.service';
import { useAuth } from '@contexts/AuthContext';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import { getVehicleImage as getModelImage } from '@utils/vehicleImage';
import { resolveMediaUrl } from '@utils/mediaUrl';
import { formatIsoToDisplay } from '@utils/dateTime';

import './VehicleDetailsPage.css';

const STATUS_METADATA = {
  AVAILABLE: { label: 'Sẵn sàng cho thuê', badge: 'status--available' },
  RENTED: { label: 'Đang được thuê', badge: 'status--rented' },
  PENDING_INSPECTION: { label: 'Chờ kiểm tra', badge: 'status--maintenance' },
  CLEANING: { label: 'Đang vệ sinh', badge: 'status--maintenance' },
  TEMPORARILY_UNAVAILABLE: { label: 'Tạm ngừng hoạt động', badge: 'status--maintenance' },
  MAINTENANCE: { label: 'Đang bảo dưỡng', badge: 'status--maintenance' },
  REPAIRING: { label: 'Đang sửa chữa', badge: 'status--maintenance' },
  OUT_OF_SERVICE: { label: 'Ngừng hoạt động', badge: 'status--maintenance' },
};

const SEVERITY_VI = { LOW: 'Nhẹ', MEDIUM: 'Trung bình', HIGH: 'Nặng', CRITICAL: 'Nghiêm trọng' };
const isVideoUrl = (url = '') => /\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(String(url));

const VehicleDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [vehicle, setVehicle] = useState(null);
  const [condition, setCondition] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchVehicle = async () => {
      try {
        const [data, cond] = await Promise.all([
          vehicleService.getVehicle(id),
          vehicleService.getVehicleCondition(id).catch(() => null),
        ]);
        setVehicle(data);
        setCondition(cond);
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải chi tiết xe.');
      } finally {
        setLoading(false);
      }
    };

    fetchVehicle();
  }, [id]);

  const handleBook = () => {
    if (!user) {
      navigate('/login');
    } else {
      navigate(`/contracts/create?vehicleId=${id}`);
    }
  };

  const statusMeta = useMemo(() => {
    if (!vehicle?.status) {
      return { label: 'Đang cập nhật', badge: 'status--unknown' };
    }
    return STATUS_METADATA[vehicle.status] ?? {
      label: vehicle.status,
      badge: 'status--unknown',
    };
  }, [vehicle]);

  if (loading) {
    return (
      <MainLayout>
        <div className="vehicle-details-loading">
          <LoadingSpinner />
        </div>
      </MainLayout>
    );
  }

  if (error) {
    return (
      <MainLayout>
        <div className="container vehicle-details-error">
          <ErrorMessage message={error} />
        </div>
      </MainLayout>
    );
  }

  if (!vehicle) {
    return (
      <MainLayout>
        <div className="container vehicle-details-error">
          <div className="alert alert-warning">Không tìm thấy thông tin xe.</div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="vehicle-details-page">
        <section className="vehicle-details-hero">
          <div className="container vehicle-details-hero__wrapper">
            <div>
              <span className="vehicle-details-hero__eyebrow">EVR Vehicle Insight</span>
              <h1>{vehicle.model?.modelName || 'Chi tiết xe'}</h1>
              <p>
                Theo dõi thông tin vận hành, trạng thái và lịch sử bảo trì trước khi bắt đầu hành trình của bạn.
              </p>

              <div className="vehicle-status-badge">
                <span className={`status-badge ${statusMeta.badge}`}>{statusMeta.label}</span>
              </div>
            </div>
            <div className="vehicle-details-hero__image">
              <img src={getModelImage(vehicle)} alt={vehicle.model?.modelName || 'EVR Vehicle'} />
            </div>
          </div>
        </section>

        <section className="vehicle-details-content">
          <div className="container vehicle-details-layout">
            <div className="vehicle-details-card">
              <h2>Thông số kỹ thuật</h2>
              <dl className="vehicle-details-grid">
                <div>
                  <dt>Biển số</dt>
                  <dd>{vehicle.plateNumber || '—'}</dd>
                </div>
                <div>
                  <dt>Model</dt>
                  <dd>{vehicle.model?.modelName || '—'}</dd>
                </div>
                <div>
                  <dt>Hãng xe</dt>
                  <dd>{vehicle.model?.brand || '—'}</dd>
                </div>
                <div>
                  <dt>Mức pin</dt>
                  <dd>{vehicle.batteryLevel ?? 0}%</dd>
                </div>
                <div>
                  <dt>Số km</dt>
                  <dd>{vehicle.mileage ?? 0} km</dd>
                </div>
                <div>
                  <dt>Trạm hiện tại</dt>
                  <dd>{vehicle.station?.name || `Mã trạm ${vehicle.station?.stationId ?? '—'}`}</dd>
                </div>
                {vehicle.lastMaintenanceDate && (
                  <div>
                    <dt>Bảo trì gần nhất</dt>
                    <dd>{new Date(vehicle.lastMaintenanceDate).toLocaleDateString()}</dd>
                  </div>
                )}
              </dl>

              {vehicle.model?.features && (
                <div className="vehicle-details-features">
                  <h3>Trang bị nổi bật</h3>
                  <p>{vehicle.model.features}</p>
                </div>
              )}

              {condition && (
                <div className="mt-4 pt-3 border-top">
                  <h3>Tình trạng thực tế &amp; Các lỗi hiện hữu</h3>
                  <p className="small text-muted mb-2">
                    <strong>Đánh giá tổng quan:</strong> {condition.conditionLabel}
                    {condition.overallConditionNotes ? ` — ${condition.overallConditionNotes}` : ''}
                  </p>
                  {condition.latestCleaning && (
                    <p className="small text-success mb-2">
                      🧹 Đã vệ sinh gần nhất:{' '}
                      <strong>{formatIsoToDisplay(condition.latestCleaning.cleanedAt, true)}</strong>
                    </p>
                  )}

                  {Array.isArray(condition.activeDamages) && condition.activeDamages.length > 0 ? (
                    <div className="alert alert-warning mb-2">
                      <strong>
                        Các lỗi hiện hữu đã được ghi nhận trước khi thuê ({condition.activeDamages.length}):
                      </strong>
                      <p className="small mb-2">
                        Những vết/lỗi dưới đây đã được lưu hồ sơ để đối chiếu khi bàn giao — khách hàng không chịu trách
                        nhiệm cho các lỗi cũ này.
                      </p>
                      <div className="d-grid gap-2">
                        {condition.activeDamages.map((d) => (
                          <div key={d.damageId} className="bg-white border rounded p-2 small">
                            <div>
                              <code>{d.damageCode}</code> · <strong>{d.location}</strong> (
                              {SEVERITY_VI[d.severity] || d.severity}
                              {d.affectsSafety ? ' — Ảnh hưởng an toàn' : ' — Không ảnh hưởng vận hành'})
                            </div>
                            <div className="mt-1">{d.description}</div>
                            {[...(d.beforePhotos || []), ...(d.beforeVideos || [])].length > 0 && (
                              <div className="d-flex flex-wrap gap-2 mt-2">
                                {[...(d.beforePhotos || []), ...(d.beforeVideos || [])].map((url) => {
                                  const src = resolveMediaUrl(url);
                                  if (!src) return null;
                                  return isVideoUrl(src) ? (
                                    <video key={url} src={src} controls style={{ width: 120, height: 84, borderRadius: 8 }} />
                                  ) : (
                                    <a key={url} href={src} target="_blank" rel="noreferrer">
                                      <img
                                        src={src}
                                        alt={d.location}
                                        style={{ width: 110, height: 80, objectFit: 'cover', borderRadius: 8 }}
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
                  ) : (
                    <div className="alert alert-success small mb-2">
                      ✓ Xe hiện không có lỗi hư hỏng nào đang tồn đọng.
                    </div>
                  )}
                </div>
              )}

              <div className="vehicle-details-actions">
                <Link to="/vehicles/search" className="btn btn-outline-primary">
                  Quay lại tìm kiếm
                </Link>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleBook}
                  disabled={condition ? !condition.canRent : vehicle.status !== 'AVAILABLE'}
                >
                  {(condition ? condition.canRent : vehicle.status === 'AVAILABLE') ? 'Đặt xe ngay' : 'Xe hiện không thể đặt'}
                </button>
              </div>
            </div>

            <aside className="vehicle-details-summary">
              <div className="vehicle-summary-card">
                <h3>Tổng quan nhanh</h3>
                <ul>
                  <li>
                    <span>Mức pin hiện tại</span>
                    <strong>{vehicle.batteryLevel ?? 0}%</strong>
                  </li>
                  <li>
                    <span>Trạng thái</span>
                    <strong>{statusMeta.label}</strong>
                  </li>
                  <li>
                    <span>Model</span>
                    <strong>{vehicle.model?.modelName || '—'}</strong>
                  </li>
                  <li>
                    <span>Trạm</span>
                    <strong>{vehicle.station?.name || vehicle.station?.stationId || '—'}</strong>
                  </li>
                </ul>
              </div>

              {user ? (
                <div className="vehicle-summary-cta">
                  <h4>Sẵn sàng đặt xe?</h4>
                  <p>Chúng tôi sẽ giữ xe trong 15 phút sau khi bạn xác nhận đặt.</p>
                  <button
                    type="button"
                    className="btn btn-primary w-100"
                    onClick={handleBook}
                    disabled={vehicle.status !== 'AVAILABLE'}
                  >
                    {vehicle.status === 'AVAILABLE' ? 'Tiếp tục đặt xe' : 'Xe chưa sẵn sàng'}
                  </button>
                </div>
              ) : (
                <div className="vehicle-summary-auth">
                  <h4>Đăng nhập để đặt xe</h4>
                  <p>Hãy đăng nhập để lưu thông tin và kiểm tra lịch sử thuê xe của bạn.</p>
                  <Link to="/login" className="btn btn-primary w-100">
                    Đăng nhập
                  </Link>
                  <Link to="/register" className="btn btn-outline-secondary w-100 mt-2">
                    Đăng ký thành viên
                  </Link>
                </div>
              )}
            </aside>
          </div>
        </section>
      </div>
    </MainLayout>
  );
};

export default VehicleDetailsPage;

