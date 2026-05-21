import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import Layout from './components/layout/Layout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import MapPage from './pages/MapPage';
import AlertsPage from './pages/AlertsPage';
import SubscriptionsPage from './pages/SubscriptionsPage';
import ProfilePage from './pages/ProfilePage';
import AdminPage from './pages/AdminPage';
import LoadingSpinner from './components/layout/LoadingSpinner';
import './styles/global.css';

const PrivateRoute = ({ children, adminOnly = false }) => {
  const { user, loading, token } = useAuth();
  if (loading) return <LoadingSpinner />;
  if (!token || !user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
};

const PublicRoute = ({ children }) => {
  const { user, loading, token } = useAuth();
  if (loading) return <LoadingSpinner />;
  if (token && user) return <Navigate to="/dashboard" replace />;
  return children;
};

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Navigate to="/dashboard" replace />} />
    <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
    <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
    <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
      <Route path="dashboard" element={<DashboardPage />} />
      <Route path="map" element={<MapPage />} />
      <Route path="alerts" element={<AlertsPage />} />
      <Route path="subscriptions" element={<SubscriptionsPage />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="admin" element={<PrivateRoute adminOnly><AdminPage /></PrivateRoute>} />
    </Route>
    <Route path="*" element={<Navigate to="/dashboard" replace />} />
  </Routes>
);

const App = () => (
  <AuthProvider>
    <SocketProvider>
      <Router>
        <AppRoutes />
      </Router>
    </SocketProvider>
  </AuthProvider>
);

export default App;
