/**
 * Attendance helpers shared by Gym OS manual check-in and Smart Door QR scans.
 *
 * A member is checked in when they have ONE successful GymAttendanceLog for
 * the current Addis Ababa calendar day, regardless of which method created it.
 * The old `GymMember.isCheckedIn` flag is kept in sync for capacity widgets but
 * is never the source of truth (it used to survive across days).
 */

export const ADDIS_TIME_ZONE = 'Africa/Addis_Ababa';

export function addisDateStr(offsetDays = 0, baseDate: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ADDIS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(baseDate);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const d = new Date(Date.UTC(Number(map.year), Number(map.month) - 1, Number(map.day)));
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

/** UTC instants that bound an Addis calendar day. */
export function addisDayRange(offsetDays = 0, baseDate: Date = new Date()): { start: Date; end: Date } {
  const day = addisDateStr(offsetDays, baseDate);
  const start = new Date(`${day}T00:00:00.000Z`);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start, end };
}

export function addisTimeLabel(value: Date | string | null | undefined): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: ADDIS_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(value));
}

export function addisDateLabel(value: Date | string | null | undefined): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ADDIS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
}

export async function findTodayCheckIn(
  prisma: any,
  memberId: string,
  baseDate: Date = new Date(),
): Promise<any | null> {
  const { start, end } = addisDayRange(0, baseDate);
  return prisma.gymAttendanceLog.findFirst({
    where: {
      memberId,
      status: 'Success',
      time: { gte: start, lt: end },
    },
    orderBy: { time: 'asc' },
  });
}

export async function getTodayCheckedInMemberIds(
  prisma: any,
  gymId: string,
  baseDate: Date = new Date(),
): Promise<Set<string>> {
  const { start, end } = addisDayRange(0, baseDate);
  const rows = await prisma.gymAttendanceLog.findMany({
    where: { gymId, status: 'Success', time: { gte: start, lt: end } },
    select: { memberId: true },
  });
  return new Set(rows.map((row: any) => row.memberId));
}

/**
 * Records a check-in from either method. Idempotent per member per Addis day:
 * a second scan/click updates nothing except (optionally) the method label and
 * the member's live flag, so the Entry Log never shows duplicates.
 */
export async function recordGymCheckIn(
  prisma: any,
  memberId: string,
  gymId: string,
  method: string,
  baseDate: Date = new Date(),
): Promise<{ created: boolean; alreadyCheckedIn: boolean; method: string; log: any; time: Date }> {
  const existing = await findTodayCheckIn(prisma, memberId, baseDate);
  const now = baseDate instanceof Date ? baseDate : new Date(baseDate);
  let log = existing;
  let created = false;

  if (!existing) {
    log = await prisma.gymAttendanceLog.create({
      data: { memberId, gymId, status: 'Success', method, time: now },
    });
    created = true;
  } else if (existing.method !== method && !String(existing.method).includes(method)) {
    log = await prisma.gymAttendanceLog.update({
      where: { id: existing.id },
      data: { method: `${existing.method} + ${method}` },
    });
  }

  await prisma.gymMember.update({
    where: { id: memberId },
    data: { isCheckedIn: true, lastCheckIn: now },
  });

  return {
    created,
    alreadyCheckedIn: !created,
    method: log?.method || method,
    log,
    time: log?.time || now,
  };
}

/** Clears all members' live flags at the start of a new Addis day. */
export async function resetStaleCheckIns(prisma: any, baseDate: Date = new Date()): Promise<number> {
  const { start } = addisDayRange(0, baseDate);
  const result = await prisma.gymMember.updateMany({
    where: { isCheckedIn: true, lastCheckIn: { lt: start } },
    data: { isCheckedIn: false },
  });
  return result.count;
}
