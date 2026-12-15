import { handleCoach } from '@/lib/coach-handler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  return handleCoach(req);
}
