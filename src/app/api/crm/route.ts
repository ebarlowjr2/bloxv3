import { NextRequest, NextResponse } from 'next/server';
import { isAuthedRequest } from '@/lib/session';
import { getAttioSummary } from '@/lib/attio';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!(await isAuthedRequest(request))) {
    return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 401 });
  }
  const summary = await getAttioSummary();
  return NextResponse.json({ success: true, crm: summary });
}
