import NotFoundView from '@/components/NotFoundView';

export const metadata = {
  title: 'Page not found',
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: null,
  },
};

export default function NotFound() {
  return <NotFoundView />;
}
