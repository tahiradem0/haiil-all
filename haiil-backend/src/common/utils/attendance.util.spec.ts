import {
  addisDateLabel,
  addisDateStr,
  addisDayRange,
  addisTimeLabel,
  getTodayCheckedInMemberIds,
  recordGymCheckIn,
  resetStaleCheckIns,
} from './attendance.util';

describe('attendance utilities', () => {
  it('maps UTC instants to the Addis calendar day', () => {
    // 22:30 UTC is 01:30 the next day in Addis (UTC+3).
    expect(addisDateStr(0, new Date('2026-12-10T22:30:00.000Z'))).toBe('2026-12-11');
    expect(addisDateStr(-1, new Date('2026-12-10T22:30:00.000Z'))).toBe('2026-12-10');
    expect(addisDateLabel('2026-12-10T22:30:00.000Z')).toBe('2026-12-11');
    expect(addisTimeLabel('2026-12-10T22:30:00.000Z')).toBe('01:30 AM');
  });

  it('builds a 24h UTC range for an Addis day', () => {
    const { start, end } = addisDayRange(0, new Date('2026-12-11T12:00:00.000Z'));
    expect(start.toISOString()).toBe('2026-12-11T00:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-12T00:00:00.000Z');
  });

  it('records one check-in per member per Addis day across both methods', async () => {
    const stored: any = null;
    const logs: any[] = [];
    const prisma: any = {
      gymAttendanceLog: {
        findFirst: jest.fn(async () => logs[0] || null),
        create: jest.fn(async ({ data }: any) => {
          const log = { id: 'log-1', ...data };
          logs.push(log);
          return log;
        }),
        update: jest.fn(async ({ data }: any) => {
          logs[0] = { ...logs[0], ...data };
          return logs[0];
        }),
        findMany: jest.fn(async () => logs.map((l) => ({ memberId: l.memberId }))),
      },
      gymMember: { update: jest.fn(async () => ({})) },
      $queryRawUnsafe: jest.fn(async () => []),
    };

    const base = new Date('2026-12-11T08:00:00.000Z');
    const first = await recordGymCheckIn(prisma, 'm1', 'g1', 'Smart Door', base);
    const second = await recordGymCheckIn(prisma, 'm1', 'g1', 'Manual Check-in', base);

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.alreadyCheckedIn).toBe(true);
    expect(prisma.gymAttendanceLog.create).toHaveBeenCalledTimes(1);
    expect(logs).toHaveLength(1);
    expect(logs[0].method).toBe('Smart Door + Manual Check-in');

    const ids = await getTodayCheckedInMemberIds(prisma, 'g1', base);
    expect(Array.from(ids)).toEqual(['m1']);
    expect(stored).toBeNull();
  });

  it('clears stale flags but keeps today’s check-ins', async () => {
    const prisma: any = {
      gymMember: { updateMany: jest.fn(async () => ({ count: 3 })) },
    };
    const base = new Date('2026-12-11T12:00:00.000Z');
    expect(await resetStaleCheckIns(prisma, base)).toBe(3);
    const call = prisma.gymMember.updateMany.mock.calls[0][0];
    expect(call.data).toEqual({ isCheckedIn: false });
    expect(call.where.lastCheckIn.lt.toISOString()).toBe('2026-12-11T00:00:00.000Z');
  });
});
