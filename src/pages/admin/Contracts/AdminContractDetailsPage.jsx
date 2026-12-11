import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AdminLayout from '@components/layout/AdminLayout/AdminLayout';
import { contractService } from '@services/contract.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import ContractDocument from '@components/common/ContractDocument/ContractDocument';
import { formatIsoToDisplay } from '@utils/dateTime';

import './AdminContractsPage.css';

const formatDateTime = (raw) => {
  if (!raw) return '—';
  const viaIso = typeof raw === 'string' ? formatIsoToDisplay(raw, true) : '';
  if (viaIso) return viaIso;
  const d = new Date(raw);
  if (Number.isNaN(d.valueOf())) return String(raw);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const AdminContractDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [contract, setContract] = useState(null);
  const [depositPayment, setDepositPayment] = useState(null);
  const [handoverReports, setHandoverReports] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await contractService.getAdminContractDetails(id);
        setContract(res?.contract || res || null);
        setDepositPayment(res?.depositPayment || null);
        setHandoverReports(Array.isArray(res?.handoverReports) ? res.handoverReports : []);
        setPayments(Array.isArray(res?.payments) ? res.payments : []);
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải chi tiết hợp đồng.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  return (
    <AdminLayout>
      <div className="admin-contracts">
        <div className="admin-contracts__detail-top">
          <div>
            <span className="admin-contracts__eyebrow">Chi tiết hợp đồng thuê xe</span>
            <h1>Hợp đồng #{contract?.contractId || id}</h1>
          </div>
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => navigate('/admin/contracts')}
          >
            ← Quay lại danh sách
          </button>
        </div>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <div className="admin-contracts__loading">
            <LoadingSpinner />
          </div>
        ) : !contract ? (
          <div className="admin-contracts__empty">
            <h3>Không tìm thấy hợp đồng</h3>
          </div>
        ) : (
          <div className="admin-contracts__detail-stack">
            <ContractDocument
              contract={contract}
              depositPayment={depositPayment}
              showPrintButton
              title={`Hợp đồng thuê xe điện tử #${contract.contractId}`}
            />

            <div className="admin-contracts__detail-grid">
              <section className="admin-contracts__card">
                <h3>Biên bản bàn giao xe ({handoverReports.length})</h3>
                {handoverReports.length === 0 ? (
                  <p className="text-muted mb-0">Chưa có biên bản bàn giao nào.</p>
                ) : (
                  <div className="admin-contracts__sub-list">
                    {handoverReports.map((r) => (
                      <div key={r.reportId} className="admin-contracts__sub-item">
                        <div className="admin-contracts__sub-row">
                          <strong>{r.reportType === 'POST_RENTAL' ? 'Biên bản nhận lại xe (Post-Rental)' : 'Biên bản giao xe (Pre-Rental)'}</strong>
                          <span>Pin: {r.battery ?? '—'}%</span>
                        </div>
                        <small>Thời gian: {formatDateTime(r.reportTime)}</small>
                        {r.damageDescription && <p className="mb-0 mt-1">{r.damageDescription}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="admin-contracts__card">
                <h3>Lịch sử thanh toán ({payments.length})</h3>
                {payments.length === 0 ? (
                  <p className="text-muted mb-0">Chưa có giao dịch thanh toán nào.</p>
                ) : (
                  <div className="admin-contracts__sub-list">
                    {payments.map((p) => (
                      <div key={p.paymentId} className="admin-contracts__sub-item">
                        <div className="admin-contracts__sub-row">
                          <strong>{Number(p.amount || 0).toLocaleString('vi-VN')} ₫</strong>
                          <span className="admin-contracts__badge admin-contracts__badge--completed">
                            {p.status}
                          </span>
                        </div>
                        <small>
                          Loại: {p.paymentType || 'RENTAL_CONTRACT'} • Phương thức: {p.method || '—'} • {formatDateTime(p.paymentDate)}
                        </small>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminContractDetailsPage;
