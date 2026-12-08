import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { GymProvider } from './context/GymContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Members from './pages/Members';
import Attendance from './pages/Attendance';
import Equipment from './pages/Equipment';
import HaiilHub from './pages/HaiilHub';
import Billing from './pages/Billing';
import Marketing from './pages/Marketing';
import Settings from './pages/Settings';
import GroupPrograms from './pages/GroupPrograms';
import FoodOrders from './pages/FoodOrders';

import Login from './pages/Login';
import Signup from './pages/Signup';
import Payment from './pages/Payment';
import PaymentSuccess from './pages/PaymentSuccess';
import SubscriptionExpired from './pages/SubscriptionExpired';
import TrainerLogin from './pages/TrainerLogin';
import TrainerDashboard from './pages/TrainerDashboard';
import { useGym } from './context/GymContext';
import './index.css';

const AuthGuard = ({ children }) => {
  const { isAuthenticated, hasPaid, gymProfile } = useGym();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  
  // Allow access to payment pages regardless of subscription status
  const paymentPaths = ['/payment', '/payment-success', '/subscription-expired'];
  if (paymentPaths.includes(location.pathname)) {
    return children;
  }

  // First-time signup: hasn't paid at all yet
  if (!hasPaid) {
    return <Navigate to="/payment" replace />;
  }

  // Only check subscription expiry AFTER the real backend data has loaded
  // (gymProfile.name is 'Loading...' until fetchGymCapacity returns)
  const backendLoaded = gymProfile?.name && gymProfile.name !== 'Loading...';
  if (backendLoaded && gymProfile?.haiilPlan?.nextPayment) {
    const dueDate = new Date(gymProfile.haiilPlan.nextPayment);
    const now = new Date();
    if (now > dueDate) {
      return <Navigate to="/subscription-expired" replace />;
    }
  }

  return children;
};

const TrainerAuthGuard = ({ children }) => {
  const isTrainerAuth = localStorage.getItem('trainerAuth') === 'true';
  const location = useLocation();

  if (!isTrainerAuth) {
    return <Navigate to="/trainer/login" state={{ from: location }} replace />;
  }
  return children;
};

function App() {
  return (
    <GymProvider>
    <BrowserRouter basename="/gym-os">
      <Toaster 
        position="top-center" 
        toastOptions={{
          style: {
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-lg)',
            border: '1px solid var(--border-color)',
            fontWeight: 600,
            padding: '16px 24px',
          },
          success: {
            iconTheme: {
              primary: 'var(--success)',
              secondary: 'white',
            },
          },
        }} 
      />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/payment" element={<AuthGuard><Payment /></AuthGuard>} />
        <Route path="/payment-success" element={<AuthGuard><PaymentSuccess /></AuthGuard>} />
        <Route path="/subscription-expired" element={<AuthGuard><SubscriptionExpired /></AuthGuard>} />
        
        {/* Trainer Portal Routes */}
        <Route path="/trainer/login" element={<TrainerLogin />} />
        <Route path="/trainer/dashboard" element={<TrainerAuthGuard><TrainerDashboard /></TrainerAuthGuard>} />
        
        <Route path="/" element={<AuthGuard><Layout /></AuthGuard>}>
          <Route index element={<Dashboard />} />
          <Route path="members" element={<Members />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="billing" element={<Billing />} />
          <Route path="equipment" element={<Equipment />} />
          <Route path="programs" element={<GroupPrograms />} />
          <Route path="food-orders" element={<FoodOrders />} />
          <Route path="marketing" element={<Marketing />} />
          <Route path="haiilhub" element={<HaiilHub />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </GymProvider>
  );
}

export default App;

