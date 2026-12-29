import { useState } from 'react';
import { CarFront, PlusCircle } from 'lucide-react';

export default function ParkingPanel({
  slots,
  summary,
  history,
  onCreateSlot,
  onAllocateSlot,
  onReleaseSlot,
}) {
  const [slotCode, setSlotCode] = useState('');
  const [zone, setZone] = useState('Visitor Bay');
  const [slotType, setSlotType] = useState('visitor');

  const [allocSlotId, setAllocSlotId] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [ownerType, setOwnerType] = useState('visitor');
  const [unitNumber, setUnitNumber] = useState('');

  async function handleCreateSlot(e) {
    e.preventDefault();
    if (!slotCode.trim()) return;
    await onCreateSlot({ slotCode, zone, slotType });
    setSlotCode('');
  }

  async function handleAllocate(e) {
    e.preventDefault();
    const targetSlot = allocSlotId || slots.find((s) => s.status === 'available')?._id;
    if (!targetSlot || !vehicleNumber.trim()) return;
    await onAllocateSlot({
      slotId: targetSlot,
      vehicleNumber,
      ownerType,
      unitNumber,
    });
    setVehicleNumber('');
    setUnitNumber('');
  }

  const availableSlots = slots.filter((s) => s.status === 'available');

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <form className="panel" onSubmit={handleCreateSlot}>
        <div className="panel-header">
          <h2>Add Parking Slot ({summary?.available ?? 0} available / {summary?.total ?? slots.length} total)</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <input
            className="input"
            placeholder="Slot Code (e.g. V-03)"
            value={slotCode}
            onChange={(e) => setSlotCode(e.target.value)}
            required
          />
          <input
            className="input"
            placeholder="Zone"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
          />
          <select className="select" value={slotType} onChange={(e) => setSlotType(e.target.value)}>
            <option value="visitor">Visitor</option>
            <option value="resident">Resident</option>
            <option value="ev">EV Charging</option>
            <option value="accessible">Accessible</option>
          </select>
          <button type="submit" className="btn btn-primary">
            <PlusCircle size={16} /> Add Slot
          </button>
        </div>
      </form>

      <form className="panel" onSubmit={handleAllocate}>
        <div className="panel-header">
          <h2>Allocate Vehicle to Slot</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
          <select
            className="select"
            value={allocSlotId || availableSlots[0]?._id || ''}
            onChange={(e) => setAllocSlotId(e.target.value)}
          >
            {availableSlots.length === 0 ? (
              <option value="">No available slots</option>
            ) : (
              availableSlots.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.slotCode} ({s.zone})
                </option>
              ))
            )}
          </select>
          <input
            className="input"
            placeholder="Vehicle Number"
            value={vehicleNumber}
            onChange={(e) => setVehicleNumber(e.target.value)}
            required
          />
          <select className="select" value={ownerType} onChange={(e) => setOwnerType(e.target.value)}>
            <option value="visitor">Visitor</option>
            <option value="resident">Resident</option>
          </select>
          <input
            className="input"
            placeholder="Unit (optional)"
            value={unitNumber}
            onChange={(e) => setUnitNumber(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={availableSlots.length === 0}>
            <CarFront size={16} /> Allocate
          </button>
        </div>
      </form>

      <div className="panel">
        <div className="panel-header">
          <h2>Parking Slots</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Slot</th>
                <th>Zone</th>
                <th>Type</th>
                <th>Status</th>
                <th>Vehicle</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {slots.map((s) => (
                <tr key={s._id}>
                  <td>
                    <span className="pass-code">{s.slotCode}</span>
                  </td>
                  <td>{s.zone}</td>
                  <td style={{ textTransform: 'capitalize' }}>{s.slotType}</td>
                  <td>
                    <span className={`badge ${s.status === 'available' ? 'badge-success' : 'badge-medium'}`}>
                      {s.status}
                    </span>
                  </td>
                  <td>
                    {s.currentVehicle?.vehicleNumber ? (
                      <span>
                        {s.currentVehicle.vehicleNumber} ({s.currentVehicle.ownerType})
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    {s.status === 'occupied' && (
                      <button
                        className="btn btn-sm btn-ghost"
                        onClick={() => onReleaseSlot(s._id)}
                      >
                        Release
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Parking History</h2>
        </div>
        <div style={{ display: 'grid', gap: 8 }}>
          {history.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No parking records yet.</p>
          ) : (
            history.slice(0, 12).map((h) => (
              <div
                key={h._id}
                style={{
                  padding: 10,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <strong>{h.vehicleNumber}</strong> • Slot {h.slotCode} ({h.ownerType})
                </div>
                <span className={`badge ${h.status === 'active' ? 'badge-success' : 'badge-low'}`}>
                  {h.status}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
