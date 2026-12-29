import { useState } from 'react';
import { MessageSquareWarning } from 'lucide-react';

export default function ComplaintsPanel({ complaints, guards, onManageComplaint }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [responses, setResponses] = useState({});

  const filtered = complaints.filter((c) => {
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.referenceNumber.toLowerCase().includes(q) ||
      c.title.toLowerCase().includes(q) ||
      (c.unitNumber || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Complaints & Feedback</h2>
        <div className="controls">
          <input
            className="input"
            placeholder="Search ref #, title, unit..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>

      <div style={{ display: 'grid', gap: 12 }}>
        {filtered.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No complaints or feedback match the filter.</p>
        ) : (
          filtered.map((c) => (
            <div
              key={c._id}
              style={{
                padding: 14,
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: 'var(--bg)',
                display: 'grid',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span className="pass-code">{c.referenceNumber}</span>
                    <strong>{c.title}</strong>
                    <span className="badge badge-info">{c.category}</span>
                    <span className="badge badge-medium">{c.status.replace('_', ' ')}</span>
                  </div>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>{c.description}</p>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    Unit: {c.unitNumber || 'N/A'} • Type: {c.type}
                    {c.adminResponse ? ` • Response: ${c.adminResponse}` : ''}
                  </div>
                </div>
                {guards.length > 0 && (
                  <select
                    className="select"
                    value={c.assignedTo?._id || ''}
                    onChange={(e) => {
                      if (e.target.value) onManageComplaint(c._id, { assignedTo: e.target.value });
                    }}
                  >
                    <option value="">Assign Staff...</option>
                    {guards.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {c.status !== 'resolved' && c.status !== 'closed' && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    className="input"
                    style={{ flex: 1, minWidth: 200 }}
                    placeholder="Admin response..."
                    value={responses[c._id] || ''}
                    onChange={(e) =>
                      setResponses((prev) => ({ ...prev, [c._id]: e.target.value }))
                    }
                  />
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() =>
                      onManageComplaint(c._id, {
                        status: 'in_progress',
                        adminResponse: responses[c._id] || '',
                      })
                    }
                  >
                    <MessageSquareWarning size={14} /> In Progress
                  </button>
                  <button
                    className="btn btn-sm btn-success"
                    onClick={() =>
                      onManageComplaint(c._id, {
                        status: 'resolved',
                        adminResponse: responses[c._id] || 'Resolved by administrator',
                      })
                    }
                  >
                    Resolve
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
