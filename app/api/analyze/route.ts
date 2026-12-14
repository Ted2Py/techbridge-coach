import { handleAnalyze } from '@/lib/analyze-handler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  return handleAnalyze(req);
}
