import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { userAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';
import './ProfilePage.css';

const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const { updateLocation } = useSocket();

  const [nameForm, setNameForm] = useState({ name: user?.name || '' });
  const [locForm, setLocForm] = useState({
    longitude: user?.location?.coordinates?.[0] || '',
    latitude: user?.location?.coordinates?.[1] || '',
    address: user?.location?.address || '',
  });
  const [prefs, setPrefs] = useState({
    weather: user?.notificationPreferences?.weather ?? true,
    traffic: user?.notificationPreferences?.traffic ?? true,
    emergency: user?.notificationPreferences?.emergency ?? true,
    system: user?.notificationPreferences?.system ?? true,
  });

  const [nameStatus, setNameStatus] = useState('');
  const [locStatus, setLocStatus] = useState('');
  const [prefsStatus, setPrefsStatus] = useState('');
  const [locating, setLocating] = useState(false);

  const handleNameSave = async (e) => {
    e.preventDefault();
    setNameStatus('');
    try {
      const res = await userAPI.updateProfile({ name: nameForm.name });
      updateUser(res.data.user);
      setNameStatus('✓ Name updated');
    } catch { setNameStatus('✗ Failed to update name'); }
  };

  const handleLocSave = async (e) => {
    e.preventDefault();
    setLocStatus('');
    const lng = parseFloat(locForm.longitude);
    const lat = parseFloat(locForm.latitude);
    if (isNaN(lng) || isNaN(lat)) { setLocStatus('✗ Invalid coordinates'); return; }
    try {
      const res = await userAPI.updateLocation({ longitude: lng, latitude: lat, address: locForm.address });
      updateUser(res.data.user);
      updateLocation(lng, lat, locForm.address);
      setLocStatus('✓ Location updated');
    } catch { setLocStatus('✗ Failed to update location'); }
  };

  const handleGPS = () => {
    if (!navigator.geolocation) { setLocStatus('✗ Geolocation not supported'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { longitude, latitude } = pos.coords;
        setLocForm(f => ({ ...f, longitude: longitude.toFixed(6), latitude: latitude.toFixed(6) }));
        try {
          const res = await userAPI.updateLocation({ longitude, latitude });
          updateUser(res.data.user);
          updateLocation(longitude, latitude);
          setLocStatus('✓ Location set from GPS');
        } catch { setLocStatus('✗ Failed to save GPS location'); }
        setLocating(false);
      },
      (err) => { setLocStatus(`✗ ${err.message}`); setLocating(false); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handlePrefsSave = async () => {
    setPrefsStatus('');
    try {
      const res = await userAPI.updatePreferences(prefs);
      updateUser(res.data.user);
      setPrefsStatus('✓ Preferences saved');
    } catch { setPrefsStatus('✗ Failed to save preferences'); }
  };

  const hasLocation = user?.location?.coordinates?.some(c => c !== 0);

  return (
    <div className="profile-page fade-in">
      <div className="profile-page__header">
        <h1>My <span className="text-cyan">Profile</span></h1>
        <p className="text-secondary">Manage your account settings and preferences</p>
      </div>

      <div className="profile-page__grid">
        {/* Account info */}
        <div className="card profile-card">
          <div className="profile-card__avatar">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="profile-card__info">
            <div className="profile-card__name">{user?.name}</div>
            <div className="profile-card__email">{user?.email}</div>
            <span className={`badge profile-card__role profile-card__role--${user?.role}`}>
              {user?.role}
            </span>
          </div>
          <div className="profile-card__stats">
            <div className="profile-card__stat">
              <span className="profile-card__stat-label">Member since</span>
              <span className="profile-card__stat-value mono">
                {new Date(user?.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
              </span>
            </div>
            <div className="profile-card__stat">
              <span className="profile-card__stat-label">Location</span>
              <span className={`profile-card__stat-value ${hasLocation ? 'text-green' : 'text-muted'}`}>
                {hasLocation ? '✓ Set' : '✗ Not set'}
              </span>
            </div>
            <div className="profile-card__stat">
              <span className="profile-card__stat-label">Account status</span>
              <span className="profile-card__stat-value text-green">Active</span>
            </div>
          </div>
        </div>

        <div className="profile-page__right">
          {/* Update name */}
          <div className="card profile-section">
            <h3 className="profile-section__title">Display Name</h3>
            <form onSubmit={handleNameSave} className="profile-section__form">
              <input
                value={nameForm.name}
                onChange={e => setNameForm({ name: e.target.value })}
                placeholder="Your full name"
              />
              {nameStatus && (
                <div className={nameStatus.startsWith('✓') ? 'profile-status profile-status--ok' : 'profile-status profile-status--err'}>
                  {nameStatus}
                </div>
              )}
              <button type="submit" className="btn btn-primary btn-sm">Save Name</button>
            </form>
          </div>

          {/* Location */}
          <div className="card profile-section">
            <h3 className="profile-section__title">My Location</h3>
            {hasLocation && (
              <div className="profile-current-loc">
                <span className="text-cyan mono" style={{ fontSize: '0.78rem' }}>
                  {user.location.coordinates[1].toFixed(5)}, {user.location.coordinates[0].toFixed(5)}
                </span>
                {user.location.address && (
                  <span className="text-secondary" style={{ fontSize: '0.82rem' }}>{user.location.address}</span>
                )}
              </div>
            )}
            <button className="btn btn-secondary btn-sm" onClick={handleGPS} disabled={locating} style={{ marginBottom: 12 }}>
              {locating ? '⟳ Detecting...' : '⊕ Detect GPS Location'}
            </button>
            <form onSubmit={handleLocSave} className="profile-section__form">
              <div className="profile-coords-row">
                <input
                  type="number" step="any"
                  value={locForm.longitude}
                  onChange={e => setLocForm(f => ({ ...f, longitude: e.target.value }))}
                  placeholder="Longitude"
                />
                <input
                  type="number" step="any"
                  value={locForm.latitude}
                  onChange={e => setLocForm(f => ({ ...f, latitude: e.target.value }))}
                  placeholder="Latitude"
                />
              </div>
              <input
                value={locForm.address}
                onChange={e => setLocForm(f => ({ ...f, address: e.target.value }))}
                placeholder="Address / City (optional)"
              />
              {locStatus && (
                <div className={locStatus.startsWith('✓') ? 'profile-status profile-status--ok' : 'profile-status profile-status--err'}>
                  {locStatus}
                </div>
              )}
              <button type="submit" className="btn btn-primary btn-sm">Save Location</button>
            </form>
          </div>

          {/* Notification Preferences */}
          <div className="card profile-section">
            <h3 className="profile-section__title">Notification Preferences</h3>
            <p className="text-secondary" style={{ fontSize: '0.85rem', marginBottom: 16 }}>
              Choose which alert types you want to receive.
            </p>
            <div className="profile-prefs">
              {[
                { key: 'weather',   label: 'Weather Alerts',   icon: '🌩', color: 'var(--type-weather)' },
                { key: 'traffic',   label: 'Traffic Alerts',   icon: '🚦', color: 'var(--type-traffic)' },
                { key: 'emergency', label: 'Emergency Alerts', icon: '🚨', color: 'var(--type-emergency)' },
                { key: 'system',    label: 'System Alerts',    icon: '⚙️', color: 'var(--type-system)' },
              ].map(({ key, label, icon, color }) => (
                <div key={key} className="profile-pref-row">
                  <span className="profile-pref-icon">{icon}</span>
                  <span className="profile-pref-label" style={{ color }}>{label}</span>
                  <label className="profile-toggle">
                    <input
                      type="checkbox"
                      checked={prefs[key]}
                      onChange={e => setPrefs(p => ({ ...p, [key]: e.target.checked }))}
                    />
                    <span className="profile-toggle__track">
                      <span className="profile-toggle__thumb" />
                    </span>
                  </label>
                </div>
              ))}
            </div>
            {prefsStatus && (
              <div className={prefsStatus.startsWith('✓') ? 'profile-status profile-status--ok' : 'profile-status profile-status--err'}
                style={{ marginTop: 12 }}>
                {prefsStatus}
              </div>
            )}
            <button className="btn btn-primary btn-sm" onClick={handlePrefsSave} style={{ marginTop: 14 }}>
              Save Preferences
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
