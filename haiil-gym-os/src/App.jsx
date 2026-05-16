import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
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
import './index.css';

function App() {
  return (
    <GymProvider>
    <BrowserRouter>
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
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="members" element={<Members />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="billing" element={<Billing />} />
          <Route path="equipment" element={<Equipment />} />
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
