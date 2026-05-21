import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { token, user } = useAuth();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const listenersRef = useRef({});

  const connect = useCallback(() => {
    if (!token || socketRef.current?.connected) return;

    const socket = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000', {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    socket.on('connect', () => {
      setConnected(true);
      console.log('Socket connected:', socket.id);
    });

    socket.on('disconnect', (reason) => {
      setConnected(false);
      console.log('Socket disconnected:', reason);
    });

    socket.on('connect_error', (err) => {
      console.error('Socket connection error:', err.message);
      setConnected(false);
    });

    socket.on('alert', (alertData) => {
      setAlerts(prev => {
        // Deduplicate by alertId
        if (prev.find(a => a.alertId === alertData.alertId)) return prev;
        return [{ ...alertData, receivedAt: new Date() }, ...prev].slice(0, 50);
      });

      // Trigger custom listeners
      Object.values(listenersRef.current).forEach(fn => fn(alertData));

      // Browser notification if permitted
      if (Notification.permission === 'granted') {
        new Notification(`GeoAlert: ${alertData.title || alertData.type}`, {
          body: alertData.message,
          icon: '/logo192.png',
          tag: alertData.alertId,
        });
      }
    });

    socket.on('online_users_count', ({ count }) => setOnlineCount(count));

    socketRef.current = socket;
  }, [token]);

  const disconnect = useCallback(() => {
    socketRef.current?.disconnect();
    socketRef.current = null;
    setConnected(false);
  }, []);

  useEffect(() => {
    if (token && user) {
      connect();
    } else {
      disconnect();
    }
    return () => disconnect();
  }, [token, user, connect, disconnect]);

  const emit = useCallback((event, data) => {
    socketRef.current?.emit(event, data);
  }, []);

  const onAlert = useCallback((key, fn) => {
    listenersRef.current[key] = fn;
    return () => { delete listenersRef.current[key]; };
  }, []);

  const clearAlerts = useCallback(() => setAlerts([]), []);
  const dismissAlert = useCallback((alertId) => {
    setAlerts(prev => prev.filter(a => a.alertId !== alertId));
  }, []);

  const updateLocation = useCallback((longitude, latitude, address) => {
    emit('update_location', { longitude, latitude, address });
  }, [emit]);

  const joinAlertType = useCallback((type) => {
    emit('join_alert_type', type);
  }, [emit]);

  const leaveAlertType = useCallback((type) => {
    emit('leave_alert_type', type);
  }, [emit]);

  const requestNotificationPermission = useCallback(async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      return perm === 'granted';
    }
    return Notification.permission === 'granted';
  }, []);

  return (
    <SocketContext.Provider value={{
      connected,
      alerts,
      onlineCount,
      emit,
      onAlert,
      clearAlerts,
      dismissAlert,
      updateLocation,
      joinAlertType,
      leaveAlertType,
      requestNotificationPermission,
    }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within SocketProvider');
  return ctx;
};
