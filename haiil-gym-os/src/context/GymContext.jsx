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
    return JSON.parse(raw);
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
  const [equipmentRequests, setEquipmentRequests] = useState(persisted?.equipmentRequests ?? initialEquipmentRequests);
  const [doorState, setDoorState] = useState(persisted?.doorState ?? 'locked');
  const [doorCountdown, setDoorCountdown] = useState(0);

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
    }),
    [members, equipment, liveLogs, transactions, subscriptionPlans, gymProfile, equipmentRequests, doorState]
  );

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
    (id) => {
      updateMembers((prev) =>
        prev.map((m) => {
          if (m.id !== id) return m;
          const isNowCheckedIn = !m.checkedIn;
          if (isNowCheckedIn) {
            addLiveLog({
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              member: m.name, method: 'Manual Check-in', status: 'Success',
            });
          }
          return { ...m, checkedIn: isNowCheckedIn, lastCheckIn: isNowCheckedIn ? 'Just now' : m.lastCheckIn };
        })
      );
    },
    [updateMembers]
  );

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
    (eq) => updateEquipment((prev) => [...prev, eq]),
    [updateEquipment]
  );

  const addMaintenanceLog = useCallback(
    (eqId, log) => {
      updateEquipment((prev) =>
        prev.map((eq) =>
          eq.id === eqId
            ? { ...eq, maintenanceLogs: [log, ...(eq.maintenanceLogs || [])], lastMaint: 'Just now' }
            : eq
        )
      );
    },
    [updateEquipment]
  );

  const toggleEquipmentBusy = useCallback(
    (eqId) => {
      updateEquipment((prev) =>
        prev.map((eq) => {
          if (eq.id !== eqId || eq.status === 'Maintenance') return eq;
          return { ...eq, busyStatus: eq.busyStatus === 'Busy' ? 'Idle' : 'Busy' };
        })
      );
    },
    [updateEquipment]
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
    (trx) => {
      setTransactions((prev) => {
        const next = [trx, ...prev];
        persist(snapshot({ transactions: next }));
        return next;
      });
    },
    [persist, snapshot]
  );

  // --- Subscription Plans ---
  const addPlan = useCallback(
    (plan) => {
      setSubscriptionPlans((prev) => {
        const next = [...prev, plan];
        persist(snapshot({ subscriptionPlans: next }));
        return next;
      });
    },
    [persist, snapshot]
  );

  const updatePlan = useCallback(
    (id, updates) => {
      setSubscriptionPlans((prev) => {
        const next = prev.map((p) => (p.id === id ? { ...p, ...updates } : p));
        persist(snapshot({ subscriptionPlans: next }));
        return next;
      });
    },
    [persist, snapshot]
  );

  const deletePlan = useCallback(
    (id) => {
      setSubscriptionPlans((prev) => {
        const next = prev.filter((p) => p.id !== id);
        persist(snapshot({ subscriptionPlans: next }));
        return next;
      });
    },
    [persist, snapshot]
  );

  // --- Gym Profile ---
  const updateGymProfile = useCallback(
    (updates) => {
      setGymProfile((prev) => {
        const next = { ...prev, ...updates };
        persist(snapshot({ gymProfile: next }));
        return next;
      });
    },
    [persist, snapshot]
  );

  // --- Equipment Requests ---
  const addEquipmentRequest = useCallback(
    (req) => {
      setEquipmentRequests((prev) => {
        const next = [req, ...prev];
        persist(snapshot({ equipmentRequests: next }));
        return next;
      });
    },
    [persist, snapshot]
  );

  // --- Door ---
  const setDoorStatePersisted = useCallback(
    (state) => {
      setDoorState(state);
      persist(snapshot({ doorState: state }));
    },
    [persist, snapshot]
  );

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
    addEquipment, addMaintenanceLog, toggleEquipmentBusy,
    addPlan, updatePlan, deletePlan,
    updateGymProfile, addEquipmentRequest,
    searchIndex, checkedInCount, maintenanceCount, activeMembers,
    gymFullSignal, appLinkedCount, busyEquipmentCount, idleEquipmentCount,
    monthlyRevenue,
  };

  return <GymContext.Provider value={value}>{children}</GymContext.Provider>;
}

export function useGym() {
  const ctx = useContext(GymContext);
  if (!ctx) throw new Error('useGym must be used within GymProvider');
  return ctx;
}
