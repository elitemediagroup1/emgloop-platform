import { timingSafeEqual } from 'node:crypto';
import { prisma, type Prisma } from '@emgloop/database';
import { confirmBookingRequest } from '../../../../booking/confirm-request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: Request) {
  const secret = process.env.BOOKING_RECOVERY_SECRET;
  const authorization = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret ?? ''}`);
  if (!secret || authorization.length !== expected.length || !timingSafeEqual(authorization, expected)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  const where: Prisma.BookingWhereInput = {
    status: 'REQUESTED',
    calendarProvider: 'GOOGLE_BOOKING',
    calendarEventId: { not: null },
    startAt: { gt: now },
    updatedAt: { lt: new Date(+now - 60_000) },
    attributes: { path: ['source'], equals: 'employee-booking-request' },
  };
  const booking = await prisma.booking.findFirst({
    where,
    orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
    select: { id: true, organizationId: true, attributes: true, updatedAt: true },
  });
  if (!booking) return Response.json({ status: 'idle' });
  const claimed = await prisma.booking.updateMany({
    where: { ...where, id: booking.id, updatedAt: booking.updatedAt },
    data: { updatedAt: now },
  });
  if (!claimed.count) return Response.json({ status: 'already-claimed' });

  const attributes = booking.attributes as Prisma.JsonObject;
  if (typeof attributes.profileUserId !== 'string') return Response.json({ status: 'invalid' });
  const result = await confirmBookingRequest({
    organizationId: booking.organizationId, userId: attributes.profileUserId,
  }, booking.id);
  return Response.json({ status: result });
}
