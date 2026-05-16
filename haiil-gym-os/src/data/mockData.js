// Helper to generate members
function genMembers() {
  const names = [
    'Abebe Kebede', 'Sara Tesfaye', 'Dawit Mengistu', 'Kidist Hailu', 'Yonas Bekele',
    'Meron Alemu', 'Nahom Tadesse', 'Tigist Worku', 'Eyob Gebremedhin', 'Helen Desta',
    'Samuel Girma', 'Bethlehem Assefa', 'Robel Tekle', 'Selamawit Belay', 'Bereket Mulugeta',
  ];
  const plans = ['Basic', 'Premium', 'Annual', 'Basic', 'Premium', 'Quarterly Basic', 'Premium', 'Basic', 'Premium', 'Annual', 'Basic', 'Premium', 'Basic', 'Premium', 'Annual'];
  const durations = ['1 Month', '1 Month', '12 Months', '3 Months', '1 Month', '3 Months', '1 Month', '1 Month', '1 Month', '12 Months', '1 Month', '1 Month', '3 Months', '1 Month', '12 Months'];
  const statuses = ['Active','Active','Frozen','Active','Active','Active','Active','Active','Active','Active','Frozen','Active','Active','Active','Active'];
  const checkedIn = [true, false, false, true, true, false, true, false, true, false, false, true, false, true, false];
  const appLinked = [true, true, false, true, false, true, true, false, true, true, false, true, true, false, true];
  const phones = ['+251 911 234567','+251 922 345678','+251 933 456789','+251 944 567890','+251 955 678901','+251 966 789012','+251 977 890123','+251 988 901234','+251 911 012345','+251 922 123456','+251 933 234567','+251 944 345678','+251 955 456789','+251 966 567890','+251 977 678901'];
  const streaks = [14, 3, 0, 22, 8, 0, 5, 1, 30, 12, 0, 7, 2, 18, 10];
  const sessions = [112, 34, 201, 89, 56, 15, 42, 9, 156, 78, 45, 33, 20, 95, 67];
  const visits = [45, 12, 89, 67, 56, 15, 42, 9, 156, 78, 45, 33, 20, 95, 67];
  const joinDates = ['2025-01-15','2025-03-02','2024-11-10','2025-02-20','2025-04-01','2025-06-15','2025-05-10','2025-07-22','2024-12-01','2025-01-30','2024-10-05','2025-08-12','2025-09-01','2025-03-18','2025-04-25'];
  const lastPay = ['2026-05-01','2026-05-10','2026-01-15','2026-05-05','2026-04-28','2026-05-12','2026-05-08','2026-05-14','2026-05-02','2026-04-20','2026-02-10','2026-05-11','2026-05-13','2026-05-03','2026-05-07'];
  const expiries = ['2026-06-01','2026-08-10','2026-02-15','2026-08-05','2026-05-28','2026-08-12','2026-06-08','2026-06-14','2026-06-02','2027-04-20','2026-03-10','2026-06-11','2026-08-13','2026-06-03','2027-04-07'];
  const ages = [28, 24, 34, 30, 27, 22, 31, 19, 35, 29, 38, 26, 23, 32, 25];
  const lastCI = ['Today, 08:30 AM','Yesterday','2 days ago','Today, 07:15 AM','Today, 09:00 AM','3 days ago','Today, 10:20 AM','Last week','Today, 06:45 AM','Yesterday','5 days ago','Today, 11:00 AM','Yesterday','Today, 08:00 AM','2 days ago'];
  const lastWO = ['2026-05-15','2026-05-14','2026-01-10','2026-05-15','2026-05-13','2026-05-11','2026-05-15','2026-05-08','2026-05-15','2026-05-14','2026-02-05','2026-05-15','2026-05-14','2026-05-15','2026-05-13'];
  const hIds = ['HAIIL-U-90421','HAIIL-U-90588',null,'HAIIL-U-90712',null,'HAIIL-U-90801','HAIIL-U-90855',null,'HAIIL-U-90903','HAIIL-U-90944',null,'HAIIL-U-91020','HAIIL-U-91055',null,'HAIIL-U-91100'];

  return names.map((name, i) => ({
    id: `MEM-${String(i + 1).padStart(3, '0')}`,
    name, phone: phones[i], email: `${name.split(' ')[0].toLowerCase()}@mail.com`,
    status: statuses[i], plan: plans[i], planDuration: durations[i], planExpiry: expiries[i],
    joinDate: joinDates[i], age: ages[i], visits: visits[i],
    lastPayment: lastPay[i], checkedIn: checkedIn[i], lastCheckIn: lastCI[i],
    appLinked: appLinked[i], haiilUserId: hIds[i],
    workoutStats: { totalSessions: sessions[i], currentStreak: streaks[i], lastWorkout: lastWO[i] },
  }));
}

export const initialMembers = genMembers();

export const initialEquipment = [
  { id: 'EQ-001', name: 'Treadmill Pro X', category: 'Cardio', status: 'Active', busyStatus: 'Busy', quantity: 3, price: '120,000 ETB', lastMaint: '2 weeks ago', maintenanceLogs: [{ date: '2026-05-01', note: 'Belt replaced', by: 'Admin' }], img: 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=300&q=80', fromDatabase: true },
  { id: 'EQ-002', name: 'Smith Machine', category: 'Strength', status: 'Maintenance', busyStatus: 'Offline', quantity: 1, price: '85,000 ETB', lastMaint: 'Today', maintenanceLogs: [{ date: '2026-05-15', note: 'Cable snapped', by: 'Admin' }, { date: '2026-04-20', note: 'Routine lubrication', by: 'Admin' }], img: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=300&q=80', fromDatabase: true },
  { id: 'EQ-003', name: 'Adjustable Dumbbell (20kg)', category: 'Free Weights', status: 'Active', busyStatus: 'Idle', quantity: 10, price: '8,000 ETB', lastMaint: '1 month ago', maintenanceLogs: [], img: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=300&q=80', fromDatabase: true },
  { id: 'EQ-004', name: 'Lat Pulldown Machine', category: 'Strength', status: 'Active', busyStatus: 'Busy', quantity: 2, price: '95,000 ETB', lastMaint: '3 weeks ago', maintenanceLogs: [{ date: '2026-04-25', note: 'Cable tension adjusted', by: 'Admin' }], img: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=300&q=80', fromDatabase: true },
  { id: 'EQ-005', name: 'Rowing Machine', category: 'Cardio', status: 'Active', busyStatus: 'Idle', quantity: 2, price: '65,000 ETB', lastMaint: '5 days ago', maintenanceLogs: [], img: 'https://images.unsplash.com/photo-1519505907962-0a6cb0167c73?w=300&q=80', fromDatabase: true },
  { id: 'EQ-006', name: 'Bench Press Station', category: 'Strength', status: 'Active', busyStatus: 'Idle', quantity: 3, price: '45,000 ETB', lastMaint: '1 week ago', maintenanceLogs: [{ date: '2026-05-08', note: 'Bolts tightened', by: 'Admin' }], img: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=300&q=80', fromDatabase: true },
  { id: 'EQ-007', name: 'Stationary Bike', category: 'Cardio', status: 'Active', busyStatus: 'Busy', quantity: 5, price: '35,000 ETB', lastMaint: '2 days ago', maintenanceLogs: [], img: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=300&q=80', fromDatabase: true },
];

export const initialLiveLogs = [
  { time: '08:30 AM', member: 'Abebe Kebede', method: 'QR Code (Smart Door)', status: 'Success' },
  { time: '08:15 AM', member: 'Unknown', method: 'QR Code (Smart Door)', status: 'Denied (Expired)' },
  { time: '07:45 AM', member: 'Kidist Hailu', method: 'QR Code (Smart Door)', status: 'Success' },
  { time: '07:30 AM', member: 'Yonas Bekele', method: 'Manual Check-in', status: 'Success' },
  { time: '07:15 AM', member: 'Nahom Tadesse', method: 'QR Code (Smart Door)', status: 'Success' },
  { time: '06:50 AM', member: 'Eyob Gebremedhin', method: 'QR Code (Smart Door)', status: 'Success' },
  { time: '06:45 AM', member: 'Bethlehem Assefa', method: 'Manual Check-in', status: 'Success' },
  { time: '06:30 AM', member: 'Bereket Mulugeta', method: 'QR Code (Smart Door)', status: 'Success' },
];

// 5+ months of transactions
export const initialTransactions = [
  // May 2026
  { id: 'TRX-9010', member: 'Abebe Kebede', phone: '+251 911 234567', amount: 2500, type: 'Premium', duration: '1 Month', date: 'May 15, 2026', month: '2026-05', status: 'Success', method: 'Chapa' },
  { id: 'TRX-9009', member: 'Sara Tesfaye', phone: '+251 922 345678', amount: 150, type: 'Day Pass', duration: '1 Day', date: 'May 14, 2026', month: '2026-05', status: 'Success', method: 'Cash' },
  { id: 'TRX-9008', member: 'Meron Alemu', phone: '+251 966 789012', amount: 4000, type: 'Quarterly Basic', duration: '3 Months', date: 'May 12, 2026', month: '2026-05', status: 'Success', method: 'Chapa' },
  { id: 'TRX-9007', member: 'Bethlehem Assefa', phone: '+251 944 345678', amount: 2500, type: 'Premium', duration: '1 Month', date: 'May 11, 2026', month: '2026-05', status: 'Success', method: 'Cash' },
  { id: 'TRX-9006', member: 'Nahom Tadesse', phone: '+251 977 890123', amount: 2500, type: 'Premium', duration: '1 Month', date: 'May 08, 2026', month: '2026-05', status: 'Success', method: 'Chapa' },
  { id: 'TRX-9005', member: 'Bereket Mulugeta', phone: '+251 977 678901', amount: 20000, type: 'Annual', duration: '12 Months', date: 'May 07, 2026', month: '2026-05', status: 'Success', method: 'Chapa' },
  { id: 'TRX-9004', member: 'Kidist Hailu', phone: '+251 944 567890', amount: 4000, type: 'Quarterly Basic', duration: '3 Months', date: 'May 05, 2026', month: '2026-05', status: 'Success', method: 'Cash' },
  { id: 'TRX-9003', member: 'Selamawit Belay', phone: '+251 966 567890', amount: 2500, type: 'Premium', duration: '1 Month', date: 'May 03, 2026', month: '2026-05', status: 'Success', method: 'Chapa' },
  { id: 'TRX-9002', member: 'Eyob Gebremedhin', phone: '+251 911 012345', amount: 2500, type: 'Premium', duration: '1 Month', date: 'May 02, 2026', month: '2026-05', status: 'Success', method: 'Cash' },
  // April 2026
  { id: 'TRX-8901', member: 'Yonas Bekele', phone: '+251 955 678901', amount: 6000, type: 'Quarterly Basic', duration: '3 Months', date: 'Apr 28, 2026', month: '2026-04', status: 'Success', method: 'Chapa' },
  { id: 'TRX-8900', member: 'Helen Desta', phone: '+251 922 123456', amount: 20000, type: 'Annual', duration: '12 Months', date: 'Apr 20, 2026', month: '2026-04', status: 'Success', method: 'Chapa' },
  { id: 'TRX-8899', member: 'Samuel Girma', phone: '+251 933 234567', amount: 1500, type: 'Basic', duration: '1 Month', date: 'Apr 15, 2026', month: '2026-04', status: 'Success', method: 'Cash' },
  { id: 'TRX-8898', member: 'Robel Tekle', phone: '+251 955 456789', amount: 1500, type: 'Basic', duration: '1 Month', date: 'Apr 10, 2026', month: '2026-04', status: 'Success', method: 'Cash' },
  { id: 'TRX-8897', member: 'Tigist Worku', phone: '+251 988 901234', amount: 1500, type: 'Basic', duration: '1 Month', date: 'Apr 05, 2026', month: '2026-04', status: 'Success', method: 'Chapa' },
  // March 2026
  { id: 'TRX-8800', member: 'Abebe Kebede', phone: '+251 911 234567', amount: 2500, type: 'Premium', duration: '1 Month', date: 'Mar 28, 2026', month: '2026-03', status: 'Success', method: 'Chapa' },
  { id: 'TRX-8799', member: 'Meron Alemu', phone: '+251 966 789012', amount: 1500, type: 'Basic', duration: '1 Month', date: 'Mar 20, 2026', month: '2026-03', status: 'Success', method: 'Cash' },
  { id: 'TRX-8798', member: 'Nahom Tadesse', phone: '+251 977 890123', amount: 2500, type: 'Premium', duration: '1 Month', date: 'Mar 15, 2026', month: '2026-03', status: 'Success', method: 'Chapa' },
  { id: 'TRX-8797', member: 'Kidist Hailu', phone: '+251 944 567890', amount: 2500, type: 'Premium', duration: '1 Month', date: 'Mar 10, 2026', month: '2026-03', status: 'Success', method: 'Cash' },
  { id: 'TRX-8796', member: 'Selamawit Belay', phone: '+251 966 567890', amount: 2500, type: 'Premium', duration: '1 Month', date: 'Mar 05, 2026', month: '2026-03', status: 'Success', method: 'Chapa' },
  // February 2026
  { id: 'TRX-8700', member: 'Eyob Gebremedhin', phone: '+251 911 012345', amount: 2500, type: 'Premium', duration: '1 Month', date: 'Feb 25, 2026', month: '2026-02', status: 'Success', method: 'Cash' },
  { id: 'TRX-8699', member: 'Bethlehem Assefa', phone: '+251 944 345678', amount: 2500, type: 'Premium', duration: '1 Month', date: 'Feb 18, 2026', month: '2026-02', status: 'Success', method: 'Chapa' },
  { id: 'TRX-8698', member: 'Yonas Bekele', phone: '+251 955 678901', amount: 1500, type: 'Basic', duration: '1 Month', date: 'Feb 12, 2026', month: '2026-02', status: 'Success', method: 'Cash' },
  { id: 'TRX-8697', member: 'Robel Tekle', phone: '+251 955 456789', amount: 1500, type: 'Basic', duration: '1 Month', date: 'Feb 05, 2026', month: '2026-02', status: 'Success', method: 'Chapa' },
  // January 2026
  { id: 'TRX-8600', member: 'Abebe Kebede', phone: '+251 911 234567', amount: 2500, type: 'Premium', duration: '1 Month', date: 'Jan 28, 2026', month: '2026-01', status: 'Success', method: 'Cash' },
  { id: 'TRX-8599', member: 'Dawit Mengistu', phone: '+251 933 456789', amount: 12000, type: 'Annual', duration: '12 Months', date: 'Jan 15, 2026', month: '2026-01', status: 'Success', method: 'Chapa' },
  { id: 'TRX-8598', member: 'Sara Tesfaye', phone: '+251 922 345678', amount: 4000, type: 'Quarterly Basic', duration: '3 Months', date: 'Jan 10, 2026', month: '2026-01', status: 'Success', method: 'Cash' },
  { id: 'TRX-8597', member: 'Helen Desta', phone: '+251 922 123456', amount: 2500, type: 'Premium', duration: '1 Month', date: 'Jan 05, 2026', month: '2026-01', status: 'Success', method: 'Chapa' },
  // December 2025
  { id: 'TRX-8500', member: 'Kidist Hailu', phone: '+251 944 567890', amount: 2500, type: 'Premium', duration: '1 Month', date: 'Dec 20, 2025', month: '2025-12', status: 'Success', method: 'Chapa' },
  { id: 'TRX-8499', member: 'Nahom Tadesse', phone: '+251 977 890123', amount: 2500, type: 'Premium', duration: '1 Month', date: 'Dec 15, 2025', month: '2025-12', status: 'Success', method: 'Cash' },
  { id: 'TRX-8498', member: 'Meron Alemu', phone: '+251 966 789012', amount: 1500, type: 'Basic', duration: '1 Month', date: 'Dec 10, 2025', month: '2025-12', status: 'Success', method: 'Chapa' },
];

export const initialSubscriptionPlans = [
  { id: 'PLAN-001', name: 'Basic', price: 1500, currency: 'ETB', duration: '1 Month', features: ['Gym access', 'Locker'], active: true },
  { id: 'PLAN-002', name: 'Premium', price: 2500, currency: 'ETB', duration: '1 Month', features: ['Gym access', 'Locker', 'Group classes', 'Sauna'], active: true },
  { id: 'PLAN-003', name: 'Quarterly Basic', price: 4000, currency: 'ETB', duration: '3 Months', features: ['Gym access', 'Locker', '3-month discount'], active: true },
  { id: 'PLAN-004', name: 'Annual', price: 20000, currency: 'ETB', duration: '12 Months', features: ['All Premium features', 'Priority booking', 'Free towels'], active: true },
];

export const initialGymProfile = {
  name: 'PowerHouse Gym',
  phone: '+251 911 000 000',
  address: 'Bole Road, Next to Friendship, Addis Ababa',
  openingTime: '05:30',
  closingTime: '22:00',
  maxCapacity: 80,
  hubScore: 850,
  haiilPlan: {
    tier: 'Enterprise', price: '4,500 ETB/mo', nextPayment: 'Jun 01, 2026',
    features: ['Unlimited Members', 'Smart Door API Access', 'Push Notifications', '+200 Hub SEO Points'],
  },
  hardware: { smartDoorSerial: 'HAIIL-SD-00412', firmware: 'v2.4.1', status: 'Online', lastPing: '2 mins ago' },
  invoices: [
    { id: 'INV-2025-01', date: 'Jan 01, 2025', amount: '54,000 ETB (Annual)', status: 'Paid' },
    { id: 'INV-2026-01', date: 'Jan 01, 2026', amount: '54,000 ETB (Annual)', status: 'Paid' },
  ],
};

export const initialHqAnnouncements = [
  { id: 'ANN-001', title: 'Smart Door firmware v2.5 rolling out', body: 'New NFC speed improvements. Update auto-applies overnight.', date: '2026-05-14', type: 'update' },
  { id: 'ANN-002', title: 'Scheduled maintenance — May 20', body: 'Haiil cloud briefly unavailable 2:00–3:00 AM EAT.', date: '2026-05-12', type: 'maintenance' },
  { id: 'ANN-003', title: 'New: Member Workout Insights', body: 'View member workout stats in the Members page.', date: '2026-05-10', type: 'feature' },
];

export const initialEquipmentRequests = [
  { id: 'REQ-001', machineName: 'Rogue Echo Bike V3', type: 'Cardio', status: 'Approved', submittedDate: '2026-04-20' },
  { id: 'REQ-002', machineName: 'Precor Leg Press 515', type: 'Strength', status: 'Pending', submittedDate: '2026-05-10' },
  { id: 'REQ-003', machineName: 'Assault AirRunner', type: 'Cardio', status: 'Pending', submittedDate: '2026-05-14' },
];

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
