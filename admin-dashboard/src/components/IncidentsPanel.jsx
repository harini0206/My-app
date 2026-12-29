import { useState } from 'react';
import { FileWarning } from 'lucide-react';

export default function IncidentsPanel({
  incidents,
  guards,
  onCreateIncident,
  onAssignIncident,
  onUpdateStatus,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('suspicious_activity');
  const [severity, setSeverity] = useState('medium');
  const [location, setLocation] = useState('Main Gate');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    await onCreateIncident({ title, description, category, severity, location });
    setTitle('');
    setDescription('');
  }

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <form className="panel" onSubmit={handleSubmit}>
        <div className="panel-header">
          <h2>Report Security Incident</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <input
            className="input"
            placeholder="Incident title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="unauthorized_entry">Unauthorized Entry</option>
            <option value="parking_violation">Parking Violation</option>
            <option value="property_damage">Property Damage</option>
            <option value="noise_disturbance">Noise Disturbance</option>
            <option value="suspicious_activity">Suspicious Activity</option>
            <option value="safety_hazard">Safety Hazard</option>
            <option value="other">Other</option>
          </select>
          <select className="select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
          <input
            className="input"
            placeholder="Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: 1, minWidth: 240 }}
            placeholder="Detailed description..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary">
            <FileWarning size={16} /> Submit Report
          </button>
        </div>
      </form>

      <div className="panel">
        <div className="panel-header">
          <h2>Security Incidents & Audit Trail</h2>
        </div>
        <div style={{ display: 'grid', gap: 12 }}>
          {incidents.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No security incidents reported.</p>
          ) : (
            incidents.map((inc) => (
              <div
                key={inc._id}
                style={{
                  padding: 14,
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                  display: 'grid',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <strong>{inc.title}</strong>
                      <span className={`badge badge-${inc.severity}`}>{inc.severity}</span>
                      <span className="badge badge-info">{inc.status}</span>
                    </div>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>{inc.description}</p>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                      Location: {inc.location} • Category: {inc.category.replace('_', ' ')}
                      {inc.visitorRef ? ` • Visitor: ${inc.visitorRef.visitorName} (${inc.visitorRef.passCode})` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    {inc.status !== 'resolved' && guards.length > 0 && (
                      <select
                        className="select"
                        value={inc.assignedTo?._id || ''}
                        onChange={(e) => {
                          if (e.target.value) onAssignIncident(inc._id, e.target.value);
                        }}
                      >
                        <option value="">Assign Guard...</option>
                        {guards.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    )}
                    {inc.status !== 'resolved' && (
                      <button
                        className="btn btn-sm btn-success"
                        onClick={() => onUpdateStatus(inc._id, 'resolved', 'Resolved by administrator')}
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                </div>
                {Array.isArray(inc.auditTrail) && inc.auditTrail.length > 0 && (
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                    Audit: {inc.auditTrail.map((a) => `${a.action} by ${a.actorName}`).join(' → ')}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
