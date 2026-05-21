import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { alertAPI } from '../services/api';
import AlertCard from '../components/alerts/AlertCard';
import LoadingSpinner from '../components/layout/LoadingSpinner';
import './AlertsPage.css';

const TYPES = ['all', 'weather', 'traffic', 'emergency', 'system'];
const SEVERITIES = ['all', 'low', 'medium', 'high', 'critical'];

const AlertsPage = () => {
  const { user } = useAuth();
  const { alerts: liveAlerts, clearAlerts } = useSocket();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [tab, setTab] = useState('active'); // 'active' | 'live' | 'history'
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  // Admin: trigger alert form
  const isAdmin = user?.role === 'admin';
  const [showTrigger, setShowTrigger] = useState(false);
  const [triggerForm, setTriggerForm] = useState({
    type: 'weather', severity: 'medium', title: '', message: '',
    longitude: '', latitude: '', radius: 5000, address: ''
  });
  const [triggerStatus, setTriggerStatus] = useState('');

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (typeFilter !== 'all') params.type = typeFilter;
      if (severityFilter !== 'all') params.severity = severityFilter;
      const endpoint = tab === 'history' ? alertAPI.getHistory : alertAPI.getAlerts;
      const res = await endpoint(params);
      setAlerts(res.data.alerts || []);
      setTotal(res.data.total || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [tab, typeFilter, severityFilter, page]);

  useEffect(() => { fetchAlerts(); }, [fetchAlerts]);

  const handleDeactivate = async (id) => {
    try {
      await alertAPI.deactivate(id);
      setAlerts(prev => prev.filter(a => a._id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleTrigger = async (e) => {
    e.preventDefault();
    setTriggerStatus('');
    try {
      await alertAPI.trigger({
        ...triggerForm,
        longitude: parseFloat(triggerForm.longitude),
        latitude: parseFloat(triggerForm.latitude),
        radius: parseInt(triggerForm.radius),
      });
      setTriggerStatus('✓ Alert triggered successfully!');
      setTriggerForm({ type: 'weather', severity: 'medium', title: '', message: '', longitude: '', latitude: '', radius: 5000, address: '' });
      fetchAlerts();
    } catch (err) {
      setTriggerStatus(err.response?.data?.error || 'Failed to trigger alert');
    }
  };

  const displayAlerts = tab === 'live'
    ? liveAlerts.map(a => ({ ...a, _id: a.alertId, isActive: true, createdAt: a.timestamp || new Date() }))
    : alerts;

  return (
    <div className="alerts-page fade-in">
      <div className="alerts-page__header">
        <div>
          <h1>Alerts <span className="text-cyan">Center</span></h1>
          <p className="text-secondary">Monitor and manage all location-based alerts</p>
        </div>
        <div className="alerts-page__header-actions">
          {tab === 'live' && liveAlerts.length > 0 && (
            <button className="btn btn-secondary btn-sm" onClick={clearAlerts}>Clear Feed</button>
          )}
          {isAdmin && (
            <button className="btn btn-primary btn-sm" onClick={() => setShowTrigger(!showTrigger)}>
              {showTrigger ? '✕ Cancel' : '+ Trigger Alert'}
            </button>
          )}
        </div>
      </div>

      {/* Trigger form */}
      {showTrigger && isAdmin && (
        <div className="card alerts-page__trigger fade-in">
          <h3>Trigger New Alert</h3>
          <form onSubmit={handleTrigger} className="alerts-page__trigger-form">
            <div className="alerts-page__trigger-row">
              <div className="alerts-page__field">
                <label>Type</label>
                <select value={triggerForm.type} onChange={e => setTriggerForm(f => ({ ...f, type: e.target.value }))}>
                  {['weather','traffic','emergency','system'].map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="alerts-page__field">
                <label>Severity</label>
                <select value={triggerForm.severity} onChange={e => setTriggerForm(f => ({ ...f, severity: e.target.value }))}>
                  {['low','medium','high','critical'].map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="alerts-page__field" style={{ flex: 2 }}>
                <label>Title</label>
                <input value={triggerForm.title} onChange={e => setTriggerForm(f => ({ ...f, title: e.target.value }))} placeholder="Alert title" required />
              </div>
            </div>
            <div className="alerts-page__field">
              <label>Message</label>
              <input value={triggerForm.message} onChange={e => setTriggerForm(f => ({ ...f, message: e.target.value }))} placeholder="Alert description" required />
            </div>
            <div className="alerts-page__trigger-row">
              <div className="alerts-page__field">
                <label>Longitude</label>
                <input type="number" step="any" value={triggerForm.longitude} onChange={e => setTriggerForm(f => ({ ...f, longitude: e.target.value }))} placeholder="-180 to 180" required />
              </div>
              <div className="alerts-page__field">
                <label>Latitude</label>
                <input type="number" step="any" value={triggerForm.latitude} onChange={e => setTriggerForm(f => ({ ...f, latitude: e.target.value }))} placeholder="-90 to 90" required />
              </div>
              <div className="alerts-page__field">
                <label>Radius (m)</label>
                <input type="number" value={triggerForm.radius} onChange={e => setTriggerForm(f => ({ ...f, radius: e.target.value }))} min="100" max="100000" />
              </div>
              <div className="alerts-page__field" style={{ flex: 2 }}>
                <label>Address (optional)</label>
                <input value={triggerForm.address} onChange={e => setTriggerForm(f => ({ ...f, address: e.target.value }))} placeholder="City, Region" />
              </div>
            </div>
            {triggerStatus && (
              <div className={triggerStatus.startsWith('✓') ? 'alerts-page__ok' : 'alerts-page__err'}>{triggerStatus}</div>
            )}
            <button type="submit" className="btn btn-primary">⚡ Trigger Alert</button>
          </form>
        </div>
      )}

      {/* Tabs */}
      <div className="alerts-page__tabs">
        {[['active','Active'],['live','Live Feed'],['history','History']].map(([key, label]) => (
          <button
            key={key}
            className={`alerts-page__tab ${tab === key ? 'alerts-page__tab--active' : ''}`}
            onClick={() => { setTab(key); setPage(1); }}
          >
            {label}
            {key === 'live' && liveAlerts.length > 0 && (
              <span className="alerts-page__tab-count">{liveAlerts.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Filters */}
      {tab !== 'live' && (
        <div className="alerts-page__filters">
          <div className="alerts-page__filter-group">
            <span className="text-muted" style={{ fontSize: '0.8rem' }}>TYPE</span>
            {TYPES.map(t => (
              <button key={t} className={`alerts-page__filter-btn ${typeFilter === t ? 'active' : ''}`} onClick={() => { setTypeFilter(t); setPage(1); }}>
                {t}
              </button>
            ))}
          </div>
          <div className="alerts-page__filter-group">
            <span className="text-muted" style={{ fontSize: '0.8rem' }}>SEVERITY</span>
            {SEVERITIES.map(s => (
              <button key={s} className={`alerts-page__filter-btn ${severityFilter === s ? 'active' : ''}`} onClick={() => { setSeverityFilter(s); setPage(1); }}>
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Alerts list */}
      {loading ? (
        <LoadingSpinner size="inline" />
      ) : displayAlerts.length === 0 ? (
        <div className="alerts-page__empty">
          <span>{tab === 'live' ? '📡' : '✓'}</span>
          <p>{tab === 'live' ? 'No live alerts yet. Listening...' : 'No alerts found.'}</p>
        </div>
      ) : (
        <div className="alerts-page__list">
          {displayAlerts.map((alert, i) => (
            <AlertCard key={alert._id || i} alert={alert} isAdmin={isAdmin} onDeactivate={handleDeactivate} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {tab !== 'live' && total > 20 && (
        <div className="alerts-page__pagination">
          <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
          <span className="text-muted mono" style={{ fontSize: '0.8rem' }}>Page {page} of {Math.ceil(total / 20)}</span>
          <button className="btn btn-secondary btn-sm" disabled={page >= Math.ceil(total / 20)} onClick={() => setPage(p => p + 1)}>Next →</button>
        </div>
      )}
    </div>
  );
};

export default AlertsPage;
