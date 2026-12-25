'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import toast from 'react-hot-toast';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import { useAuth } from '@/lib/useAuth';
import BrandsBannerCatalogSettings from '@/components/store/preferences/BrandsBannerCatalogSettings';
import { BRANDS_BANNER_PRODUCT_MAX, clampFeaturedColumns, clampFeaturedRows } from '@/lib/featuredProductLimit';

function idList(value, limit) {
  return Array.from(new Set(
    (Array.isArray(value) ? value : [])
      .map((id) => String(id || '').trim())
      .filter((id) => /^[a-fA-F0-9]{24}$/.test(id)),
  )).slice(0, limit);
}

export default function BestPicksCustomizePage() {
  const { getToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState([]);
  const [loadedShowcase, setLoadedShowcase] = useState({});
  const [categoryIds, setCategoryIds] = useState([]);
  const [productIds, setProductIds] = useState([]);
  const [productsTitle, setProductsTitle] = useState('Best Picks!');
  const [productsTitleAr, setProductsTitleAr] = useState('');
  const [productColumns, setProductColumns] = useState(6);
  const [productRows, setProductRows] = useState(3);

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      const token = await getToken();
      const [{ data }, categoriesRes] = await Promise.all([
        axios.get('/api/store/preferences/shop-showcase', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios.get('/api/store/categories', {
          params: { view: 'picker' },
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => ({ data: { categories: [] } })),
      ]);
      const showcase = data?.shopShowcase || {};
      setLoadedShowcase(showcase);
      setCategoryIds(idList(showcase.brandsBannerCategoryIds, 40));
      setProductIds(idList(showcase.brandsBannerProductIds, BRANDS_BANNER_PRODUCT_MAX));
      setProductsTitle(String(showcase.brandsBannerProductsTitle || 'Best Picks!'));
      setProductsTitleAr(String(showcase.brandsBannerProductsTitleAr || ''));
      setProductColumns(clampFeaturedColumns(showcase.brandsBannerColumns, 6));
      setProductRows(clampFeaturedRows(showcase.brandsBannerRows, 3));
      setCategories(Array.isArray(categoriesRes?.data?.categories) ? categoriesRes.data.categories : []);
    } catch (error) {
      console.error(error);
      toast.error('Failed to load Best Picks');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const save = async () => {
    try {
      setSaving(true);
      const token = await getToken();
      const response = await axios.put('/api/store/preferences/shop-showcase', {
        ...loadedShowcase,
        brandsBannerCategoryIds: idList(categoryIds, 40),
        brandsBannerProductIds: idList(productIds, BRANDS_BANNER_PRODUCT_MAX),
        brandsBannerProductsTitle: String(productsTitle || '').trim().slice(0, 80),
        brandsBannerProductsTitleAr: String(productsTitleAr || '').trim().slice(0, 80),
        brandsBannerColumns: clampFeaturedColumns(productColumns, 6),
        brandsBannerRows: clampFeaturedRows(productRows, 3),
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setLoadedShowcase(response.data?.shopShowcase || loadedShowcase);
      toast.success('Best Picks saved');
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Failed to save Best Picks');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div lang="en" dir="ltr" className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/store/customize"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft size={16} />
            Back to Customize
          </Link>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">Best Picks</h1>
          <p className="mt-1 text-sm text-slate-500">
            Change the homepage Best Picks title in English and Arabic, then choose the categories and products in that row.
          </p>
        </div>
        <button
          type="button"
          onClick={save}
          disabled={saving || loading}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          Save
        </button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-8 text-sm text-slate-500">
          <Loader2 size={16} className="animate-spin" />
          Loading Best Picks…
        </div>
      ) : (
        <BrandsBannerCatalogSettings
          categories={categories}
          categoryIds={categoryIds}
          productIds={productIds}
          productsTitle={productsTitle}
          productsTitleAr={productsTitleAr}
          columns={productColumns}
          rows={productRows}
          getToken={getToken}
          onChange={(next) => {
            if (Object.prototype.hasOwnProperty.call(next, 'categoryIds')) setCategoryIds(next.categoryIds);
            if (Object.prototype.hasOwnProperty.call(next, 'productIds')) setProductIds(next.productIds);
            if (typeof next.productsTitle === 'string') setProductsTitle(next.productsTitle);
            if (typeof next.productsTitleAr === 'string') setProductsTitleAr(next.productsTitleAr);
            if (next.productColumns != null) setProductColumns(next.productColumns);
            if (next.productRows != null) setProductRows(next.productRows);
          }}
        />
      )}
    </div>
  );
}
