import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { authApi } from '../api/client';

export default function LoginView({ onSuccess }) {
  const [email, setEmail] = useState('admin@visora.app');
  const [password, setPassword] = useState('Visora@123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authApi.login({ email, password });
      if (res.user.role !== 'admin') {
        setError('Admin dashboard requires an administrator account.');
        setLoading(false);
        return;
      }
      localStorage.setItem('visora_token', res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="brand" style={{ padding: 0, marginBottom: 8 }}>
          <div className="brand-icon">
            <ShieldCheck size={20} />
          </div>
          <span>Visora Admin</span>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 24 }}>
          Smart Neighbourhood Visitor Log Management
        </p>

        {error && <div className="error-banner">{error}</div>}

        <div className="form-group">
          <label htmlFor="email">Admin Email</label>
          <input
            id="email"
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: '100%', justifyContent: 'center', padding: '11px' }}
          disabled={loading}
        >
          {loading ? 'Signing in...' : 'Sign In to Dashboard'}
        </button>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginTop: 14, textAlign: 'center' }}>
          Demo Admin: admin@visora.app / Visora@123
        </p>
      </form>
    </div>
  );
}
