import CampaignLandingPage from '../../c/[slug]/page';
import { loadPublicCampaignPage } from '@/lib/loadPublicCampaignPage';

export const dynamic = 'force-dynamic';

export default async function CustomCampaignLandingPage({ params }) {
  const resolvedParams = await params;
  const slug = String(resolvedParams?.slug || '').trim();
  let initialData = null;
  try {
    initialData = await loadPublicCampaignPage({
      slug,
      prefix: 'pages',
      page: 1,
      limit: 20,
    });
  } catch (error) {
    console.error('[pages campaign SSR]', error);
  }
  return <CampaignLandingPage initialData={initialData} />;
}
