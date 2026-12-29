import { useState } from 'react';
import { Search, RefreshCw } from 'lucide-react';

export default function VisitorsTable({ visitors, onStatusChange, onRefresh, loading }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [purposeFilter, setPurposeFilter] = useState('all');

  const filtered = visitors.filter((v) => {
    const matchesStatus = statusFilter === 'all' || v.status === statusFilter;
    const matchesPurpose = purposeFilter === 'all' || v.purpose === purposeFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      v.visitorName.toLowerCase().includes(q) ||
      v.visitorPhone.toLowerCase().includes(q) ||
      v.unitNumber.toLowerCase().includes(q) ||
      v.passCode.toLowerCase().includes(q) ||
      (v.vehicleNumber || '').toLowerCase().includes(q);
    return matchesStatus && matchesPurpose && matchesSearch;
  });

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Visitor Logs</h2>
        <div className="controls">
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, color: 'var(--text-muted)' }} />
            <input
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder="Search name, unit, pass..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="checked_in">Checked In</option>
            <option value="checked_out">Checked Out</option>
            <option value="denied">Denied</option>
          </select>
          <select
            className="select"
            value={purposeFilter}
            onChange={(e) => setPurposeFilter(e.target.value)}
          >
            <option value="all">All Purposes</option>
            <option value="guest">Guest</option>
            <option value="delivery">Delivery</option>
            <option value="maintenance">Maintenance</option>
            <option value="cab">Cab</option>
          </select>
          <button className="btn btn-ghost" onClick={onRefresh} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Visitor</th>
              <th>Unit</th>
              <th>Purpose</th>
              <th>Pass Code</th>
              <th>Duration</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28 }}>
                  No visitor logs match the current filter.
                </td>
              </tr>
            ) : (
              filtered.map((v) => (
                <tr key={v._id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{v.visitorName}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {v.visitorPhone} {v.vehicleNumber ? `• ${v.vehicleNumber}` : ''}
                    </div>
                  </td>
                  <td>{v.unitNumber}</td>
                  <td style={{ textTransform: 'capitalize' }}>{v.purpose}</td>
                  <td>
                    <span className="pass-code">{v.passCode}</span>
                  </td>
                  <td>{typeof v.durationMinutes === 'number' ? `${v.durationMinutes}m` : '—'}</td>
                  <td>
                    <span className={`badge badge-${v.status}`}>{v.status.replace('_', ' ')}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {v.status === 'pending' && (
                        <>
                          <button
                            className="btn btn-sm btn-success"
                            onClick={() => onStatusChange(v._id, 'approved')}
                          >
                            Approve
                          </button>
                          <button
                            className="btn btn-sm btn-danger"
                            onClick={() => onStatusChange(v._id, 'denied')}
                          >
                            Deny
                          </button>
                        </>
                      )}
                      {v.status === 'approved' && (
                        <button
                          className="btn btn-sm btn-success"
                          onClick={() => onStatusChange(v._id, 'checked_in')}
                        >
                          Check In
                        </button>
                      )}
                      {v.status === 'checked_in' && (
                        <button
                          className="btn btn-sm btn-ghost"
                          onClick={() => onStatusChange(v._id, 'checked_out')}
                        >
                          Check Out
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
