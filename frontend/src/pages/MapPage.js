import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { alertAPI, subscriptionAPI, userAPI } from '../services/api';
import InteractiveMap from '../components/map/InteractiveMap';
import LoadingSpinner from '../components/layout/LoadingSpinner';
import './MapPage.css';

const MapPage = () => {
  const { user, updateUser } = useAuth();
  const { updateLocation } = useSocket();
  const [alerts, setAlerts] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [selectedLoc, setSelectedLoc] = useState(null);
  const [manualLng, setManualLng] = useState('');
  const [manualLat, setManualLat] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const userLocation = user?.location?.coordinates?.[0]
    ? { longitude: user.location.coordinates[0], latitude: user.location.coordinates[1], address: user.location.address }
    : null;

  const fetchMapData = useCallback(async () => {
    try {
      const [alertsRes, subRes] = await Promise.all([
        alertAPI.getAlerts({ limit: 50 }),
        subscriptionAPI.getAll(),
      ]);
      setAlerts(alertsRes.data.alerts || []);
      setSubscriptions(subRes.data.subscriptions || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchMapData(); }, [fetchMapData]);

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      setStatusMsg('Geolocation not supported by your browser.');
      return;
    }
    setLocating(true);
    setStatusMsg('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { longitude, latitude } = pos.coords;
        try {
          const res = await userAPI.updateLocation({ longitude, latitude });
          updateUser(res.data.user);
          updateLocation(longitude, latitude);
          setStatusMsg('✓ Location updated successfully');
        } catch {
          setStatusMsg('Failed to save location.');
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setLocating(false);
        setStatusMsg(`Geolocation error: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const lng = parseFloat(manualLng), lat = parseFloat(manualLat);
    if (isNaN(lng) || isNaN(lat)) { setStatusMsg('Invalid coordinates.'); return; }
    if (lng < -180 || lng > 180 || lat < -90 || lat > 90) { setStatusMsg('Coordinates out of range.'); return; }
    try {
      const res = await userAPI.updateLocation({ longitude: lng, latitude: lat });
      updateUser(res.data.user);
      updateLocation(lng, lat);
      setStatusMsg('✓ Location updated');
    } catch { setStatusMsg('Failed to update location.'); }
  };

  const handleMapClick = async ({ latitude, longitude }) => {
    setSelectedLoc({ latitude, longitude });
    setManualLat(latitude.toFixed(6));
    setManualLng(longitude.toFixed(6));
  };

  if (loading) return <LoadingSpinner size="inline" />;

  return (
    <div className="map-page fade-in">
      <div className="map-page__header">
        <h1>Live <span className="text-cyan">Map</span></h1>
        <p className="text-secondary">Real-time alert visualization and location management</p>
      </div>

      <div className="map-page__layout">
        {/* Map */}
        <div className="map-page__map">
          <InteractiveMap
            userLocation={userLocation}
            alerts={alerts}
            subscriptions={subscriptions}
            onLocationSelect={handleMapClick}
            clickable
            selectedLocation={selectedLoc}
            height="100%"
          />
          <div className="map-page__map-hint">Click on the map to select a location</div>
        </div>

        {/* Sidebar */}
        <div className="map-page__sidebar">
          {/* GPS */}
          <div className="card map-page__control">
            <h3>My Location</h3>
            {userLocation && (
              <div className="map-page__current-loc">
                <span className="text-cyan mono" style={{ fontSize: '0.75rem' }}>
                  {userLocation.latitude.toFixed(5)}, {userLocation.longitude.toFixed(5)}
                </span>
                {userLocation.address && <span className="text-secondary" style={{ fontSize: '0.8rem' }}>{userLocation.address}</span>}
              </div>
            )}
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleGeolocate} disabled={locating}>
              {locating ? '⟳ Locating...' : '⊕ Use My GPS'}
            </button>
          </div>

          {/* Manual entry */}
          <div className="card map-page__control">
            <h3>Manual Coordinates</h3>
            <form onSubmit={handleManualSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input type="number" step="any" placeholder="Longitude (-180 to 180)" value={manualLng} onChange={e => setManualLng(e.target.value)} />
              <input type="number" step="any" placeholder="Latitude (-90 to 90)" value={manualLat} onChange={e => setManualLat(e.target.value)} />
              <button type="submit" className="btn btn-secondary">Set Location</button>
            </form>
          </div>

          {statusMsg && (
            <div className={`map-page__status ${statusMsg.startsWith('✓') ? 'map-page__status--ok' : 'map-page__status--err'}`}>
              {statusMsg}
            </div>
          )}

          {/* Legend */}
          <div className="card map-page__legend">
            <h3>Map Legend</h3>
            <div className="map-page__legend-items">
              <div className="map-page__legend-item"><span style={{ background: '#00d4ff' }} />Your Location</div>
              <div className="map-page__legend-item"><span style={{ background: '#00ff9d' }} />Selected Point</div>
              <div className="map-page__legend-item"><span style={{ background: '#00d4ff', opacity: 0.3, border: '1px dashed #00d4ff' }} />Weather Zone</div>
              <div className="map-page__legend-item"><span style={{ background: '#ffd60a', opacity: 0.3, border: '1px dashed #ffd60a' }} />Traffic Zone</div>
              <div className="map-page__legend-item"><span style={{ background: '#ff3366', opacity: 0.3, border: '1px dashed #ff3366' }} />Emergency Zone</div>
            </div>
          </div>

          {/* Stats */}
          <div className="card">
            <h3>Map Stats</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
              <div className="map-page__stat"><span>Active Alerts</span><span className="text-cyan mono">{alerts.filter(a => a.isActive).length}</span></div>
              <div className="map-page__stat"><span>My Zones</span><span className="text-cyan mono">{subscriptions.length}</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MapPage;
