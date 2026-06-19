// Empty fallback arrays for production
export const initialMembers = [];
export const initialEquipment = [];
export const initialLiveLogs = [];
export const initialTransactions = [];
export const initialSubscriptionPlans = [];
export const initialEquipmentRequests = [];

export const initialGymProfile = {
  name: 'Loading...',
  phone: 'Loading...',
  address: 'Loading...',
  openingTime: '--:--',
  closingTime: '--:--',
  maxCapacity: 0,
  hubScore: 0,
  haiilPlan: {
    tier: 'Basic', price: '0', nextPayment: 'Dec 01, 2026',
    features: ['Member Management'],
  },
  hardware: { smartDoorSerial: 'Unlinked', firmware: 'N/A', status: 'Offline', lastPing: 'N/A' },
  invoices: [],
};

export const initialHqAnnouncements = [
  { id: 'ANN-001', title: 'Welcome to Gym OS', body: 'Please wait while we sync your facility data...', date: new Date().toISOString().split('T')[0], type: 'feature' },
];

// System equipment reference database (keep this as it's static system data, not gym-specific data)
export const haiilMachineDatabase = [
  { id: 'HM-001', name: 'Treadmill Pro X', category: 'Cardio', img: 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=300&q=80' },
  { id: 'HM-002', name: 'Smith Machine', category: 'Strength', img: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=300&q=80' },
  { id: 'HM-003', name: 'Adjustable Dumbbell (20kg)', category: 'Free Weights', img: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=300&q=80' },
  { id: 'HM-004', name: 'Adjustable Dumbbell (30kg)', category: 'Free Weights', img: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=300&q=80' },
  { id: 'HM-005', name: 'Lat Pulldown Machine', category: 'Strength', img: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=300&q=80' },
  { id: 'HM-006', name: 'Cable Crossover Machine', category: 'Strength', img: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=300&q=80' },
  { id: 'HM-007', name: 'Rowing Machine', category: 'Cardio', img: 'https://images.unsplash.com/photo-1519505907962-0a6cb0167c73?w=300&q=80' },
  { id: 'HM-008', name: 'Stationary Bike', category: 'Cardio', img: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=300&q=80' },
  { id: 'HM-009', name: 'Leg Press Machine', category: 'Strength', img: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=300&q=80' },
  { id: 'HM-010', name: 'Bench Press Station', category: 'Strength', img: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=300&q=80' },
  { id: 'HM-011', name: 'Pull-Up Bar Station', category: 'Bodyweight', img: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=300&q=80' },
  { id: 'HM-012', name: 'Elliptical Trainer', category: 'Cardio', img: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=300&q=80' },
];

export function buildSearchIndex(members, equipment) {
  return [
    ...members.map((m) => ({ id: m.id, name: m.name, type: 'Member', path: '/members' })),
    ...equipment.map((eq) => ({ id: eq.id, name: eq.name, type: 'Equipment', path: '/equipment' })),
  ];
}
