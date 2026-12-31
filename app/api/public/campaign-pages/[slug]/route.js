import { NextResponse } from 'next/server';
import { loadPublicCampaignPage } from '@/lib/loadPublicCampaignPage';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    const { slug: rawSlug } = await params;
    const { searchParams } = new URL(request.url);
    const result = await loadPublicCampaignPage({
      slug: rawSlug,
      prefix: searchParams.get('prefix') === 'pages' ? 'pages' : 'c',
      page: searchParams.get('page') || '1',
      limit: searchParams.get('limit') || '20',
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 404 });
    }
    const { ok, status, ...payload } = result;
    return NextResponse.json(payload);
  } catch (error) {
    console.error('[public campaign page GET]', error);
    return NextResponse.json({ error: 'Failed to load page' }, { status: 500 });
  }
}
