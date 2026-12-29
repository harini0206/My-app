import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function AlertsPanel({ alerts, sosList = [], onCreateAlert, onResolveAlert, onUpdateSosStatus }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('medium');
  const [gateLocation, setGateLocation] = useState('Main Gate');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    await onCreateAlert({ title, description, severity, gateLocation });
    setTitle('');
    setDescription('');
  }

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <form className="panel" onSubmit={handleSubmit}>
        <div className="panel-header">
          <h2>Broadcast Security Alert</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <input
            className="input"
            placeholder="Alert title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            className="input"
            placeholder="Gate / Location"
            value={gateLocation}
            onChange={(e) => setGateLocation(e.target.value)}
          />
          <select className="select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="low">Low Severity</option>
            <option value="medium">Medium Severity</option>
            <option value="high">High Severity</option>
            <option value="critical">Critical Severity</option>
          </select>
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: 1, minWidth: 240 }}
            placeholder="Incident details..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary">
            <AlertTriangle size={16} /> Create Alert
          </button>
        </div>
      </form>

      <div className="panel">
        <div className="panel-header">
          <h2>Emergency SOS History</h2>
        </div>
        <div style={{ display: 'grid', gap: 10 }}>
          {sosList.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No emergency SOS alerts triggered.</p>
          ) : (
            sosList.map((s) => (
              <div
                key={s._id}
                style={{
                  padding: 14,
                  borderRadius: 10,
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  background: 'var(--bg)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <strong>SOS ({s.emergencyType.toUpperCase()}) — {s.reporterName}</strong>
                    <span className={`badge badge-${s.status === 'resolved' ? 'resolved' : 'critical'}`}>
                      {s.status}
                    </span>
                  </div>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    Unit/Gate: {s.unitNumber || 'N/A'} {s.notes ? `• ${s.notes}` : ''}
                  </p>
                </div>
                {s.status !== 'resolved' && onUpdateSosStatus && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    {s.status === 'active' && (
                      <button
                        className="btn btn-sm btn-ghost"
                        onClick={() => onUpdateSosStatus(s._id, 'acknowledged')}
                      >
                        Acknowledge
                      </button>
                    )}
                    <button
                      className="btn btn-sm btn-success"
                      onClick={() => onUpdateSosStatus(s._id, 'resolved')}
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

      <div className="panel">
        <div className="panel-header">
          <h2>Incident & Gate Alerts</h2>
        </div>
        <div style={{ display: 'grid', gap: 12 }}>
          {alerts.map((a) => (
            <div
              key={a._id}
              style={{
                padding: 14,
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: 'var(--bg)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <strong>{a.title}</strong>
                  <span className={`badge badge-${a.severity}`}>{a.severity}</span>
                  <span className={`badge badge-${a.status}`}>{a.status}</span>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>{a.description}</p>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                  Location: {a.gateLocation}
                </span>
              </div>
              {a.status === 'active' && (
                <button className="btn btn-sm btn-success" onClick={() => onResolveAlert(a._id)}>
                  <CheckCircle2 size={14} /> Resolve
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
