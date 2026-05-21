import React, { useEffect, useRef, useState, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMapEvents, ZoomControl } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default Leaflet icon issue with webpack
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const createCustomIcon = (color, size = 14) => {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:${size}px; height:${size}px; border-radius:50%;
      background:${color}; border:2px solid white;
      box-shadow:0 0 10px ${color};
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

const ALERT_COLORS = {
  weather: '#00d4ff',
  traffic: '#ffd60a',
  emergency: '#ff3366',
  system: '#7c3aed',
};

const SEVERITY_COLORS = {
  low: '#00ff9d',
  medium: '#ffd60a',
  high: '#ff6b35',
  critical: '#ff3366',
};

// Click handler component
const MapClickHandler = ({ onMapClick, enabled }) => {
  useMapEvents({
    click: (e) => {
      if (enabled) onMapClick(e.latlng);
    },
  });
  return null;
};

const InteractiveMap = ({
  center = [20, 78],
  zoom = 5,
  userLocation,
  alerts = [],
  subscriptions = [],
  onLocationSelect,
  clickable = false,
  selectedLocation,
  showRadius = null,
  height = '500px',
}) => {
  const mapRef = useRef(null);

  const handleMapClick = useCallback((latlng) => {
    if (onLocationSelect) {
      onLocationSelect({ latitude: latlng.lat, longitude: latlng.lng });
    }
  }, [onLocationSelect]);

  const mapCenter = userLocation
    ? [userLocation.latitude, userLocation.longitude]
    : center;

  return (
    <div style={{ height, borderRadius: 'var(--radius-lg)', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
      <MapContainer
        center={mapCenter}
        zoom={userLocation ? 13 : zoom}
        style={{ height: '100%', width: '100%' }}
        zoomControl={false}
        ref={mapRef}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; OpenStreetMap contributors'
        />
        <ZoomControl position="bottomright" />

        <MapClickHandler onMapClick={handleMapClick} enabled={clickable} />

        {/* User's current location */}
        {userLocation && (
          <>
            <Marker
              position={[userLocation.latitude, userLocation.longitude]}
              icon={createCustomIcon('#00d4ff', 16)}
            >
              <Popup>
                <div style={{ fontFamily: 'DM Sans', color: '#e8f0fe', background: 'transparent' }}>
                  <strong>📍 Your Location</strong>
                  <br />
                  <small style={{ fontFamily: 'Space Mono', color: '#00d4ff' }}>
                    {userLocation.latitude.toFixed(5)}, {userLocation.longitude.toFixed(5)}
                  </small>
                  {userLocation.address && <div style={{ marginTop: 4 }}>{userLocation.address}</div>}
                </div>
              </Popup>
            </Marker>
            <Circle
              center={[userLocation.latitude, userLocation.longitude]}
              radius={200}
              pathOptions={{ color: '#00d4ff', fillColor: '#00d4ff', fillOpacity: 0.1, weight: 1, dashArray: '4' }}
            />
          </>
        )}

        {/* Selected location (e.g. when picking location for subscription) */}
        {selectedLocation && (
          <>
            <Marker
              position={[selectedLocation.latitude, selectedLocation.longitude]}
              icon={createCustomIcon('#00ff9d', 14)}
            >
              <Popup>
                <div style={{ color: '#e8f0fe' }}>
                  <strong>Selected Location</strong>
                  <br />
                  <small style={{ fontFamily: 'Space Mono', color: '#00ff9d' }}>
                    {selectedLocation.latitude.toFixed(5)}, {selectedLocation.longitude.toFixed(5)}
                  </small>
                </div>
              </Popup>
            </Marker>
            {showRadius && (
              <Circle
                center={[selectedLocation.latitude, selectedLocation.longitude]}
                radius={showRadius}
                pathOptions={{ color: '#00ff9d', fillColor: '#00ff9d', fillOpacity: 0.07, weight: 1.5, dashArray: '6' }}
              />
            )}
          </>
        )}

        {/* Subscriptions */}
        {subscriptions.map((sub) => (
          sub.location?.coordinates && (
            <React.Fragment key={sub._id}>
              <Circle
                center={[sub.location.coordinates[1], sub.location.coordinates[0]]}
                radius={sub.radius}
                pathOptions={{
                  color: ALERT_COLORS[sub.type] || '#00d4ff',
                  fillColor: ALERT_COLORS[sub.type] || '#00d4ff',
                  fillOpacity: 0.05,
                  weight: 1.5,
                  dashArray: '4 4',
                }}
              >
                <Popup>
                  <div style={{ color: '#e8f0fe' }}>
                    <strong>{sub.name || sub.type + ' Alert Zone'}</strong>
                    <br />
                    <small style={{ fontFamily: 'Space Mono', color: ALERT_COLORS[sub.type] }}>
                      Radius: {(sub.radius / 1000).toFixed(1)}km
                    </small>
                  </div>
                </Popup>
              </Circle>
            </React.Fragment>
          )
        ))}

        {/* Alert events */}
        {alerts.map((alert) => (
          alert.location?.coordinates && (
            <React.Fragment key={alert._id}>
              <Marker
                position={[alert.location.coordinates[1], alert.location.coordinates[0]]}
                icon={createCustomIcon(SEVERITY_COLORS[alert.severity] || '#ffd60a', 12)}
              >
                <Popup>
                  <div style={{ color: '#e8f0fe', maxWidth: 200 }}>
                    <strong>{alert.title}</strong>
                    <br />
                    <small style={{ color: ALERT_COLORS[alert.type] }}>{alert.type} • {alert.severity}</small>
                    <p style={{ marginTop: 6, fontSize: '0.8em', color: '#8899bb' }}>{alert.message}</p>
                  </div>
                </Popup>
              </Marker>
              <Circle
                center={[alert.location.coordinates[1], alert.location.coordinates[0]]}
                radius={alert.radius}
                pathOptions={{
                  color: SEVERITY_COLORS[alert.severity] || '#ffd60a',
                  fillColor: SEVERITY_COLORS[alert.severity] || '#ffd60a',
                  fillOpacity: 0.06,
                  weight: 1,
                }}
              />
            </React.Fragment>
          )
        ))}
      </MapContainer>
    </div>
  );
};

export default InteractiveMap;
