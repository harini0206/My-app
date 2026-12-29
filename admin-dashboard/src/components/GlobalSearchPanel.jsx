import { useState } from 'react';
import { Search } from 'lucide-react';
import { searchApi } from '../api/client';

export default function GlobalSearchPanel() {
  const [query, setQuery] = useState('');
  const [module, setModule] = useState('all');
  const [sortBy, setSortBy] = useState('relevance');
  const [results, setResults] = useState([]);
  const [suggestions, setSuggestions] = useState(['guest', 'A-402', 'maintenance']);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(false);

  async function runSearch(targetQuery = query, targetPage = 1) {
    setLoading(true);
    try {
      const res = await searchApi.query({
        q: targetQuery,
        module,
        sortBy,
        page: targetPage,
        limit: 12,
      });
      setResults(res.data || []);
      setPagination(res.pagination || { total: 0, page: 1, totalPages: 1 });
      if (Array.isArray(res.suggestions)) {
        setSuggestions(res.suggestions);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div className="panel">
        <div className="panel-header">
          <h2>Global Neighbourhood Search</h2>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="Search visitors, residents, announcements, complaints, incidents..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') runSearch(query, 1);
            }}
          />
          <select className="select" value={module} onChange={(e) => setModule(e.target.value)}>
            <option value="all">All Modules</option>
            <option value="visitors">Visitors</option>
            <option value="residents">Residents</option>
            <option value="announcements">Announcements</option>
            <option value="complaints">Complaints</option>
            <option value="incidents">Incidents</option>
          </select>
          <select className="select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="relevance">Relevance</option>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="title">Title (A-Z)</option>
          </select>
          <button className="btn btn-primary" onClick={() => runSearch(query, 1)} disabled={loading}>
            <Search size={16} /> Search
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Suggestions:</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => {
                setQuery(s);
                runSearch(s, 1);
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Results ({pagination.total})</h2>
        </div>
        {results.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>
            {query.trim() ? 'No authorized records matched your search.' : 'Enter a keyword or pick a suggestion.'}
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {results.map((r) => (
              <div
                key={`${r.module}-${r.id}`}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{r.title}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{r.subtitle}</div>
                </div>
                <span className="badge badge-info">{r.module}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
