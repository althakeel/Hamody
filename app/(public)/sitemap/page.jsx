import { getHtmlSitemapData } from '@/lib/htmlSitemapData';
import SitemapPageView from '@/components/SitemapPageView';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Sitemap | Hamody',
  description:
    'Find the main pages, collections, products, help, and policies on hamody.com.',
};

export default async function SitemapPage() {
  let sections = [];
  let products = { initialLinks: [], total: 0, page: 1, limit: 50, hasMore: false };
  let stats = { categories: 0, brands: 0, products: 0, blogs: 0 };

  try {
    const data = await getHtmlSitemapData();
    sections = data.sections || [];
    products = data.products || products;
    stats = data.stats || stats;
  } catch (error) {
    console.error('[sitemap page]', error);
  }

  return <SitemapPageView sections={sections} products={products} stats={stats} />;
}
