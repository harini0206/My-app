import { useState } from 'react';
import { Megaphone, Archive, RotateCcw } from 'lucide-react';

export default function AnnouncementsPanel({
  announcements,
  onCreateAnnouncement,
  onUpdateAnnouncement,
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('general');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [pinned, setPinned] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    await onCreateAnnouncement({
      title,
      body,
      category,
      pinned,
      ...(attachmentUrl.trim()
        ? { attachments: [{ name: 'Attachment', url: attachmentUrl.trim() }] }
        : {}),
    });
    setTitle('');
    setBody('');
    setAttachmentUrl('');
    setPinned(false);
  }

  const filtered = announcements.filter((a) => {
    const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || a.title.toLowerCase().includes(q) || a.body.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <form className="panel" onSubmit={handleSubmit}>
        <div className="panel-header">
          <h2>Publish Community Announcement</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <input
            className="input"
            placeholder="Announcement title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="general">General</option>
            <option value="maintenance">Maintenance</option>
            <option value="security">Security</option>
            <option value="event">Community Event</option>
            <option value="billing">Billing & Dues</option>
          </select>
          <input
            className="input"
            placeholder="Attachment URL (optional)"
            value={attachmentUrl}
            onChange={(e) => setAttachmentUrl(e.target.value)}
          />
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)' }}>
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
            />
            Pin to top
          </label>
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: 1, minWidth: 240 }}
            placeholder="Announcement details..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary">
            <Megaphone size={16} /> Publish
          </button>
        </div>
      </form>

      <div className="panel">
        <div className="panel-header">
          <h2>Community Announcements</h2>
          <div className="controls">
            <input
              className="input"
              placeholder="Search announcements..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>
        <div style={{ display: 'grid', gap: 12 }}>
          {filtered.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No announcements match the current filter.</p>
          ) : (
            filtered.map((a) => (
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
                    <span className="badge badge-info">{a.category}</span>
                    <span className={`badge ${a.status === 'archived' ? 'badge-low' : 'badge-success'}`}>
                      {a.status || 'active'}
                    </span>
                    {a.pinned && <span className="badge badge-medium">Pinned</span>}
                  </div>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>{a.body}</p>
                  {Array.isArray(a.attachments) && a.attachments.length > 0 && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--info)', marginTop: 4 }}>
                      Attachments: {a.attachments.map((att) => att.name).join(', ')}
                    </div>
                  )}
                </div>
                {onUpdateAnnouncement && (
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() =>
                      onUpdateAnnouncement(a._id, {
                        status: a.status === 'archived' ? 'active' : 'archived',
                      })
                    }
                  >
                    {a.status === 'archived' ? (
                      <>
                        <RotateCcw size={14} /> Restore
                      </>
                    ) : (
                      <>
                        <Archive size={14} /> Archive
                      </>
                    )}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
