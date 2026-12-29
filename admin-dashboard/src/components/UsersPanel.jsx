export default function UsersPanel({ users, currentUserId, onToggleActive }) {
  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Residents & Security Staff</h2>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Unit / Gate</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id}>
                <td>
                  <div style={{ fontWeight: 600 }}>{u.name}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{u.email}</div>
                </td>
                <td style={{ textTransform: 'capitalize' }}>{u.role}</td>
                <td>{u.unitNumber || '—'}</td>
                <td>
                  <span className={`badge ${u.isActive ? 'badge-success' : 'badge-denied'}`}>
                    {u.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>
                  {u._id !== currentUserId && (
                    <button
                      className={`btn btn-sm ${u.isActive ? 'btn-danger' : 'btn-success'}`}
                      onClick={() => onToggleActive(u._id, !u.isActive)}
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
