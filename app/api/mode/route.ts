import { readVisionConfig } from '@/lib/config';
import { contentCounts } from '@/lib/retrieval';

export const dynamic = 'force-dynamic';

/** Tells the UI which mode the server is in so labels are always truthful. Exposes no secrets or model names. */
export async function GET() {
  const c = readVisionConfig();
  return Response.json(
    { mode: c.ok ? c.provider : 'unavailable', needsCode: c.ok && 'accessCode' in c && !!c.accessCode, reason: c.ok ? null : c.message, steps: contentCounts() },
    { headers: { 'cache-control': 'no-store' } },
  );
}
