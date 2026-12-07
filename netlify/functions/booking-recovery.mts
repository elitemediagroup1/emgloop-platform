// Scheduled only on the published deploy. The app owns the existing booking confirmation flow.
export default async () => {
  const secret = process.env.BOOKING_RECOVERY_SECRET;
  if (!secret) return;
  const response = await fetch('https://app.emgloop.com/api/booking/recover', {
    method: 'POST',
    headers: { authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(55_000),
  });
  if (!response.ok) throw new Error('Booking recovery request failed.');
};
export const config = { schedule: '* * * * *' };
