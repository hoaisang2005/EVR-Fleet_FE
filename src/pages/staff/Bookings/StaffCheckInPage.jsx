import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import { contractService } from '@services/contract.service';
import { staffService } from '@services/staff.service';
import { useAuth } from '@contexts/AuthContext';
import ContractDocument from '@components/common/ContractDocument/ContractDocument';
import SignaturePad from '@components/common/SignaturePad/SignaturePad';
import ImageUploadBox from '@components/common/ImageUploadBox/ImageUploadBox';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';

import './StaffCheckInPage.css';

const StaffCheckInPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [contract, setContract] = useState(null);
  const [depositPayment, setDepositPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState(false);
  const [denying, setDenying] = useState(false);
  const [justSigned, setJustSigned] = useState(false);

  const [renterSignature, setRenterSignature] = useState('');
  const [staffSignature, setStaffSignature] = useState('');
  const [contractImage, setContractImage] = useState('');
  const [renterIdCardImage, setRenterIdCardImage] = useState('');

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [showDenyModal, setShowDenyModal] = useState(false);
  const [denyReason, setDenyReason] = useState('');

  const fetchContract = useCallback(async () => {
    try {
      const response = await contractService.getContractDetails(id);
      const loaded = response?.contract || response;
      setContract(loaded || null);
      const paymentsList = Array.isArray(response?.payments) ? response.payments : [];
      const deposit = paymentsList.find((p) => p.paymentType === 'DEPOSIT') || null;
      setDepositPayment(deposit);
      if (loaded?.contractImage) {
        setContractImage((prev) => prev || loaded.contractImage);
      }
      if (loaded?.user?.personalIdImage) {
        setRenterIdCardImage((prev) => prev || loaded.user.personalIdImage);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải thông tin hợp đồng.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchContract();
  }, [fetchContract]);

  const handleSignAndActivate = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!renterSignature || !staffSignature) {
      setError('Vui lòng cung cấp đầy đủ chữ ký của khách hàng và nhân viên bàn giao.');
      return;
    }

    setSigning(true);
    try {
      await staffService.signContract(
        user.userId,
        id,
        renterSignature,
        staffSignature,
        contractImage || null,
        renterIdCardImage || null
      );
      await fetchContract();
      setJustSigned(true);
      setSuccess(`Hợp đồng #${id} đã được ký xác nhận và kích hoạt bàn giao xe thành công!`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể ký và kích hoạt hợp đồng.');
    } finally {
      setSigning(false);
    }
  };

  const handleDeny = async () => {
    if (!denyReason.trim()) {
      setError('Vui lòng nhập lý do từ chối.');
      return;
    }

    setError(null);
    setSuccess(null);
    setDenying(true);

    try {
      const updated = await contractService.denyContract(id, user.userId, denyReason);
      if (updated) setContract(updated);
      setSuccess('Đã từ chối hợp đồng thành công. Khách hàng sẽ nhận được thông báo qua email.');
      setTimeout(() => {
        navigate('/staff/contracts/check-in');
      }, 1400);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể từ chối hợp đồng.');
    } finally {
      setDenying(false);
      setShowDenyModal(false);
      setDenyReason('');
    }
  };

  const isSignedView =
    justSigned ||
    Boolean(contract && contract.status === 'ACTIVE' && contract.renterSignature && contract.staffSignature);

  return (
    <StaffLayout>
      <div className="staff-checkin">
        <section className="staff-checkin__hero">
          <div>
            <span>{isSignedView ? 'Hợp đồng đã ký hoàn tất' : 'Xem hợp đồng & Ký bàn giao tại quầy'}</span>
            <h1>Hợp đồng #{id}</h1>
            <p>
              {isSignedView
                ? 'Hợp đồng đã được hai bên ký xác nhận đầy đủ và kích hoạt bàn giao xe. Bạn có thể in bản lưu hoặc thoát về danh sách.'
                : 'Kiểm tra văn bản hợp đồng cùng khách hàng, đối chiếu CCCD và ký xác nhận bàn giao xe tại trạm.'}
            </p>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        {loading ? (
          <div className="staff-checkin__loading">
            <LoadingSpinner />
          </div>
        ) : !contract ? (
          <div className="staff-checkin__empty">
            Không tìm thấy thông tin hợp đồng. Hãy quay lại danh sách check-in.
            <div style={{ marginTop: '1rem' }}>
              <button type="button" className="btn btn-primary" onClick={() => navigate('/staff/contracts/check-in')}>
                Thoát về danh sách Check-in
              </button>
            </div>
          </div>
        ) : isSignedView ? (
          /* ===== TRANG HỢP ĐỒNG ĐÃ KÝ HOÀN TẤT ===== */
          <div style={{ display: 'grid', gap: '1.5rem' }}>
            <section>
              <ContractDocument
                contract={contract}
                depositPayment={depositPayment}
                showPrintButton
                title={`Hợp đồng thuê xe #${contract.contractId} (Đã ký xác nhận)`}
              />
            </section>

            <div className="staff-checkin__actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  navigate(
                    `/staff/handover/create?contractId=${contract.contractId}&vehicleId=${contract.vehicle?.vehicleId || ''}&reportType=PRE_RENTAL`
                  )
                }
              >
                + Lập biên bản bàn giao xe (Pre-Rental)
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => navigate('/staff/contracts/check-in')}
              >
                Thoát (Về danh sách Check-in)
              </button>
            </div>
          </div>
        ) : (
          /* ===== BƯỚC 1: LOAD HỢP ĐỒNG TRƯỚC KHI KÝ + FORM KÝ BÀN GIAO ===== */
          <div style={{ display: 'grid', gap: '1.5rem' }}>
            <div className="staff-checkin__details">
              <article>
                <header>
                  <h2>Thông tin khách</h2>
                </header>
                <dl>
                  <div>
                    <dt>Khách hàng</dt>
                    <dd>{contract.user?.name || 'Chưa cập nhật'}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{contract.user?.email || '—'}</dd>
                  </div>
                  <div>
                    <dt>Số điện thoại</dt>
                    <dd>{contract.user?.phone || '—'}</dd>
                  </div>
                </dl>
              </article>

              <article>
                <header>
                  <h2>Thông tin xe</h2>
                </header>
                <dl>
                  <div>
                    <dt>Model</dt>
                    <dd>{contract.vehicle?.model?.modelName || contract.vehicle?.model?.name || 'EV'}</dd>
                  </div>
                  <div>
                    <dt>Biển số</dt>
                    <dd>{contract.vehicle?.plateNumber || '—'}</dd>
                  </div>
                  <div>
                    <dt>Trạm giao</dt>
                    <dd>{contract.station?.name || '—'}</dd>
                  </div>
                </dl>
              </article>

              <article>
                <header>
                  <h2>Thời gian</h2>
                </header>
                <dl>
                  <div>
                    <dt>Nhận xe</dt>
                    <dd>{contract.startTime ? new Date(contract.startTime).toLocaleString('vi-VN') : '—'}</dd>
                  </div>
                  <div>
                    <dt>Trả xe</dt>
                    <dd>{contract.endTime ? new Date(contract.endTime).toLocaleString('vi-VN') : '—'}</dd>
                  </div>
                  <div>
                    <dt>Trạng thái hiện tại</dt>
                    <dd>{contract.status}</dd>
                  </div>
                </dl>
              </article>
            </div>

            {/* VĂN BẢN HỢP ĐỒNG ĐƯỢC LOAD TRƯỚC KHI KÝ */}
            <section>
              <ContractDocument
                contract={contract}
                depositPayment={depositPayment}
                renterSignature={renterSignature || contract.renterSignature}
                staffSignature={staffSignature || contract.staffSignature}
                showPrintButton
                title={`Xem trước Hợp đồng thuê xe #${contract.contractId} trước khi ký`}
              />
            </section>

            {/* FORM KÝ XÁC NHẬN & KÍCH HOẠT BÀN GIAO */}
            {contract.status === 'PENDING' ? (
              <section
                style={{
                  background: 'rgba(15, 23, 42, 0.72)',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  borderRadius: '16px',
                  padding: '1.5rem',
                }}
              >
                <h2 style={{ marginBottom: '1rem' }}>Ký xác nhận tại quầy &amp; Kích hoạt giao xe</h2>
                <form onSubmit={handleSignAndActivate}>
                  <div style={{ display: 'grid', gap: '1rem' }}>
                    <SignaturePad
                      label="Chữ ký khách hàng (ký trực tiếp tại quầy khi nhận xe)"
                      value={renterSignature}
                      onChange={setRenterSignature}
                      required
                      signerName={contract.user?.name || ''}
                      helperText="Khách hàng kiểm tra hợp đồng & xe tại trạm rồi ký xác nhận trực tiếp."
                    />

                    <SignaturePad
                      label="Chữ ký nhân viên bàn giao"
                      value={staffSignature}
                      onChange={setStaffSignature}
                      required
                      signerName={user?.name || ''}
                      helperText="Nhân viên trạm ký xác nhận đối chiếu giấy tờ và bàn giao xe."
                    />

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                        gap: '1rem',
                      }}
                    >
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
                        helperText="Tùy chọn: đính kèm ảnh chụp/scan bản hợp đồng giấy nếu có."
                      />
                    </div>
                  </div>

                  <div className="staff-checkin__actions" style={{ marginTop: '1.5rem' }}>
                    <button type="submit" className="btn btn-primary" disabled={signing || denying}>
                      {signing ? <LoadingSpinner size="sm" /> : 'Ký xác nhận & Kích hoạt giao xe'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => setShowDenyModal(true)}
                      disabled={signing || denying}
                    >
                      Từ chối hợp đồng
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => navigate('/staff/contracts/check-in')}
                      disabled={signing || denying}
                    >
                      Thoát
                    </button>
                  </div>
                </form>
              </section>
            ) : (
              <div className="staff-checkin__actions">
                {contract.status === 'DENIED' && (
                  <button type="button" className="btn btn-danger" disabled>
                    Đã từ chối
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => navigate('/staff/contracts/check-in')}
                >
                  Thoát về danh sách Check-in
                </button>
              </div>
            )}

            {showDenyModal && (
              <div className="staff-checkin__modal-overlay" onClick={() => setShowDenyModal(false)}>
                <div className="staff-checkin__modal" onClick={(e) => e.stopPropagation()}>
                  <h3>Từ chối hợp đồng</h3>
                  <p>Vui lòng nhập lý do từ chối hợp đồng này:</p>
                  <textarea
                    className="staff-checkin__reason-input"
                    value={denyReason}
                    onChange={(e) => setDenyReason(e.target.value)}
                    placeholder="Ví dụ: Không đủ giấy tờ, Xe không sẵn sàng, Khách hàng không đủ điều kiện..."
                    rows={4}
                  />
                  <div className="staff-checkin__modal-actions">
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={handleDeny}
                      disabled={denying || !denyReason.trim()}
                    >
                      {denying ? <LoadingSpinner size="sm" /> : 'Xác nhận từ chối'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => {
                        setShowDenyModal(false);
                        setDenyReason('');
                      }}
                      disabled={denying}
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </StaffLayout>
  );
};

export default StaffCheckInPage;
