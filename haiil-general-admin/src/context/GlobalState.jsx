import React, { createContext, useState, useContext } from 'react';

const GlobalContext = createContext();

export const useGlobalState = () => useContext(GlobalContext);

export const GlobalProvider = ({ children }) => {
  const [gyms, setGyms] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [doors, setDoors] = useState([]);
  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [outcomes, setOutcomes] = useState([]);
  const [contentQueue, setContentQueue] = useState([]);

  const [globalAction, setGlobalAction] = useState(null); // { title: '', desc: '', type: 'loading' | 'success' | 'error' | 'form' }

  const executeAction = (title, desc = '', delay = 1500) => {
    setGlobalAction({ title, desc, type: 'loading' });
    setTimeout(() => {
      setGlobalAction({ title: 'Success', desc: `${title} completed successfully.`, type: 'success' });
      setTimeout(() => setGlobalAction(null), 2000);
    }, delay);
  };

  React.useEffect(() => {
    const fetchAdminData = async () => {
      try {
        const gymsRes = await fetch(`${import.meta.env.VITE_API_URL}/admin/gyms`);
        if (gymsRes.ok) {
          const data = await gymsRes.json();
          // Transform if necessary, or just set
          setGyms(data.map(g => ({
             id: g.id,
             name: g.gymName,
             location: g.address || 'Unknown',
             users: 0,
             status: g.hasPaid ? 'active' : 'pending',
             revenue: 0,
             plan: g.subscriptionTier || 'Basic',
             uptime: 100
          })));
        }
        
        // Similarly fetch users when endpoint is available
      } catch (err) {
        console.error('Failed to fetch admin data', err);
      }
    };
    fetchAdminData();
  }, []);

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
