import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '@components/layout/AdminLayout/AdminLayout';
import { stationService } from '@services/station.service';
import { bookingService } from '@services/booking.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import DateTimeInput from '@components/common/DateTimeInput/DateTimeInput';

import '@pages/customer/Charging/ChargingPages.css';

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`;

const formatDateTime = (raw) => {
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.valueOf())
    ? raw
    : d.toLocaleString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const ChargingReportPage = () => {
  const [stations, setStations] = useState([]);
  const [report, setReport] = useState(null);
  const [payments, setPayments] = useState([]);
  const [paymentTypeFilter, setPaymentTypeFilter] = useState('');
  const [filters, setFilters] = useState({ stationId: '', from: '', to: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchReportAndPayments = useCallback(async (currentFilters, currentPayType) => {
    setLoading(true);
    setError(null);
    try {
      const [stationsData, reportData, paymentsData] = await Promise.all([
        stationService.getStations(),
        bookingService.getChargingReport(
          currentFilters.stationId ? Number(currentFilters.stationId) : null,
          currentFilters.from || null,
          currentFilters.to || null
        ),
        bookingService.getAdminPayments(currentPayType || null),
      ]);
      setStations(Array.isArray(stationsData) ? stationsData : []);
      setReport(reportData || null);
      setPayments(Array.isArray(paymentsData) ? paymentsData : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải báo cáo doanh thu trạm sạc.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReportAndPayments({ stationId: '', from: '', to: '' }, '');
  }, [fetchReportAndPayments]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    fetchReportAndPayments(filters, paymentTypeFilter);
  };

  const handlePaymentTypeChange = (val) => {
    setPaymentTypeFilter(val);
    fetchReportAndPayments(filters, val);
  };

  return (
    <AdminLayout>
      <div className="evr-charging-page">
        <section className="evr-charging-hero">
          <div>
            <span className="evr-charging-hero__eyebrow">Charging Revenue & Unified Payments</span>
            <h1>Báo cáo doanh thu trạm sạc</h1>
            <p>Theo dõi sản lượng điện (kWh), doanh thu Booking sạc theo từng trạm và sổ cái thanh toán hợp nhất (Payment).</p>
          </div>
        </section>

        <section className="evr-charging-card">
          <form className="evr-charging-toolbar" onSubmit={handleFilterSubmit}>
            <div className="evr-charging-field">
              <label htmlFor="repStation">Trạm sạc</label>
              <select
                id="repStation"
                value={filters.stationId}
                onChange={(e) => setFilters((p) => ({ ...p, stationId: e.target.value }))}
              >
                <option value="">Tất cả trạm</option>
                {stations.map((s) => (
                  <option key={s.stationId} value={s.stationId}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="evr-charging-field">
              <label htmlFor="repFrom">Từ ngày</label>
              <DateTimeInput
                id="repFrom"
                type="datetime-local"
                value={filters.from}
                onChange={(e) => setFilters((p) => ({ ...p, from: e.target.value }))}
              />
            </div>
            <div className="evr-charging-field">
              <label htmlFor="repTo">Đến ngày</label>
              <DateTimeInput
                id="repTo"
                type="datetime-local"
                value={filters.to}
                onChange={(e) => setFilters((p) => ({ ...p, to: e.target.value }))}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Áp dụng lọc
            </button>
          </form>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <LoadingSpinner />
          </div>
        ) : (
          <>
            {report && (
              <>
                <section className="evr-charging-metrics">
                  <div className="evr-charging-metric">
                    <span>Tổng doanh thu trạm sạc</span>
                    <strong>{formatCurrency(report.totalRevenue)}</strong>
                  </div>
                  <div className="evr-charging-metric">
                    <span>Tổng điện năng tiêu thụ</span>
                    <strong>{Number(report.totalEnergyKwh || 0).toFixed(1)} kWh</strong>
                  </div>
                  <div className="evr-charging-metric">
                    <span>Phiên sạc hoàn tất</span>
                    <strong>{report.completedSessions || 0}</strong>
                  </div>
                  <div className="evr-charging-metric">
                    <span>Trung bình / phiên</span>
                    <strong>{formatCurrency(report.averageRevenuePerSession)}</strong>
                  </div>
                </section>

                <section className="evr-charging-card">
                  <h2 style={{ marginTop: 0 }}>Hiệu suất theo từng trạm</h2>
                  <div className="evr-charging-table-wrap">
                    <table className="evr-charging-table">
                      <thead>
                        <tr>
                          <th>Trạm sạc</th>
                          <th>Phiên hoàn tất</th>
                          <th>Sản lượng (kWh)</th>
                          <th>Doanh thu</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(report.stations || []).map((row) => (
                          <tr key={row.stationId}>
                            <td><strong>{row.name}</strong></td>
                            <td>{row.sessions}</td>
                            <td>{Number(row.energyKwh || 0).toFixed(1)} kWh</td>
                            <td><strong>{formatCurrency(row.revenue)}</strong></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}

            <section className="evr-charging-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
                <h2 style={{ margin: 0 }}>Giao dịch thanh toán hợp nhất (Unified Payment)</h2>
                <div className="evr-charging-field" style={{ minWidth: 220 }}>
                  <select
                    value={paymentTypeFilter}
                    onChange={(e) => handlePaymentTypeChange(e.target.value)}
                  >
                    <option value="">Tất cả loại giao dịch</option>
                    <option value="RENTAL_CONTRACT">Hợp đồng thuê xe (RENTAL_CONTRACT)</option>
                    <option value="CHARGING_BOOKING">Booking trạm sạc (CHARGING_BOOKING)</option>
                  </select>
                </div>
              </div>
              <div className="evr-charging-table-wrap">
                <table className="evr-charging-table">
                  <thead>
                    <tr>
                      <th>Mã GD</th>
                      <th>Loại thanh toán</th>
                      <th>Đối tượng</th>
                      <th>Phương thức</th>
                      <th>Số tiền</th>
                      <th>Ngày GD</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.paymentId}>
                        <td>{p.transactionRef || `#${p.paymentId}`}</td>
                        <td>
                          <span className={`evr-badge ${p.paymentType === 'CHARGING_BOOKING' ? 'evr-badge--confirmed' : 'evr-badge--available'}`}>
                            {p.paymentType === 'CHARGING_BOOKING' ? 'Booking sạc' : 'Hợp đồng xe'}
                          </span>
                        </td>
                        <td>
                          {p.contract?.contractId
                            ? `Hợp đồng #${p.contract.contractId}`
                            : p.booking?.bookingId
                            ? `Booking sạc #${p.booking.bookingId}`
                            : '—'}
                        </td>
                        <td>{p.method}</td>
                        <td><strong>{formatCurrency(p.amount)}</strong></td>
                        <td>{formatDateTime(p.paymentDate)}</td>
                        <td>
                          <span className={`evr-badge evr-badge--${(p.status || '').toLowerCase()}`}>
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {payments.length === 0 && (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', color: 'var(--evr-muted)' }}>
                          Chưa có giao dịch thanh toán nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
};

export default ChargingReportPage;
