import {
  addisDateLabel,
  addisDateStr,
  addisDayRange,
  addisTimeLabel,
  CHECKOUT_STATUS,
  getTodayCheckedInMemberIds,
  recordGymCheckIn,
  recordGymCheckOut,
  resetStaleCheckIns,
} from './attendance.util';

/** Small in-memory stand-in for the GymAttendanceLog table. */
function buildPrismaStub() {
  const logs: any[] = [];
  const prisma: any = {
    gymAttendanceLog: {
      findMany: jest.fn(async ({ where }: any = {}) => {
        const rows = where?.memberId
          ? logs.filter((log) => log.memberId === where.memberId)
          : logs;
        return [...rows].sort((a, b) => a.time.getTime() - b.time.getTime());
      }),
      findFirst: jest.fn(async () => logs[0] || null),
      create: jest.fn(async ({ data }: any) => {
        const log = { id: `log-${logs.length + 1}`, ...data };
        logs.push(log);
        return log;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const index = logs.findIndex((log) => log.id === where.id);
        logs[index] = { ...logs[index], ...data };
        return logs[index];
      }),
    },
    gymMember: { update: jest.fn(async () => ({})) },
  };
  return { prisma, logs };
}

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
    const { prisma, logs } = buildPrismaStub();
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
  });

  it('closes the visit on check-out and keeps the attendance day', async () => {
    const { prisma, logs } = buildPrismaStub();
    const checkInAt = new Date('2026-12-11T06:00:00.000Z');
    const checkOutAt = new Date('2026-12-11T09:30:00.000Z');
    const backAt = new Date('2026-12-11T13:00:00.000Z');

    await recordGymCheckIn(prisma, 'm1', 'g1', 'Manual Check-in', checkInAt);
    const out = await recordGymCheckOut(prisma, 'm1', 'g1', 'Manual Check-out', checkOutAt);

    expect(out.checkedOut).toBe(true);
    expect(out.checkInTime).toEqual(checkInAt);
    // The check-in row stays, so attendance and streak stay counted.
    expect(logs).toHaveLength(2);
    expect(logs[1].status).toBe(CHECKOUT_STATUS);
    expect(await getTodayCheckedInMemberIds(prisma, 'g1', checkOutAt)).toEqual(new Set());

    const secondOut = await recordGymCheckOut(prisma, 'm1', 'g1', 'Manual Check-out', checkOutAt);
    expect(secondOut.checkedOut).toBe(false);
    expect(secondOut.reason).toBe('already-checked-out');
    expect(logs).toHaveLength(2);

    // Coming back the same day opens a new visit and keeps one attendance day.
    const back = await recordGymCheckIn(prisma, 'm1', 'g1', 'Manual Check-in', backAt);
    expect(back.created).toBe(true);
    expect(Array.from(await getTodayCheckedInMemberIds(prisma, 'g1', backAt))).toEqual(['m1']);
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
