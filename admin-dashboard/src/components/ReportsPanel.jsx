import { useState, useEffect, useCallback } from 'react';
import { BarChart3, Download } from 'lucide-react';
import { reportApi } from '../api/client';

export default function ReportsPanel() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const res = await reportApi.summary(params);
      setSummary(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load report summary');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  async function handleExport(module, format) {
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const blob = await reportApi.exportFile(module, format, params);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `visora-${module}-report.${format}`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.message || 'Export failed');
    }
  }

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div className="panel">
        <div className="panel-header">
          <h2>
            <BarChart3 size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            Analytics & Reports
          </h2>
          <div className="controls">
            <input
              type="date"
              className="input"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <input
              type="date"
              className="input"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
            <button className="btn btn-primary" onClick={loadSummary} disabled={loading}>
              Apply Dates
            </button>
          </div>
        </div>
        {error && <div className="error-banner">{error}</div>}
      </div>

      {summary && (
        <div className="stats-grid">
          <div className="stat-card" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
            <div className="stat-label">Visitor Activity & Approvals</div>
            <div className="stat-value">{summary.visitors.total}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              In: {summary.visitors.checkedIn} • Out: {summary.visitors.checkedOut} • Pending:{' '}
              {summary.visitors.pending} • Avg Stay: {summary.visitors.avgDurationMinutes}m
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
              <button className="btn btn-sm btn-ghost" onClick={() => handleExport('visitors', 'csv')}>
                <Download size={13} /> CSV
              </button>
              <button className="btn btn-sm btn-ghost" onClick={() => handleExport('visitors', 'pdf')}>
                <Download size={13} /> PDF
              </button>
            </div>
          </div>

          {summary.incidents && (
            <div className="stat-card" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
              <div className="stat-label">Security Incidents</div>
              <div className="stat-value">{summary.incidents.total}</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Open: {summary.incidents.open} • Resolved: {summary.incidents.resolved} • Critical:{' '}
                {summary.incidents.critical}
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                <button className="btn btn-sm btn-ghost" onClick={() => handleExport('incidents', 'csv')}>
                  <Download size={13} /> CSV
                </button>
                <button className="btn btn-sm btn-ghost" onClick={() => handleExport('incidents', 'pdf')}>
                  <Download size={13} /> PDF
                </button>
              </div>
            </div>
          )}

          {summary.complaints && (
            <div className="stat-card" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
              <div className="stat-label">Complaints & Feedback</div>
              <div className="stat-value">{summary.complaints.total}</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Open: {summary.complaints.open} • In Progress: {summary.complaints.inProgress} • Resolved:{' '}
                {summary.complaints.resolved}
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                <button className="btn btn-sm btn-ghost" onClick={() => handleExport('complaints', 'csv')}>
                  <Download size={13} /> CSV
                </button>
                <button className="btn btn-sm btn-ghost" onClick={() => handleExport('complaints', 'pdf')}>
                  <Download size={13} /> PDF
                </button>
              </div>
            </div>
          )}

          <div className="stat-card" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
            <div className="stat-label">Parking Allocations</div>
            <div className="stat-value">{summary.parking.total}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Active: {summary.parking.active} • Released: {summary.parking.released}
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
              <button className="btn btn-sm btn-ghost" onClick={() => handleExport('parking', 'csv')}>
                <Download size={13} /> CSV
              </button>
              <button className="btn btn-sm btn-ghost" onClick={() => handleExport('parking', 'pdf')}>
                <Download size={13} /> PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
