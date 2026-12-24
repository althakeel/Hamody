import { NextResponse } from 'next/server';
import { listPublicSavedBrands, serializeHomepageBrand } from '@/lib/brandPage';

export async function GET() {
  try {
    const brands = (await listPublicSavedBrands())
      .map((brand) => serializeHomepageBrand(brand))
      .filter(Boolean);
    return NextResponse.json({ brands }, {
      headers: { 'Cache-Control': 'public, s-maxage=180, stale-while-revalidate=600' },
    });
  } catch (error) {
    return NextResponse.json({ error: error?.message || 'Failed to load brands' }, { status: 500 });
  }
}
