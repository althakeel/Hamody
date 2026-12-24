import { NextResponse } from 'next/server';
import {
  CATEGORY_PRODUCTS_PAGE_SIZE,
  getAllActiveCategories,
  getCategoryProducts,
} from '@/lib/categoryPageData';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const categoryId = String(searchParams.get('categoryId') || '').trim();
    if (!categoryId) {
      return NextResponse.json({ error: 'categoryId is required' }, { status: 400 });
    }

    const parsedPage = Number.parseInt(searchParams.get('page') || '1', 10);
    const parsedLimit = Number.parseInt(
      searchParams.get('limit') || String(CATEGORY_PRODUCTS_PAGE_SIZE),
      10,
    );
    const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const limit = Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.min(parsedLimit, CATEGORY_PRODUCTS_PAGE_SIZE)
      : CATEGORY_PRODUCTS_PAGE_SIZE;

    const allCategories = await getAllActiveCategories();
    const result = await getCategoryProducts(categoryId, {
      page,
      limit,
      allCategories,
      sortBy: searchParams.get('sort') || 'newest',
      minPrice: searchParams.get('minPrice'),
      maxPrice: searchParams.get('maxPrice'),
      inStock: searchParams.get('inStock'),
      rating: searchParams.get('rating'),
      categories: searchParams.get('categories'),
    });

    const resultPage = Number(result.page) || page;
    const resultLimit = Number(result.limit) || limit;
    const total = Number(result.total) || 0;
    const totalPages = Math.max(1, Math.ceil(total / resultLimit) || 1);

    return NextResponse.json({
      products: result.products || [],
      total,
      page: resultPage,
      limit: resultLimit,
      totalPages,
      hasMore: resultPage < totalPages,
    }, {
      headers: {
        'Cache-Control': process.env.NODE_ENV === 'production'
          ? 'public, s-maxage=120, stale-while-revalidate=600'
          : 'no-store',
      },
    });
  } catch (error) {
    console.error('[public/category-products]', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to load category products' },
      { status: 500 },
    );
  }
}
