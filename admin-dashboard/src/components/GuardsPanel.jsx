import { useState } from 'react';
import { Shield, CalendarClock } from 'lucide-react';

export default function GuardsPanel({
  guards,
  shifts,
  activities,
  onManageGuard,
  onCreateShift,
  onUpdateShiftStatus,
}) {
  const [guardId, setGuardId] = useState(guards[0]?.id || '');
  const [gateLocation, setGateLocation] = useState('Main Gate');
  const [shiftType, setShiftType] = useState('morning');
  const [durationHours, setDurationHours] = useState(8);

  async function handleAssignShift(e) {
    e.preventDefault();
    const targetGuard = guardId || guards[0]?.id;
    if (!targetGuard) return;
    const now = new Date();
    const end = new Date(now.getTime() + Number(durationHours) * 3600 * 1000);
    await onCreateShift({
      guardId: targetGuard,
      gateLocation,
      shiftType,
      startTime: now.toISOString(),
      endTime: end.toISOString(),
    });
  }

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div className="panel">
        <div className="panel-header">
          <h2>Security Guards & Permissions</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Guard</th>
                <th>Gate</th>
                <th>Duty Status</th>
                <th>Permissions</th>
                <th>Account</th>
              </tr>
            </thead>
            <tbody>
              {guards.map((g) => (
                <tr key={g.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{g.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {g.email} {g.badgeNumber ? `• ${g.badgeNumber}` : ''}
                    </div>
                  </td>
                  <td>{g.assignedGate || 'Main Gate'}</td>
                  <td>
                    <select
                      className="select"
                      value={g.dutyStatus || 'off_duty'}
                      onChange={(e) => onManageGuard(g.id, { dutyStatus: e.target.value })}
                    >
                      <option value="on_duty">On Duty</option>
                      <option value="on_break">On Break</option>
                      <option value="off_duty">Off Duty</option>
                    </select>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <label style={{ fontSize: '0.8rem', display: 'flex', gap: 4, alignItems: 'center' }}>
                        <input
                          type="checkbox"
                          checked={g.guardPermissions?.canVerifyPasses !== false}
                          onChange={(e) =>
                            onManageGuard(g.id, {
                              guardPermissions: { canVerifyPasses: e.target.checked },
                            })
                          }
                        />
                        Verify QR
                      </label>
                      <label style={{ fontSize: '0.8rem', display: 'flex', gap: 4, alignItems: 'center' }}>
                        <input
                          type="checkbox"
                          checked={g.guardPermissions?.canCheckInOut !== false}
                          onChange={(e) =>
                            onManageGuard(g.id, {
                              guardPermissions: { canCheckInOut: e.target.checked },
                            })
                          }
                        />
                        Check In/Out
                      </label>
                    </div>
                  </td>
                  <td>
                    <button
                      className={`btn btn-sm ${g.isActive ? 'btn-danger' : 'btn-success'}`}
                      onClick={() => onManageGuard(g.id, { isActive: !g.isActive })}
                    >
                      {g.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <form className="panel" onSubmit={handleAssignShift}>
        <div className="panel-header">
          <h2>Assign Guard Shift</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <select
            className="select"
            value={guardId || guards[0]?.id || ''}
            onChange={(e) => setGuardId(e.target.value)}
          >
            {guards.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Gate Location"
            value={gateLocation}
            onChange={(e) => setGateLocation(e.target.value)}
            required
          />
          <select className="select" value={shiftType} onChange={(e) => setShiftType(e.target.value)}>
            <option value="morning">Morning</option>
            <option value="afternoon">Afternoon</option>
            <option value="night">Night</option>
          </select>
          <select
            className="select"
            value={durationHours}
            onChange={(e) => setDurationHours(e.target.value)}
          >
            <option value={8}>8 Hours</option>
            <option value={12}>12 Hours</option>
          </select>
          <button type="submit" className="btn btn-primary" disabled={guards.length === 0}>
            <CalendarClock size={16} /> Assign Shift
          </button>
        </div>
      </form>

      <div className="panel">
        <div className="panel-header">
          <h2>Scheduled & Active Shifts</h2>
        </div>
        <div style={{ display: 'grid', gap: 10 }}>
          {shifts.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No shifts assigned yet.</p>
          ) : (
            shifts.map((s) => (
              <div
                key={s._id}
                style={{
                  padding: 12,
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
                  <strong>{s.guard?.name || 'Guard'}</strong> • {s.gateLocation} ({s.shiftType})
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Status: <span className="badge badge-info">{s.status}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {s.status === 'scheduled' && (
                    <button
                      className="btn btn-sm btn-success"
                      onClick={() => onUpdateShiftStatus(s._id, 'active')}
                    >
                      Start
                    </button>
                  )}
                  {s.status === 'active' && (
                    <button
                      className="btn btn-sm btn-ghost"
                      onClick={() => onUpdateShiftStatus(s._id, 'completed')}
                    >
                      Complete
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Recent Guard Activity</h2>
        </div>
        <div style={{ display: 'grid', gap: 8 }}>
          {activities.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No guard activity recorded yet.</p>
          ) : (
            activities.slice(0, 15).map((a) => (
              <div
                key={a._id}
                style={{
                  padding: 10,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <Shield size={16} color="var(--primary)" />
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 500 }}>{a.details}</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {a.guard?.name || 'Guard'} • {a.gateLocation} • {a.action}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
