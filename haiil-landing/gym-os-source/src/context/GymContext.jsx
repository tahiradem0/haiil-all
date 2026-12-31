import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { fetchWithFailover } from '../utils/api';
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
  // Prevents the expiry guard from using stale localStorage nextPayment before
  // the real gym profile has been fetched from the backend for this session.
  const [profileLoaded, setProfileLoaded] = useState(false);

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
    if (!adminId) return;
    try {
      const res = await fetchWithFailover(`/members/gym/${adminId}`);
      if (res.ok) {
        const data = await res.json();
        setMembers(data);
      }
    } catch (err) {
      console.error('Failed to fetch real members:', err);
    }
  }, [adminId]);

  const fetchGymCapacity = useCallback(async () => {
    if (!adminId) return;
    try {
      const res = await fetchWithFailover(`/members/gym-profile/${adminId}`);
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
        setProfileLoaded(true);
      }
    } catch (err) {
      console.error('Failed to fetch gym profile:', err);
      // Leave profileLoaded false on failure: the guard will not enforce expiry
      // from stale localStorage, which is safer than blocking active subscribers.
    }
  }, [adminId]);

  const fetchRealPlans = useCallback(async () => {
    if (!adminId) return;
    try {
      const res = await fetchWithFailover(`/members/plans/${adminId}`);
      if (res.ok) {
        const data = await res.json();
        setSubscriptionPlans(data);
      }
    } catch (err) {
      console.error('Failed to fetch real subscription plans:', err);
    }
  }, [adminId]);

  const fetchRealTransactions = useCallback(async () => {
    if (!adminId) return;
    try {
      const res = await fetchWithFailover(`/members/transactions/${adminId}`);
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
      fetchSystemEquipment();
    }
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

  // Manual check-in is idempotent per Addis day. The backend is the source of
  // truth so a QR scan at the door and a click here share one attendance row.
  // Keep this after fetchAttendanceLogs: a useCallback dependency list runs
  // at once, so a later const in the same scope would throw before it exists.
  const toggleCheckIn = useCallback(
    async (id) => {
      try {
        const res = await fetchWithFailover(`/members/${id}/checkin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        if (!res.ok) throw new Error(`Check-in failed (${res.status})`);
        await Promise.all([fetchRealMembers(), fetchAttendanceLogs()]);
      } catch (err) {
        console.error('Failed to check in on backend:', err);
      }
    },
    [fetchRealMembers, fetchAttendanceLogs]
  );

  // Manual check-out closes today's visit. The check-in row stays, so the
  // member keeps the attendance day and streak in the user app.
  const checkOutMember = useCallback(
    async (id) => {
      try {
        const res = await fetchWithFailover(`/members/${id}/checkout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        if (!res.ok) throw new Error(`Check-out failed (${res.status})`);
        await Promise.all([fetchRealMembers(), fetchAttendanceLogs()]);
        return true;
      } catch (err) {
        console.error('Failed to check out on backend:', err);
        return false;
      }
    },
    [fetchRealMembers, fetchAttendanceLogs]
  );

  const fetchMembersCheckIn = useCallback(async () => {
    if (fetchRealMembers) await fetchRealMembers();
  }, [fetchRealMembers]);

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
      if (!adminId) return;
      try {
        const res = await fetchWithFailover(`/members/transactions/record`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gymId: adminId,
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
      if (!adminId) return false;
      try {
        const res = await fetchWithFailover(`/members/plans/add`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ gymId: adminId, ...plan })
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

      if (!adminId) return false;
      try {
        const res = await fetchWithFailover(`/members/gym-profile/${adminId}`, {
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
      
      const newGymProfile = {
        ...gymProfile,
        name: data.admin.gymName,
        email: data.admin.email,
        // Don't carry stale expiry forward; fetchGymCapacity loads the real one.
        haiilPlan: { ...(gymProfile?.haiilPlan || {}), nextPayment: null },
      };
      setGymProfile(newGymProfile);
      setProfileLoaded(false);
      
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
      
      const newGymProfile = {
        ...gymProfile,
        name: data.admin.gymName,
        email: data.admin.email,
        phone: details.phone,
        // New signups haven't paid yet; don't reuse a stale expiry from storage.
        haiilPlan: { ...(gymProfile?.haiilPlan || {}), nextPayment: null },
      };
      setGymProfile(newGymProfile);
      setProfileLoaded(false);
      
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

  const activatePaidState = useCallback(async () => {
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

    localStorage.removeItem('haiil_selected_plan');
    localStorage.removeItem('haiil_chapa_tx_ref');

    if (fetchGymCapacity) {
      await fetchGymCapacity();
    }
  }, [persist, snapshot, fetchGymCapacity]);

  const initChapaSubscription = useCallback(async (tier) => {
    if (!adminId) {
      throw new Error('Admin session missing. Please log in again.');
    }
    const returnUrl = `${window.location.origin}${import.meta.env.BASE_URL}payment-success`;
    const res = await fetchWithFailover('/auth/init-chapa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminId, tier, returnUrl }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.checkout_url) {
      throw new Error(data.message || 'Unable to start Chapa checkout.');
    }
    localStorage.setItem('haiil_chapa_tx_ref', data.tx_ref);
    localStorage.setItem('haiil_selected_plan', JSON.stringify({ tier: data.tier || tier, price: data.amount }));
    return data;
  }, [adminId]);

  const verifyPaypalSubscription = useCallback(async (orderId, tier) => {
    try {
      if (!adminId || !orderId) return false;
      const res = await fetchWithFailover('/auth/verify-paypal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminId, orderId, tier }),
      });
      const resData = await res.json().catch(() => ({}));
      if (!res.ok || !resData.success) {
        throw new Error(resData.message || 'PayPal verification failed');
      }
      await activatePaidState();
      return true;
    } catch (error) {
      console.error('PayPal verify Error:', error);
      return false;
    }
  }, [adminId, activatePaidState]);

  const processPayment = useCallback(async (txRef = null) => {
    try {
      if (!adminId || !txRef) {
        console.error('Missing adminId or transaction reference for payment verification.');
        return false;
      }

      let selectedPlan = null;
      try {
        const stored = localStorage.getItem('haiil_selected_plan');
        if (stored) selectedPlan = JSON.parse(stored);
      } catch (e) { /* ignore parse errors */ }

      const res = await fetchWithFailover('/auth/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminId,
          txRef,
          ...(selectedPlan?.tier ? { tier: selectedPlan.tier } : {}),
        })
      });

      const resData = await res.json();
      if (!res.ok || !resData.success) {
        console.error('Backend payment update failed:', resData.message || res.status);
        throw new Error(resData.message || 'Payment verification failed');
      }

      await activatePaidState();
      return true;
    } catch (error) {
      console.error('Payment Error:', error);
      return false;
    }
  }, [adminId, activatePaidState]);

  const logout = useCallback(() => {
    setIsAuthenticated(false);
    setHasPaid(false);
    setAdminId(null);
    setProfileLoaded(false);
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
    deleteMember, toggleMemberFreeze, toggleCheckIn, checkOutMember, addMember, changeMemberPlan,
    addEquipment, deleteEquipment, addMaintenanceLog, toggleEquipmentBusy, toggleMaintenanceStatus,
    addPlan, updatePlan, deletePlan,
    updateGymProfile, addEquipmentRequest,
    searchIndex, checkedInCount, maintenanceCount, activeMembers,
    gymFullSignal, appLinkedCount, busyEquipmentCount, idleEquipmentCount,
    monthlyRevenue,
    isAuthenticated, hasPaid, profileLoaded,
    login, signup, processPayment, initChapaSubscription, verifyPaypalSubscription, processManualPayment, logout,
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



