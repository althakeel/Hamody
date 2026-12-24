'use client';

import { useEffect, useState } from 'react';
import { PRODUCT_NAME_MAX_LENGTH } from '@/lib/displayText';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

export default function ExpandableProductName({
  name = '',
  as: Tag = 'h1',
  className = '',
  dir,
}) {
  const { t } = useStorefrontI18n();
  const fullName = String(name || '');
  const chars = Array.from(fullName);
  const tooLong = chars.length > PRODUCT_NAME_MAX_LENGTH;
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(false);
  }, [fullName]);

  const visibleName = !tooLong || expanded
    ? fullName
    : `${chars.slice(0, PRODUCT_NAME_MAX_LENGTH).join('').trimEnd()}…`;

  return (
    <div className="min-w-0">
      <Tag dir={dir} className={className}>
        {visibleName}
      </Tag>
      {tooLong ? (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="mt-1 text-xs font-medium text-gray-500 underline-offset-2 hover:text-gray-800 hover:underline"
        >
          {expanded ? t('product.showLessName') : t('product.showMoreName')}
        </button>
      ) : null}
    </div>
  );
}
