import React, { createContext, useState, useContext } from 'react';

const GlobalContext = createContext();

export const useGlobalState = () => useContext(GlobalContext);

export const GlobalProvider = ({ children }) => {
  const [gyms, setGyms] = useState([
    { id: 'GYM-001', name: 'Iron Wolf Fitness', location: 'Bole, Addis Ababa', users: 1240, status: 'active', revenue: 124000, plan: 'Premium', uptime: 99.8 },
    { id: 'GYM-002', name: 'FitZone Addis', location: 'Kazanchis, Addis Ababa', users: 3100, status: 'active', revenue: 310000, plan: 'Premium', uptime: 99.5 },
    { id: 'GYM-003', name: 'Alpha Gym', location: 'CMC, Addis Ababa', users: 850, status: 'active', revenue: 43000, plan: 'Basic', uptime: 98.2 },
    { id: 'GYM-004', name: 'PowerHouse Gym', location: 'Megenagna, Addis Ababa', users: 2200, status: 'active', revenue: 264000, plan: 'Enterprise', uptime: 99.9 },
  ]);

  const [restaurants, setRestaurants] = useState([
    { id: 'REST-01', name: 'NutriKitchen', location: 'Bole', cuisine: 'Healthy', status: 'Active', commission: 15 },
    { id: 'REST-02', name: 'GreenBowl', location: 'Sarbet', cuisine: 'Salads', status: 'Active', commission: 12 },
  ]);

  const [doors, setDoors] = useState([
    { id: 'MAC:AA:BB:CC:01', gym: 'Iron Wolf Fitness', type: 'Main Entrance', battery: 98, status: 'online', lastSync: '2 mins ago' },
    { id: 'MAC:AA:BB:CC:02', gym: 'Iron Wolf Fitness', type: 'VIP Room', battery: 85, status: 'online', lastSync: '5 mins ago' },
    { id: 'MAC:AA:BB:DD:05', gym: 'FitZone Addis', type: 'Main Entrance', battery: 12, status: 'offline', lastSync: '2 days ago' },
  ]);

  const [users, setUsers] = useState([
    { id: 'H-9281', name: 'Tahir Adem', email: 'tahir@haiil.com', appVer: 'v2.1.0', gym: 'Iron Wolf Fitness', status: 'Active', timeSpent: '14h 32m' },
    { id: 'H-9282', name: 'Meron Tsegaye', email: 'meron@haiil.com', appVer: 'v2.1.0', gym: 'FitZone Addis', status: 'Active', timeSpent: '8h 15m' },
    { id: 'H-9283', name: 'Yonas Bekele', email: 'yonas@haiil.com', appVer: 'v1.9.4', gym: 'None', status: 'Suspended', timeSpent: '0h 45m' },
    { id: 'H-9284', name: 'Sara Mengistu', email: 'sara@haiil.com', appVer: 'v2.1.0', gym: 'Alpha Gym', status: 'Active', timeSpent: '22h 10m' },
  ]);

  const [products, setProducts] = useState([
    { id: 'PRD-01', name: 'Whey Protein 2kg', stock: 450, price: 3200.00, sales: 1240, status: 'In Stock' },
    { id: 'PRD-02', name: 'Resistance Bands Set', stock: 12, price: 850.00, sales: 3100, status: 'Low Stock' },
    { id: 'PRD-03', name: 'Gym Duffle Bag', stock: 0, price: 1500.00, sales: 850, status: 'Out of Stock' },
  ]);

  const [outcomes, setOutcomes] = useState([
    { id: 1, date: 'May 6', category: 'servers', description: 'AWS Monthly (EC2 + RDS)', amount: 18500, recurring: true },
    { id: 2, date: 'May 5', category: 'salaries', description: 'May payroll — 12 employees', amount: 156000, recurring: true },
    { id: 3, date: 'May 4', category: 'marketing', description: 'Instagram ad campaign', amount: 8200, recurring: false },
    { id: 4, date: 'May 3', category: 'logistics', description: 'Delivery fleet fuel', amount: 12400, recurring: true },
  ]);

  const [globalAction, setGlobalAction] = useState(null); // { title: '', desc: '', type: 'loading' | 'success' | 'error' | 'form' }

  const executeAction = (title, desc = '', delay = 1500) => {
    setGlobalAction({ title, desc, type: 'loading' });
    setTimeout(() => {
      setGlobalAction({ title: 'Success', desc: `${title} completed successfully.`, type: 'success' });
      setTimeout(() => setGlobalAction(null), 2000);
    }, delay);
  };

  const [contentQueue, setContentQueue] = useState([
    { id: 'CQ-01', type: 'Exercise Video', title: 'Advanced Pushup Tutorial', submitter: 'Tahir Adem', date: 'Today, 10:45 AM' },
    { id: 'CQ-02', type: 'Nutrition Plan', title: 'Keto Bulk 30 Days', submitter: 'Meron Tsegaye', date: 'Yesterday, 4:20 PM' },
    { id: 'CQ-03', type: 'AI Routine', title: 'Hypertrophy Max v2', submitter: 'System', date: 'May 10, 2026' }
  ]);

  return (
    <GlobalContext.Provider value={{
      gyms, setGyms,
      restaurants, setRestaurants,
      doors, setDoors,
      users, setUsers,
      products, setProducts,
      outcomes, setOutcomes,
      contentQueue, setContentQueue,
      globalAction, setGlobalAction,
      executeAction
    }}>
      {children}
    </GlobalContext.Provider>
  );
};
