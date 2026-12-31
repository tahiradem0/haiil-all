// Shared blank user shape used while profile data loads. Kept separate from
// the legacy mockData module so screens no longer import mock fixtures.
export const EMPTY_USER = {
  id: '',
  name: 'Loading...',
  email: '',
  phone: '',
  gym: {
    name: 'Loading...',
    memberSince: '',
    membershipType: '',
    nextPaymentDate: '',
    monthlyFee: 0,
  },
  stats: {
    streak: 0,
    totalWorkouts: 0,
    attendance: 0,
    level: '',
    weight: 0,
    height: 0,
    sex: '',
    goal: '',
  },
  schedule: { customSplit: {} },
  personal: { age: 0, dateOfBirth: null, avatarColor: '#cccccc' },
};
