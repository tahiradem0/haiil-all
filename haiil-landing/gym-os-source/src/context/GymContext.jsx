import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import {
  initialMembers,
  initialEquipment,
  initialLiveLogs,
  initialTransactions,
  initialSubscriptionPlans,
  initialGymProfile,
  initialHqAnnouncements,
  initialEquipmentRequests,
  buildSearchIndex,
} from '../data/mockData';

const STORAGE_KEY = 'haiil-gym-os-state';

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Migration: if user was authenticated but has no adminId, force re-login
    // This cleans up stale state from before the backend integration
    if (parsed.isAuthenticated && !parsed.adminId) {
      parsed.isAuthenticated = false;
      parsed.hasPaid = false;
      parsed.adminId = null;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return null;
  }
}

const GymContext = createContext(null);

export function GymProvider({ children }) {
  const persisted = loadPersistedState();

  const [members, setMembers] = useState(persisted?.members ?? initialMembers);
  const [equipment, setEquipment] = useState(persisted?.equipment ?? initialEquipment);
  const [liveLogs, setLiveLogs] = useState(persisted?.liveLogs ?? initialLiveLogs);
  const [transactions, setTransactions] = useState(persisted?.transactions ?? initialTransactions);
  const [subscriptionPlans, setSubscriptionPlans] = useState(persisted?.subscriptionPlans ?? initialSubscriptionPlans);
  const [gymProfile, setGymProfile] = useState(persisted?.gymProfile ?? initialGymProfile);
  const [hqAnnouncements] = useState(initialHqAnnouncements);
  const [equipmentRequests, setEquipmentRequests] = useState(persisted?.equipmentRequests ?? []);
  const [systemEquipment, setSystemEquipment] = useState([]);
  const [doorState, setDoorState] = useState(persisted?.doorState ?? 'locked');
  const [doorCountdown, setDoorCountdown] = useState(0);

  // Auth & Payment State
  const [isAuthenticated, setIsAuthenticated] = useState(persisted?.isAuthenticated ?? false);
  const [hasPaid, setHasPaid] = useState(persisted?.hasPaid ?? false);
  const [adminId, setAdminId] = useState(persisted?.adminId ?? null);

  const persist = useCallback((next) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch { /* ignore */ }
  }, []);


  const snapshot = useCallback(
    (overrides = {}) => ({
      members: overrides.members ?? members,
      equipment: overrides.equipment ?? equipment,
      liveLogs: overrides.liveLogs ?? liveLogs,
      transactions: overrides.transactions ?? transactions,
      subscriptionPlans: overrides.subscriptionPlans ?? subscriptionPlans,
      gymProfile: overrides.gymProfile ?? gymProfile,
      equipmentRequests: overrides.equipmentRequests ?? equipmentRequests,
      doorState: overrides.doorState ?? doorState,
      isAuthenticated: overrides.isAuthenticated ?? isAuthenticated,
      hasPaid: overrides.hasPaid ?? hasPaid,
      adminId: overrides.adminId ?? adminId,
    }),
    [members, equipment, liveLogs, transactions, subscriptionPlans, gymProfile, equipmentRequests, doorState, isAuthenticated, hasPaid, adminId]
  );

  const fetchRealMembers = useCallback(async () => {
    try {
      const gid = adminId || 'mock-gym-id'; // Fallback if no adminId
      const res = await fetchWithFailover(`/members/gym/${gid}`);
      if (res.ok) {
        const data = await res.json();
        setMembers(data);
      }
    } catch (err) {
      console.error('Failed to fetch real members:', err);
    }
  }, [adminId]);

  const fetchGymCapacity = useCallback(async () => {
    try {
      const gid = adminId || 'mock-gym-id';
      const res = await fetchWithFailover(`/members/gym-profile/${gid}`);
      if (res.ok) {
        const data = await res.json();
        setGymProfile(prev => {
          const updated = { 
            ...prev, 
            maxCapacity: data.maxCapacity, 
            name: data.gymName, 
            phone: data.phone, 
            address: data.address,
            logoUrl: data.logoUrl,
            gallery: data.gallery || [],
            additionalPhones: data.additionalPhones || [],
            additionalEmails: data.additionalEmails || [],
            email: data.email,
            latitude: data.latitude,
            longitude: data.longitude,
            haiilPlan: data.haiilPlan || prev.haiilPlan,
            invoices: data.invoices || []
          };
          persist(snapshot({ gymProfile: updated }));
          return updated;
        });
      }
    } catch (err) {
      console.error('Failed to fetch gym profile:', err);
    }
  }, [adminId]);

  const fetchRealPlans = useCallback(async () => {
    try {
      const gid = adminId || 'mock-gym-id';
      const res = await fetchWithFailover(`/members/plans/${gid}`);
      if (res.ok) {
        const data = await res.json();
        setSubscriptionPlans(data);
      }
    } catch (err) {
      console.error('Failed to fetch real subscription plans:', err);
    }
  }, [adminId]);

  const fetchRealTransactions = useCallback(async () => {
    try {
      const gid = adminId || 'mock-gym-id';
      const res = await fetchWithFailover(`/members/transactions/${gid}`);
      if (res.ok) {
        const data = await res.json();
        setTransactions(data);
      }
    } catch (err) {
      console.error('Failed to fetch real transactions:', err);
    }
  }, [adminId]);

  React.useEffect(() => {
    if (adminId) {
      fetchRealMembers();
      fetchGymCapacity();
      fetchRealPlans();
      fetchRealTransactions();
      fetchAttendanceLogs();
      fetchMembersCheckIn();
      fetchRealEquipment();
      fetchEquipmentRequests();
    }
    fetchSystemEquipment();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminId]);

  // --- Members ---
  const updateMembers = useCallback(
    (updater) => {
      setMembers((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        persist(snapshot({ members: next }));
        return next;
      });
    },
    [persist, snapshot]
  );

  const deleteMember = useCallback(
    (id) => updateMembers((prev) => prev.filter((m) => m.id !== id)),
    [updateMembers]
  );

  const toggleMemberFreeze = useCallback(
    (id) => updateMembers((prev) =>
      prev.map((m) => m.id === id ? { ...m, status: m.status === 'Frozen' ? 'Active' : 'Frozen' } : m)
    ),
    [updateMembers]
  );

  const changeMemberPlan = useCallback(
    (id, plan, planDuration, planExpiry) => {
      updateMembers((prev) =>
        prev.map((m) => m.id === id ? { ...m, plan, planDuration, planExpiry } : m)
      );
    },
    [updateMembers]
  );

  const toggleCheckIn = useCallback(
    async (id) => {
      // Find member
      const member = members.find(m => m.id === id);
      if (!member) return;

      const isNowCheckedIn = !member.checkedIn;
      
      // Update UI optimistically
      updateMembers((prev) =>
        prev.map((m) => {
          if (m.id !== id) return m;
          return { ...m, checkedIn: isNowCheckedIn, lastCheckIn: isNowCheckedIn ? 'Today' : m.lastCheckIn };
        })
      );

      if (isNowCheckedIn) {
        addLiveLog({
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          member: member.name, method: 'Manual Check-in', status: 'Success',
        });
      }

      // Call backend toggle
      try {
        await fetchWithFailover(`/members/${id}/checkin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
      } catch (err) {
        console.error('Failed to toggle check-in on backend:', err);
      }
    },
    [members, updateMembers]
  );

  const fetchAttendanceLogs = useCallback(async () => {
    if (!adminId) return;
    try {
      const res = await fetchWithFailover(`/members/gym/${adminId}/attendance-logs`);
      if (res.ok) {
        const data = await res.json();
        setLiveLogs(data);
      }
    } catch (err) {
      console.error('Failed to fetch attendance logs:', err);
    }
  }, [adminId]);

  const fetchMembersCheckIn = useCallback(async () => {
    if (!adminId) return;
    try {
      const res = await fetchWithFailover(`/members/gym/${adminId}/members-checkin`);
      if (res.ok) {
        const data = await res.json();
        updateMembers((prev) => {
          // Merge check-in state from backend into existing member list
          return prev.map(m => {
            const backend = data.find(b => b.id === m.id);
            if (backend) {
              return { ...m, checkedIn: backend.isCheckedIn, lastCheckIn: backend.lastCheckIn };
            }
            return m;
          });
        });
      }
    } catch (err) {
      console.error('Failed to fetch members check-in:', err);
    }
  }, [adminId, updateMembers]);

  const fetchRealEquipment = useCallback(async () => {
    if (!adminId) return;
    try {
      const res = await fetchWithFailover(`/admin/gym/${adminId}/equipment`);
      if (res.ok) {
        const data = await res.json();
        setEquipment(data);
      }
    } catch (err) {
      console.error('Failed to fetch equipment:', err);
    }
  }, [adminId]);

  const fetchSystemEquipment = useCallback(async () => {
    try {
      const res = await fetchWithFailover(`/admin/system-equipment`);
      if (res.ok) {
        const data = await res.json();
        setSystemEquipment(data);
      }
    } catch (err) {
      console.error('Failed to fetch system equipment:', err);
    }
  }, []);

  const fetchEquipmentRequests = useCallback(async () => {
    if (!adminId) return;
    try {
      const res = await fetchWithFailover(`/admin/gym/${adminId}/equipment-requests`);
      if (res.ok) {
        const data = await res.json();
        setEquipmentRequests(data);
      }
    } catch (err) {
      console.error('Failed to fetch equipment requests:', err);
    }
  }, [adminId]);

  const addMember = useCallback(
    (member) => updateMembers((prev) => [...prev, member]),
    [updateMembers]
  );

  // --- Equipment ---
  const updateEquipment = useCallback(
    (updater) => {
      setEquipment((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        persist(snapshot({ equipment: next }));
        return next;
      });
    },
    [persist, snapshot]
  );

  const addEquipment = useCallback(
    async (eq) => {
      updateEquipment((prev) => [eq, ...prev]);
      if (adminId) {
        try {
          await fetchWithFailover(`/admin/gym/${adminId}/equipment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: eq.name, category: eq.category, quantity: eq.quantity, status: eq.status, price: eq.price, img: eq.img })
          });
          fetchRealEquipment();
        } catch (err) {
          console.error('Failed to add equipment to backend:', err);
        }
      }
    },
    [updateEquipment, adminId, fetchRealEquipment]
  );

  const deleteEquipment = useCallback(
    async (id) => {
      updateEquipment((prev) => prev.filter((eq) => eq.id !== id));
      if (adminId) {
        try {
          await fetchWithFailover(`/admin/equipment/${id}`, { method: 'DELETE' });
          fetchRealEquipment();
        } catch (err) {
          console.error('Failed to delete equipment from backend:', err);
        }
      }
    },
    [updateEquipment, adminId, fetchRealEquipment]
  );

  const addMaintenanceLog = useCallback(
    async (eqId, log) => {
      updateEquipment((prev) =>
        prev.map((eq) =>
          eq.id === eqId
            ? { ...eq, maintenanceLogs: [log, ...(eq.maintenanceLogs || [])], lastMaint: 'Just now' }
            : eq
        )
      );
      if (adminId) {
        try {
          await fetchWithFailover(`/admin/equipment/${eqId}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'Maintenance' })
          });
          fetchRealEquipment();
        } catch (err) {
          console.error('Failed to update maintenance on backend:', err);
        }
      }
    },
    [updateEquipment, adminId, fetchRealEquipment]
  );

  const toggleEquipmentBusy = useCallback(
    async (eqId) => {
      updateEquipment((prev) =>
        prev.map((eq) => {
          if (eq.id !== eqId || eq.status === 'Maintenance') return eq;
          return { ...eq, busyStatus: eq.busyStatus === 'Busy' ? 'Idle' : 'Busy' };
        })
      );
      // NOTE: We don't sync Busy/Idle to backend to avoid spamming the DB for now.
    },
    [updateEquipment]
  );

  const toggleMaintenanceStatus = useCallback(
    async (eqId) => {
      let newStatus = '';
      updateEquipment((prev) =>
        prev.map((eq) => {
          if (eq.id === eqId) {
            newStatus = eq.status === 'Maintenance' ? 'Active' : 'Maintenance';
            return { ...eq, status: newStatus };
          }
          return eq;
        })
      );
      if (adminId) {
        try {
          await fetchWithFailover(`/admin/equipment/${eqId}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
          });
          fetchRealEquipment();
        } catch (err) {
          console.error('Failed to toggle maintenance status on backend:', err);
        }
      }
    },
    [updateEquipment, adminId, fetchRealEquipment]
  );

  // --- Live Logs ---
  const addLiveLog = useCallback(
    (log) => {
      setLiveLogs((prev) => {
        const next = [log, ...prev];
        persist(snapshot({ liveLogs: next }));
        return next;
      });
    },
    [persist, snapshot]
  );

  // --- Transactions ---
  const addTransaction = useCallback(
    async (trxData) => {
      try {
        const res = await fetchWithFailover(`/members/transactions/record`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gymId: adminId || 'mock-gym-id',
            memberName: trxData.member,
            phone: trxData.phone,
            planId: trxData.planId,
            months: Number(trxData.months || 1),
            amount: Number(trxData.amount)
          })
        });
        if (res.ok) {
          fetchRealTransactions();
          fetchRealMembers();
        }
      } catch (err) {
        console.error('Failed to record transaction in database:', err);
      }
    },
    [adminId, fetchRealTransactions, fetchRealMembers]
  );

  // --- Process Manual Payment (Cash) ---
  const processManualPayment = useCallback(
    async (billId) => {
      try {
        const res = await fetchWithFailover(`/members/bills/${billId}/pay`, {
          method: 'POST',
        });
        if (res.ok) {
          fetchRealTransactions();
          fetchRealMembers();
          return true;
        }
        return false;
      } catch (err) {
        console.error('Failed to process manual payment:', err);
        return false;
      }
    },
    [fetchRealTransactions, fetchRealMembers]
  );

  // --- Subscription Plans ---
  const addPlan = useCallback(
    async (plan) => {
      try {
        const gid = adminId || 'mock-gym-id';
        const res = await fetchWithFailover(`/members/plans/add`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ gymId: gid, ...plan })
        });
        if (res.ok) {
          await fetchRealPlans();
          return true;
        }
      } catch (err) {
        console.error('Failed to add plan:', err);
      }
      return false;
    },
    [adminId, fetchRealPlans]
  );

  const updatePlan = useCallback(
    async (id, updates) => {
      try {
        const res = await fetchWithFailover(`/members/plans/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates)
        });
        if (res.ok) {
          await fetchRealPlans();
          return true;
        }
      } catch (err) {
        console.error('Failed to update plan:', err);
      }
      return false;
    },
    [fetchRealPlans]
  );

  const deletePlan = useCallback(
    async (id) => {
      try {
        const res = await fetchWithFailover(`/members/plans/${id}`, {
          method: 'DELETE'
        });
        if (res.ok) {
          await fetchRealPlans();
          return true;
        }
      } catch (err) {
        console.error('Failed to delete plan:', err);
      }
      return false;
    },
    [fetchRealPlans]
  );

  // --- Gym Profile ---
  const updateGymProfile = useCallback(
    async (updates) => {
      // Update locally immediately (optimistic UI)
      setGymProfile((prev) => {
        const next = { ...prev, ...updates };
        persist(snapshot({ gymProfile: next }));
        return next;
      });

      try {
        const gid = adminId || 'mock-gym-id';
        const res = await fetchWithFailover(`/members/gym-profile/${gid}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gymName: updates.name,
            phone: updates.phone,
            address: updates.address,
            maxCapacity: Number(updates.maxCapacity),
            openingTime: updates.openingTime,
            closingTime: updates.closingTime,
            logoUrl: updates.logoUrl,
            gallery: updates.gallery,
            additionalPhones: updates.additionalPhones,
            additionalEmails: updates.additionalEmails,
            latitude: updates.latitude,
            longitude: updates.longitude,
          })
        });
        if (!res.ok) throw new Error('Failed to update gym profile on backend');
        const data = await res.json();
        
        // Sync with verified database response
        setGymProfile((prev) => {
          const synced = {
            ...prev,
            name: data.gymName,
            phone: data.phone,
            address: data.address,
            maxCapacity: data.maxCapacity,
            openingTime: data.openingTime,
            closingTime: data.closingTime,
            logoUrl: data.logoUrl,
            gallery: data.gallery || [],
            latitude: data.latitude,
            longitude: data.longitude,
          };
          persist(snapshot({ gymProfile: synced }));
          return synced;
        });
        return true;
      } catch (err) {
        console.error('Failed to sync gym profile settings with DB:', err);
        return false;
      }
    },
    [adminId, persist, snapshot]
  );

  // --- Equipment Requests ---
  const addEquipmentRequest = useCallback(
    async (req) => {
      if (!adminId) return;
      try {
        await fetchWithFailover(`/admin/gym/${adminId}/equipment-requests`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(req)
        });
        fetchEquipmentRequests();
      } catch (err) {
        console.error('Failed to submit equipment request:', err);
      }
    },
    [adminId, fetchEquipmentRequests]
  );

  // --- Door ---
  const setDoorStatePersisted = useCallback(
    (state) => {
      setDoorState(state);
      persist(snapshot({ doorState: state }));
    },
    [persist, snapshot]
  );

  // --- Auth & Payment Methods ---
  const login = useCallback(async (email, password) => {
    try {
      const res = await fetchWithFailover(`/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      
      if (!res.ok) throw new Error('Login failed');
      const data = await res.json();
      
      localStorage.setItem('haiil_jwt', data.access_token);
      setIsAuthenticated(true);
      setHasPaid(data.admin.hasPaid);
      setAdminId(data.admin.id);
      
      const newGymProfile = { ...gymProfile, name: data.admin.gymName, email: data.admin.email };
      setGymProfile(newGymProfile);
      
      persist(snapshot({ 
        isAuthenticated: true, 
        hasPaid: data.admin.hasPaid, 
        adminId: data.admin.id,
        gymProfile: newGymProfile
      }));
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  }, [persist, snapshot, updateGymProfile]);

  const signup = useCallback(async (details) => {
    try {
      const res = await fetchWithFailover(`/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(details)
      });
      
      if (!res.ok) throw new Error('Signup failed');
      const data = await res.json();
      
      localStorage.setItem('haiil_jwt', data.access_token);
      setIsAuthenticated(true);
      setHasPaid(data.admin.hasPaid);
      setAdminId(data.admin.id);
      
      const newGymProfile = { ...gymProfile, name: data.admin.gymName, email: data.admin.email, phone: details.phone };
      setGymProfile(newGymProfile);
      
      persist(snapshot({ 
        isAuthenticated: true, 
        hasPaid: data.admin.hasPaid, 
        adminId: data.admin.id, 
        gymProfile: newGymProfile 
      }));
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  }, [persist, snapshot, updateGymProfile, gymProfile]);

  const processPayment = useCallback(async (txRef = null) => {
    try {
      if (!adminId) {
        console.error('No adminId found in context when attempting to mark payment as paid!');
        return false;
      }

      // Read the chosen plan from localStorage (set before Chapa redirect or PayPal approve)
      let selectedPlan = null;
      try {
        const stored = localStorage.getItem('haiil_selected_plan');
        if (stored) selectedPlan = JSON.parse(stored);
      } catch (e) { /* ignore parse errors */ }
      
      const endpoint = txRef ? `/auth/verify-payment` : `/auth/mark-paid`;
      const body = txRef ? { adminId, txRef } : { adminId };
      
      // Attach tier and price if we have them
      if (selectedPlan) {
        body.tier = selectedPlan.tier;
        body.price = selectedPlan.price;
      }

      const res = await fetchWithFailover(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      
      const resData = await res.json();
      
      if (!res.ok || !resData.success) {
        console.error('Backend payment update failed:', resData.message || res.status);
        throw new Error(resData.message || 'Payment update failed');
      }

      setHasPaid(true);
      persist(snapshot({ hasPaid: true }));
      setGymProfile(prev => {
        const nextDate = new Date();
        nextDate.setMonth(nextDate.getMonth() + 1);
        const updatedProfile = {
          ...prev,
          haiilPlan: {
            ...prev.haiilPlan,
            nextPayment: nextDate.toISOString().split('T')[0]
          }
        };
        persist(snapshot({ hasPaid: true, gymProfile: updatedProfile }));
        return updatedProfile;
      });
      
      // Clean up localStorage
      localStorage.removeItem('haiil_selected_plan');
      localStorage.removeItem('haiil_chapa_tx_ref');
      
      // Refresh gym profile to get updated haiilPlan from backend
      if (fetchGymCapacity) {
        await fetchGymCapacity();
      }
      
      return true;
    } catch (error) {
      console.error('Payment Error:', error);
      return false;
    }
  }, [persist, snapshot, adminId, fetchGymCapacity]);

  const logout = useCallback(() => {
    setIsAuthenticated(false);
    setHasPaid(false);
    setAdminId(null);
    setGymProfile(initialGymProfile);
    setMembers(initialMembers);
    setEquipment(initialEquipment);
    setTransactions(initialTransactions);
    setSubscriptionPlans(initialSubscriptionPlans);
    setLiveLogs(initialLiveLogs);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('haiil_selected_plan');
  }, []);

  // --- Computed ---
  const searchIndex = useMemo(() => buildSearchIndex(members, equipment), [members, equipment]);
  const checkedInCount = useMemo(() => members.filter((m) => m.checkedIn).length, [members]);
  const maintenanceCount = useMemo(() => equipment.filter((eq) => eq.status === 'Maintenance').length, [equipment]);
  const activeMembers = useMemo(() => members.filter((m) => m.status === 'Active').length, [members]);
  const gymFullSignal = useMemo(() => checkedInCount >= (gymProfile.maxCapacity * 0.9), [checkedInCount, gymProfile.maxCapacity]);
  const appLinkedCount = useMemo(() => members.filter((m) => m.appLinked).length, [members]);
  const busyEquipmentCount = useMemo(() => equipment.filter((eq) => eq.busyStatus === 'Busy').length, [equipment]);
  const idleEquipmentCount = useMemo(() => equipment.filter((eq) => eq.busyStatus === 'Idle').length, [equipment]);

  // Monthly revenue grouped by month
  const monthlyRevenue = useMemo(() => {
    const grouped = {};
    transactions.forEach((t) => {
      if (t.status === 'Success' && t.month) {
        grouped[t.month] = (grouped[t.month] || 0) + (typeof t.amount === 'number' ? t.amount : parseInt(String(t.amount).replace(/[^0-9]/g, ''), 10) || 0);
      }
    });
    return grouped;
  }, [transactions]);

  const value = {
    members, equipment, liveLogs, transactions,
    subscriptionPlans, gymProfile, hqAnnouncements, equipmentRequests,
    doorState, doorCountdown,
    setDoorState: setDoorStatePersisted, setDoorCountdown,
    updateMembers, updateEquipment, setTransactions,
    addLiveLog, addTransaction,
    deleteMember, toggleMemberFreeze, toggleCheckIn, addMember, changeMemberPlan,
    addEquipment, deleteEquipment, addMaintenanceLog, toggleEquipmentBusy, toggleMaintenanceStatus,
    addPlan, updatePlan, deletePlan,
    updateGymProfile, addEquipmentRequest,
    searchIndex, checkedInCount, maintenanceCount, activeMembers,
    gymFullSignal, appLinkedCount, busyEquipmentCount, idleEquipmentCount,
    monthlyRevenue,
    isAuthenticated, hasPaid,
    login, signup, processPayment, processManualPayment, logout,
    fetchRealMembers, fetchGymCapacity, fetchRealPlans, fetchRealTransactions, adminId,
    fetchAttendanceLogs, fetchMembersCheckIn, fetchRealEquipment, fetchSystemEquipment, fetchEquipmentRequests, systemEquipment
  };

  return <GymContext.Provider value={value}>{children}</GymContext.Provider>;
}

export function useGym() {
  const ctx = useContext(GymContext);
  if (!ctx) throw new Error('useGym must be used within GymProvider');
  return ctx;
}


async function fetchWithFailover(endpoint, options = {}) {
  const servers = ['https://haiil-backend-2.onrender.com', 'https://haiil-backend-2.onrender.com'];
  let activeIndex = parseInt(localStorage.getItem('activeServerIndex') || '0');
  for (let i = 0; i < servers.length; i++) {
    const idx = (activeIndex + i) % servers.length;
    try {
      const res = await fetch(servers[idx] + endpoint, options);
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 404)) {
        localStorage.setItem('activeServerIndex', idx.toString());
        return res;
      }
    } catch (e) { console.warn('Server ' + servers[idx] + ' failed'); }
  }
  throw new Error('All servers failed');
}



