import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import { contractService } from '@services/contract.service';
import { staffService } from '@services/staff.service';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import SignaturePad, { SignatureDisplay } from '@components/common/SignaturePad/SignaturePad';
import ContractDocument from '@components/common/ContractDocument/ContractDocument';
import ImageUploadBox from '@components/common/ImageUploadBox/ImageUploadBox';
import { getVehicleImage as getModelImage } from '@utils/vehicleImage';

import './ContractDetailsPage.css';

const formatDate = (dateString) => {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString(undefined, {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
};

const ContractDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [contract, setContract] = useState(null);
  const [handoverReports, setHandoverReports] = useState([]);
  const [payments, setPayments] = useState([]);
  const [depositPayment, setDepositPayment] = useState(null);
  const [renterSignature, setRenterSignature] = useState('');
  const [staffSignature, setStaffSignature] = useState('');
  const [contractImage, setContractImage] = useState('');
  const [renterIdCardImage, setRenterIdCardImage] = useState('');
  const [signing, setSigning] = useState(false);
  const [justSigned, setJustSigned] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const response = await contractService.getStaffContractDetails(id);
      const loadedContract = response?.contract || response;
      setContract(loadedContract || null);
      if (loadedContract?.renterSignature) {
        setRenterSignature(loadedContract.renterSignature);
      }
      if (loadedContract?.staffSignature) {
        setStaffSignature(loadedContract.staffSignature);
      }
      if (loadedContract?.contractImage) {
        setContractImage(loadedContract.contractImage);
      }
      if (loadedContract?.user?.personalIdImage) {
        setRenterIdCardImage(loadedContract.user.personalIdImage);
      }
      setHandoverReports(Array.isArray(response?.handoverReports) ? response.handoverReports : []);
      setPayments(Array.isArray(response?.payments) ? response.payments : []);
      setDepositPayment(response?.depositPayment || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải chi tiết hợp đồng.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSignContract = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const resolvedRenterSig = renterSignature || contract?.renterSignature || '';
    if (!resolvedRenterSig || !staffSignature) {
      setError('Vui lòng cung cấp đầy đủ chữ ký của khách hàng và nhân viên bàn giao.');
      return;
    }
    setSigning(true);
    try {
      await staffService.signContract(
        user.userId,
        id,
        resolvedRenterSig,
        staffSignature,
        contractImage || null,
        renterIdCardImage || null
      );
      setSuccess(`Hợp đồng #${id} đã được ký xác nhận và kích hoạt giao xe thành công!`);
      await fetchData();
      setJustSigned(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể ký hợp đồng. Vui lòng thử lại.');
    } finally {
      setSigning(false);
    }
  };

  const goToCreateHandover = (reportType) => {
    if (!contract?.contractId) return;
    const vehicleId = contract?.vehicle?.vehicleId || '';
    navigate(`/staff/handover/create?contractId=${contract.contractId}&vehicleId=${vehicleId}&reportType=${reportType}`);
  };

  if (loading) {
    return (
      <StaffLayout>
        <div className="contract-details">
          <div className="contract-details__loading"><LoadingSpinner /></div>
        </div>
      </StaffLayout>
    );
  }

  if (!contract) {
    return (
      <StaffLayout>
        <div className="contract-details">
          <div className="contract-details__empty">
            <h2>Không tìm thấy hợp đồng</h2>
            <p>Hợp đồng bạn đang tìm kiếm không tồn tại.</p>
            <button onClick={() => navigate('/staff/contracts')} className="btn btn-primary">Quay lại danh sách</button>
          </div>
        </div>
      </StaffLayout>
    );
  }

  const isSigned = Boolean(contract.renterSignature && contract.staffSignature);
  const vehicleImage = getModelImage(contract.vehicle);

  return (
    <StaffLayout>
      <div className="contract-details">
        <div className="contract-details__header">
          <div>
            <span className="contract-details__eyebrow">Hợp đồng thuê xe trực tiếp</span>
            <h1>Hợp đồng #{contract.contractId}</h1>
            <p>Quản lý ký kết, biên bản bàn giao và lịch sử thanh toán hợp đồng.</p>
          </div>
        </div>

        <div className="contract-details__content">
          <div className="contract-details__main">
            <ErrorMessage message={error} onDismiss={() => setError(null)} />
            <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

            <section className="contract-details__contract">
              <h2>Thông tin hợp đồng</h2>
              <div className="contract-details__contract-card">
                <div className="contract-details__info-grid">
                  <div className="contract-details__info-item">
                    <span className="contract-details__info-label">Mã hợp đồng</span>
                    <strong className="contract-details__info-value">#{contract.contractId}</strong>
                  </div>
                  <div className="contract-details__info-item">
                    <span className="contract-details__info-label">Trạng thái</span>
                    <strong className="contract-details__badge">{contract.status || '—'}</strong>
                  </div>
                  <div className="contract-details__info-item">
                    <span className="contract-details__info-label">Thời gian nhận</span>
                    <strong className="contract-details__info-value">{formatDate(contract.startTime)}</strong>
                  </div>
                  <div className="contract-details__info-item">
                    <span className="contract-details__info-label">Thời gian trả</span>
                    <strong className="contract-details__info-value">{formatDate(contract.endTime)}</strong>
                  </div>
                  <div className="contract-details__info-item">
                    <span className="contract-details__info-label">Tổng chi phí</span>
                    <strong className="contract-details__info-value">
                      {contract.totalPrice ? `${contract.totalPrice.toLocaleString('vi-VN')} ₫` : '—'}
                    </strong>
                  </div>
                  <div className="contract-details__info-item">
                    <span className="contract-details__info-label">Ngày ký</span>
                    <strong className="contract-details__info-value">{formatDate(contract.signedAt)}</strong>
                  </div>
                  <div className="contract-details__info-item">
                    <span className="contract-details__info-label">Chữ ký khách hàng</span>
                    <div className="mt-1">
                      <SignatureDisplay value={contract.renterSignature} alt="Chữ ký khách hàng" emptyText="Chưa ký" />
                    </div>
                  </div>
                  <div className="contract-details__info-item">
                    <span className="contract-details__info-label">Chữ ký nhân viên</span>
                    <div className="mt-1">
                      <SignatureDisplay value={contract.staffSignature} alt="Chữ ký nhân viên" emptyText="Chưa ký" />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* VĂN BẢN HỢP ĐỒNG LUÔN HIỂN THỊ TRƯỚC KHI KÝ (VÀ HIỂN THỊ BẢN ĐÃ KÝ SAU KHI KÝ XONG) */}
            <section className="contract-details__contract">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                <h2 style={{ margin: 0 }}>
                  {isSigned
                    ? 'Văn bản hợp đồng đã ký xác nhận'
                    : 'Xem trước văn bản hợp đồng trước khi ký'}
                </h2>
                {justSigned && (
                  <button
                    type="button"
                    className="btn btn-outline-light"
                    onClick={() => navigate('/staff/contracts')}
                  >
                    Thoát về danh sách hợp đồng
                  </button>
                )}
              </div>
              <ContractDocument
                contract={contract}
                depositPayment={depositPayment}
                renterSignature={renterSignature || contract.renterSignature}
                staffSignature={staffSignature || contract.staffSignature}
                showPrintButton
                title={`Hợp đồng thuê xe #${contract.contractId}${isSigned ? ' (Đã ký xác nhận)' : ''}`}
              />
              {justSigned && (
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '14px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => goToCreateHandover('PRE_RENTAL')}
                  >
                    + Lập biên bản giao xe (Pre-Rental)
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-light"
                    onClick={() => navigate('/staff/contracts')}
                  >
                    Thoát (Quay lại danh sách)
                  </button>
                </div>
              )}
            </section>

            {!isSigned && contract.status === 'PENDING' && (
              <section className="contract-details__contract">
                <h2>Ký hợp đồng tại trạm &amp; Lưu ảnh hồ sơ giao xe</h2>
                <div className="contract-details__contract-card">
                  <form onSubmit={handleSignContract}>
                    <div style={{ display: 'grid', gap: '1rem' }}>
                      <SignaturePad
                        label="Chữ ký khách hàng (ký trực tiếp tại quầy khi nhận xe)"
                        value={renterSignature}
                        onChange={setRenterSignature}
                        required
                        signerName={contract.user?.name || ''}
                        helperText="Khách hàng kiểm tra xe tại trạm và ký xác nhận trực tiếp tại quầy."
                      />

                      <SignaturePad
                        label="Chữ ký nhân viên bàn giao"
                        value={staffSignature}
                        onChange={setStaffSignature}
                        required
                        signerName={user?.name || ''}
                        helperText="Nhân viên trạm ký tay hoặc tải ảnh chữ ký điện tử để xác nhận bàn giao xe."
                      />

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
                        <ImageUploadBox
                          label="Ảnh căn cước công dân (CCCD) khách hàng (tùy chọn)"
                          value={renterIdCardImage}
                          onChange={setRenterIdCardImage}
                          helperText="Tải ảnh chụp CCCD đối chiếu lúc nhận xe để lưu cùng hợp đồng."
                        />
                        <ImageUploadBox
                          label="Ảnh chụp bản hợp đồng giấy (nếu ký bản cứng)"
                          value={contractImage}
                          onChange={setContractImage}
                          helperText="Tùy chọn: tải ảnh chụp/scan bản hợp đồng giấy đã ký để lưu hồ sơ."
                        />
                      </div>
                    </div>
                    <div className="mt-3">
                      <button type="submit" className="btn btn-primary" disabled={signing}>
                        {signing ? <LoadingSpinner size="sm" /> : 'Xác nhận ký, lưu ảnh & Kích hoạt giao xe'}
                      </button>
                    </div>
                  </form>
                </div>
              </section>
            )}

            <section className="contract-details__contract">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                <h2 style={{ margin: 0 }}>Biên bản bàn giao xe</h2>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => goToCreateHandover('PRE_RENTAL')}>
                    + Biên bản giao xe (Pre-Rental)
                  </button>
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => goToCreateHandover('POST_RENTAL')}>
                    + Biên bản nhận lại xe (Post-Rental)
                  </button>
                </div>
              </div>
              <div className="contract-details__contract-card">
                {handoverReports.length === 0 ? (
                  <p style={{ margin: 0 }}>Chưa có biên bản bàn giao nào.</p>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm mb-0">
                      <thead>
                        <tr><th>Loại</th><th>Thời gian</th><th>Pin</th><th>Ghi chú</th></tr>
                      </thead>
                      <tbody>
                        {handoverReports.map((r) => (
                          <tr key={r.reportId}>
                            <td><strong>{r.reportType}</strong></td>
                            <td>{formatDate(r.reportTime)}</td>
                            <td>{r.battery != null ? `${r.battery}%` : '—'}</td>
                            <td>{r.damageDescription || 'Không ghi nhận hư hỏng'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>

            {payments.length > 0 && (
              <section className="contract-details__contract">
                <h2>Lịch sử thanh toán</h2>
                <div className="contract-details__contract-card">
                  <table className="table table-sm mb-0">
                    <thead>
                      <tr><th>Mã GD</th><th>Phương thức</th><th>Số tiền</th><th>Trạng thái</th><th>Thời gian</th></tr>
                    </thead>
                    <tbody>
                      {payments.map((p) => (
                        <tr key={p.paymentId}>
                          <td>{p.transactionRef || `#${p.paymentId}`}</td>
                          <td>{p.method}</td>
                          <td>{p.amount ? `${p.amount.toLocaleString('vi-VN')} ₫` : '—'}</td>
                          <td>{p.status}</td>
                          <td>{formatDate(p.paymentDate)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section className="contract-details__vehicle">
              <h2>Thông tin xe</h2>
              <div className="contract-details__vehicle-card">
                <div className="contract-details__vehicle-image">
                  <img src={vehicleImage} alt={contract.vehicle?.model?.modelName || 'EVR Vehicle'} />
                </div>
                <div className="contract-details__vehicle-info">
                  <h3>{contract.vehicle?.model?.modelName || 'EV'}</h3>
                  <p className="contract-details__vehicle-plate">Biển số: {contract.vehicle?.plateNumber || '—'}</p>
                  <p>Mức pin: <strong>{contract.vehicle?.batteryLevel ?? 0}%</strong> · Trạm: <strong>{contract.station?.name || '—'}</strong></p>
                </div>
              </div>
            </section>

            <section className="contract-details__customer">
              <h2>Thông tin khách hàng</h2>
              <div className="contract-details__customer-card">
                <div className="contract-details__info-grid">
                  <div className="contract-details__info-item">
                    <span className="contract-details__info-label">Tên khách hàng</span>
                    <strong className="contract-details__info-value">{contract.user?.name || '—'}</strong>
                  </div>
                  <div className="contract-details__info-item">
                    <span className="contract-details__info-label">Email</span>
                    <strong className="contract-details__info-value">{contract.user?.email || '—'}</strong>
                  </div>
                  <div className="contract-details__info-item">
                    <span className="contract-details__info-label">Số điện thoại</span>
                    <strong className="contract-details__info-value">{contract.user?.phone || '—'}</strong>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>

        <div className="contract-details__actions">
          <button onClick={() => navigate('/staff/contracts')} className="btn btn-outline-secondary">Quay lại danh sách</button>
        </div>
      </div>
    </StaffLayout>
  );
};

export default ContractDetailsPage;
