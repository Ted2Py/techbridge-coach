import { codeOk } from '@/lib/analyze-handler';
import { readVisionConfig } from '@/lib/config';

export const dynamic = 'force-dynamic';

/** Checks the deployment access code (only meaningful on a protected hosted deployment). Returns no data. */
export async function POST(req: Request) {
  const c = readVisionConfig();
  const ok = c.ok && codeOk(req, c);
  return Response.json({ ok }, { status: ok ? 200 : 401, headers: { 'cache-control': 'no-store' } });
}
