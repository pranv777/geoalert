import { useState, useCallback } from 'react';
import { userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

/**
 * useLocation — handles getting + saving user's geographic location
 */
const useLocation = () => {
  const { updateUser } = useAuth();
  const { updateLocation: socketUpdateLocation } = useSocket();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(null);

  const saveLocation = useCallback(async (longitude, latitude, address = '') => {
    setLoading(true);
    setError(null);
    try {
      const res = await userAPI.updateLocation({ longitude, latitude, address });
      updateUser(res.data.user);
      socketUpdateLocation(longitude, latitude, address);
      setStatus('✓ Location saved');
      return { success: true, user: res.data.user };
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to save location';
      setError(msg);
      return { success: false, error: msg };
    } finally {
      setLoading(false);
    }
  }, [updateUser, socketUpdateLocation]);

  const detectGPS = useCallback(() => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        const msg = 'Geolocation is not supported by your browser';
        setError(msg);
        return resolve({ success: false, error: msg });
      }
      setLoading(true);
      setError(null);
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          const result = await saveLocation(coords.longitude, coords.latitude);
          resolve(result);
        },
        (err) => {
          const msg = `GPS error: ${err.message}`;
          setError(msg);
          setLoading(false);
          resolve({ success: false, error: msg });
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
      );
    });
  }, [saveLocation]);

  const clearStatus = useCallback(() => {
    setError(null);
    setStatus(null);
  }, []);

  return { loading, error, status, saveLocation, detectGPS, clearStatus };
};

export default useLocation;
