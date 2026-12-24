import CheckoutPageUI from './CheckoutPageUI';
import { getCheckoutAlertForStorefront } from '@/lib/checkoutAlertServer';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Checkout | hamody.com',
  description: 'Complete your hamody.com order with UAE delivery on eligible items.',
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const checkoutAlert = await getCheckoutAlertForStorefront();
  return <CheckoutPageUI initialCheckoutAlert={checkoutAlert} />;
}
