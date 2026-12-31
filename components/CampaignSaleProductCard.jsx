'use client';

import { usePathname } from 'next/navigation';
import ProductCard from '@/components/ProductCard';

export default function CampaignSaleProductCard({
  product,
  itemListId = 'campaign-sale',
  itemListName = 'Campaign sale',
  itemListIndex = 0,
}) {
  const pathname = usePathname();
  if (!product || typeof product !== 'object') return null;

  const images = Array.isArray(product.images) && product.images.length
    ? product.images
    : (product.image ? [product.image] : []);
  const megaSale = pathname === '/pages/mega-sale' || pathname?.startsWith('/pages/mega-sale/');

  return (
    <ProductCard
      product={{
        ...product,
        _id: product._id || product.id,
        images,
      }}
      itemListId={itemListId}
      itemListName={itemListName}
      itemListIndex={itemListIndex}
      discountTag={megaSale ? 'minus' : 'none'}
      className="h-full"
    />
  );
}
