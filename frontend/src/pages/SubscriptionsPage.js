import React, { useState, useEffect, useCallback } from 'react';
import { subscriptionAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';
import InteractiveMap from '../components/map/InteractiveMap';
import LoadingSpinner from '../components/layout/LoadingSpinner';
import './SubscriptionsPage.css';

const ALERT_TYPES = ['weather', 'traffic', 'emergency', 'all'];
const FREQUENCIES = ['realtime', 'hourly', 'daily'];

const defaultForm = { type: 'weather', radius: 5000, frequency: 'realtime', name: '', longitude: '', latitude: '' };

const SubscriptionsPage = () => {
  const { joinAlertType, leaveAlertType } = useSocket();
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(defaultForm);
  const [selectedLoc, setSelectedLoc] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchSubs = useCallback(async () => {
    try {
      const res = await subscriptionAPI.getAll();
      setSubscriptions(res.data.subscriptions || []);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchSubs(); }, [fetchSubs]);

  const handleMapClick = ({ latitude, longitude }) => {
    setSelectedLoc({ latitude, longitude });
    setForm(f => ({ ...f, latitude: latitude.toFixed(6), longitude: longitude.toFixed(6) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    if (!form.longitude || !form.latitude) { setError('Please select a location on the map or enter coordinates.'); return; }
    setSubmitting(true);
    try {
      const res = await subscriptionAPI.create({
        ...form,
        longitude: parseFloat(form.longitude),
        latitude: parseFloat(form.latitude),
        radius: parseInt(form.radius),
        name: form.name || `${form.type} alerts`,
      });
      setSubscriptions(prev => [res.data.subscription, ...prev]);
      joinAlertType(form.type);
      setSuccess('✓ Subscription created!');
      setForm(defaultForm);
      setSelectedLoc(null);
      setShowForm(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create subscription.');
    } finally { setSubmitting(false); }
  };

  const handleDelete = async (id, type) => {
    if (!window.confirm('Remove this subscription?')) return;
    try {
      await subscriptionAPI.delete(id);
      setSubscriptions(prev => prev.filter(s => s._id !== id));
      leaveAlertType(type);
    } catch (err) {
      setError('Failed to remove subscription.');
    }
  };

  if (loading) return <LoadingSpinner size="inline" />;

  return (
    <div className="subs-page fade-in">
      <div className="subs-page__header">
        <div>
          <h1>Alert <span className="text-cyan">Subscriptions</span></h1>
          <p className="text-secondary">Manage your geographic alert zones</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? '✕ Cancel' : '+ New Zone'}
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <div className="card subs-page__form-card fade-in">
          <h3>Create Alert Zone</h3>
          <div className="subs-page__form-layout">
            <div className="subs-page__map">
              <p className="text-muted" style={{ fontSize: '0.8rem', marginBottom: 8 }}>Click map to set zone center</p>
              <InteractiveMap
                onLocationSelect={handleMapClick}
                clickable
                selectedLocation={selectedLoc}
                showRadius={parseInt(form.radius) || 5000}
                height="300px"
              />
            </div>
            <form onSubmit={handleSubmit} className="subs-page__form">
              <div className="subs-page__field">
                <label>Zone Name</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Home Area" />
              </div>
              <div className="subs-page__field">
                <label>Alert Type</label>
                <div className="subs-page__type-grid">
                  {ALERT_TYPES.map(t => (
                    <button key={t} type="button"
                      className={`subs-page__type-btn subs-page__type-btn--${t} ${form.type === t ? 'active' : ''}`}
                      onClick={() => setForm(f => ({ ...f, type: t }))}
                    >{t}</button>
                  ))}
                </div>
              </div>
              <div className="subs-page__row">
                <div className="subs-page__field">
                  <label>Longitude</label>
                  <input type="number" step="any" value={form.longitude} onChange={e => setForm(f => ({ ...f, longitude: e.target.value }))} placeholder="-180 to 180" />
                </div>
                <div className="subs-page__field">
                  <label>Latitude</label>
                  <input type="number" step="any" value={form.latitude} onChange={e => setForm(f => ({ ...f, latitude: e.target.value }))} placeholder="-90 to 90" />
                </div>
              </div>
              <div className="subs-page__row">
                <div className="subs-page__field">
                  <label>Radius: {(parseInt(form.radius) / 1000).toFixed(1)}km</label>
                  <input type="range" min="500" max="50000" step="500" value={form.radius} onChange={e => setForm(f => ({ ...f, radius: e.target.value }))} />
                </div>
                <div className="subs-page__field">
                  <label>Frequency</label>
                  <select value={form.frequency} onChange={e => setForm(f => ({ ...f, frequency: e.target.value }))}>
                    {FREQUENCIES.map(f => <option key={f}>{f}</option>)}
                  </select>
                </div>
              </div>
              {error && <div className="subs-page__err">{error}</div>}
              {success && <div className="subs-page__ok">{success}</div>}
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Creating...' : '⊕ Create Subscription'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Subscriptions list */}
      {subscriptions.length === 0 ? (
        <div className="subs-page__empty">
          <span>◎</span>
          <p>No alert zones yet. Create one to start receiving location-based alerts.</p>
        </div>
      ) : (
        <div className="subs-page__grid">
          {subscriptions.map(sub => (
            <div key={sub._id} className={`subs-card subs-card--${sub.type}`}>
              <div className="subs-card__header">
                <span className={`badge subs-card__type-badge subs-card__type-badge--${sub.type}`}>{sub.type}</span>
                <span className="subs-card__freq">{sub.frequency}</span>
              </div>
              <div className="subs-card__name">{sub.name}</div>
              <div className="subs-card__details">
                <span>⊕ {(sub.radius / 1000).toFixed(1)}km radius</span>
                {sub.location?.address && <span>📍 {sub.location.address}</span>}
                <span className="mono" style={{ fontSize: '0.72rem' }}>
                  {sub.location?.coordinates?.[1]?.toFixed(4)}, {sub.location?.coordinates?.[0]?.toFixed(4)}
                </span>
              </div>
              <div className="subs-card__actions">
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(sub._id, sub.type)}>Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SubscriptionsPage;
