import { useEffect, useMemo, useState } from 'react';
import AdminLayout from '@components/layout/AdminLayout/AdminLayout';
import { adminService } from '@services/admin.service';
import { stationService } from '@services/station.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';

import './AdminReportsPage.css';

const formatHourRange = (hourValue) => {
  const hour = Number(hourValue);
  if (Number.isNaN(hour)) return null;
  const start = String(hour).padStart(2, '0');
  const end = String((hour + 1) % 24).padStart(2, '0');
  return `${start}:00 - ${end}:00`;
};

const PeakHoursAnalysisPage = () => {
  const [analysis, setAnalysis] = useState(null);
  const [stations, setStations] = useState([]);
  const [stationId, setStationId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    stationService
      .getStations()
      .then((data) => setStations(Array.isArray(data) ? data : []))
      .catch(() => setError('Không thể tải danh sách trạm.'));
  }, []);

  useEffect(() => {
    const fetchAnalysis = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await adminService.getPeakHoursAnalysis(
          stationId ? Number(stationId) : null
        );
        setAnalysis(data || null);
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải dữ liệu khung giờ cao điểm.');
        setAnalysis(null);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalysis();
  }, [stationId]);

  const handleStationChange = (event) => {
    setStationId(event.target.value);
  };

  const hourlyBreakdown = useMemo(() => {
    if (Array.isArray(analysis?.hourlyBreakdown) && analysis.hourlyBreakdown.length > 0) {
      return analysis.hourlyBreakdown;
    }
    const dist = analysis?.hourlyDistribution;
    if (!dist || typeof dist !== 'object') return [];
    const entries = Object.entries(dist)
      .map(([hourKey, count]) => ({ hour: Number(hourKey), bookings: Number(count || 0) }))
      .filter((item) => !Number.isNaN(item.hour))
      .sort((a, b) => a.hour - b.hour);
    const total = entries.reduce((sum, item) => sum + item.bookings, 0);
    return entries.map((item) => ({
      hour: item.hour,
      timeRange: formatHourRange(item.hour),
      bookings: item.bookings,
      percentage: total > 0 ? Number(((item.bookings * 100) / total).toFixed(1)) : 0,
    }));
  }, [analysis]);

  const summaryCards = useMemo(() => {
    if (!analysis) {
      return [];
    }
    const peakHourLabel =
      analysis.peakHours ||
      (analysis.peakHour && analysis.peakHour !== 'N/A' ? formatHourRange(analysis.peakHour) : null) ||
      'Chưa có dữ liệu';

    return [
      {
        title: 'Khung giờ cao điểm',
        value: peakHourLabel,
        detail: 'Khoảng thời gian có nhu cầu cao nhất',
        variant: 'primary',
      },
      {
        title: analysis.peakDays ? 'Ngày cao điểm' : 'Tổng lượt đặt',
        value: analysis.peakDays || analysis.totalBookings || 0,
        detail: analysis.peakDays
          ? 'Ngày trong tuần có tần suất thuê cao'
          : `${analysis.totalContracts ?? 0} hợp đồng thuê • ${analysis.totalChargingBookings ?? 0} lịch sạc`,
        variant: 'teal',
      },
    ];
  }, [analysis]);

  return (
    <AdminLayout>
      <div className="admin-report-page">
        <section className="admin-report-hero">
          <div className="admin-report-hero__text">
            <span className="admin-report-eyebrow">Demand Insights</span>
            <h1>Phân tích khung giờ cao điểm</h1>
            <p>
              Nắm bắt thời điểm khách hàng thuê xe nhiều nhất để chủ động điều phối, sẵn sàng nguồn lực và triển khai ưu đãi.
            </p>
          </div>

          <div className="admin-report-filters">
            <div className="admin-report-filter">
              <label htmlFor="stationId">Trạm</label>
              <select id="stationId" value={stationId} onChange={handleStationChange}>
                <option value="">Tất cả</option>
                {stations.map((station) => (
                  <option key={station.stationId} value={station.stationId}>
                    {station.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <div className="admin-report-loading">
            <LoadingSpinner />
          </div>
        ) : analysis ? (
          <>
            <section className="admin-report-metrics">
              {summaryCards.map((card) => (
                <article key={card.title} className={`admin-report-card admin-report-card--${card.variant}`}>
                  <span>{card.title}</span>
                  <strong>{card.value}</strong>
                  <p>{card.detail}</p>
                </article>
              ))}
            </section>

            {hourlyBreakdown.length ? (
              <section className="admin-report-panel">
                <header>
                  <h2>Phân bổ theo khung giờ</h2>
                  <span>Tần suất booking theo từng khung giờ trong ngày</span>
                </header>
                <div className="admin-report-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Khung giờ</th>
                        <th>Số lượt thuê</th>
                        <th>Tỉ lệ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hourlyBreakdown.map((row, index) => (
                        <tr key={index}>
                          <td>{row.timeRange}</td>
                          <td>{row.bookings}</td>
                          <td>{row.percentage ? `${row.percentage}%` : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}

            {analysis.recommendations?.length ? (
              <section className="admin-report-panel">
                <header>
                  <h2>Chiến lược đề xuất</h2>
                  <span>Gợi ý điều chỉnh nhân sự và đội xe theo khung giờ</span>
                </header>
                <ul className="admin-report-list">
                  {analysis.recommendations.map((rec, index) => (
                    <li key={index}>{rec}</li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        ) : (
          <div className="admin-report-placeholder">Không có dữ liệu khung giờ cao điểm để hiển thị.</div>
        )}
      </div>
    </AdminLayout>
  );
};

export default PeakHoursAnalysisPage;


