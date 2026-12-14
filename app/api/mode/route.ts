import { readVisionConfig } from '@/lib/config';

export const dynamic = 'force-dynamic';

/** Tells the UI which mode the server is in so labels are always truthful. No secrets exposed. */
export async function GET() {
  const c = readVisionConfig();
  return Response.json({ mode: c.ok ? (c.provider === 'fixture' ? 'fixture' : 'live') : 'unavailable' }, { headers: { 'cache-control': 'no-store' } });
}
