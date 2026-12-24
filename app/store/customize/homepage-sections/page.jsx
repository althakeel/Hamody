'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Loader2, Save } from 'lucide-react';
import { useAuth } from '@/lib/useAuth';
import { DEFAULT_HOME_SECTION_COPY, normalizeHomeSectionCopy } from '@/lib/homeSectionCopy';

const inputClass = 'h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-slate-400';

const SECTION_LINKS = [
  {
    title: 'Homepage banners',
    detail: 'Hero and lower banners. Each slide has desktop, tablet, mobile, English, and Arabic images.',
    href: '/store/preferences',
  },
  {
    title: 'Bakhoor banner',
    detail: 'Homepage bakhoor story images and text for desktop, tablet, mobile, English, and Arabic.',
    href: '/store/preferences?tab=brands-banner',
  },
  {
    title: 'Featured products',
    detail: 'Top Picks title and subtitle in English and Arabic, plus the products shown.',
    href: '/store/featured-products',
  },
  {
    title: 'Top deals',
    detail: 'Top Deals title in English and Arabic, and the products in that row.',
    href: '/store/customize/top-deals',
  },
  {
    title: 'Collections',
    detail: 'Collection names and images come from Categories. Headings are edited below.',
    href: '/store/categories',
  },
  {
    title: 'Explore more cards',
    detail: 'New Arrivals and Special Offers cards, with desktop, tablet, mobile, English, and Arabic images.',
    href: '/store/customize/explore-more',
  },
  {
    title: 'Banner 2',
    detail: 'Second homepage banner slider, with desktop, tablet, mobile, English, and Arabic images.',
    href: '/store/preferences?tab=banner2',
  },
  {
    title: 'Recommended products',
    detail: 'Choose the products. Headings are edited below.',
    href: '/store/explore-interests',
  },
  {
    title: 'Top brands',
    detail: 'Brand logos and Arabic brand names.',
    href: '/store/brands',
  },
];

const COPY_GROUPS = [
  {
    title: 'Collections headings',
    fields: [
      ['collectionsKicker', 'Kicker'],
      ['collectionsKickerAr', 'Kicker Arabic'],
      ['collectionsTitle', 'Title'],
      ['collectionsTitleAr', 'Title Arabic'],
      ['collectionsDiscover', 'Card link text'],
      ['collectionsDiscoverAr', 'Card link text Arabic'],
    ],
  },
  {
    title: 'Recommended headings',
    fields: [
      ['recommendedEyebrow', 'Eyebrow'],
      ['recommendedEyebrowAr', 'Eyebrow Arabic'],
      ['recommendedTitle', 'Title'],
      ['recommendedTitleAr', 'Title Arabic'],
      ['recommendedSubtitle', 'Subtitle'],
      ['recommendedSubtitleAr', 'Subtitle Arabic'],
    ],
  },
  {
    title: 'Recently viewed headings',
    fields: [
      ['recentEyebrow', 'Eyebrow'],
      ['recentEyebrowAr', 'Eyebrow Arabic'],
      ['recentTitle', 'Title'],
      ['recentTitleAr', 'Title Arabic'],
      ['recentSubtitle', 'Subtitle'],
      ['recentSubtitleAr', 'Subtitle Arabic'],
    ],
  },
];

export default function HomepageSectionsPage() {
  const { getToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copy, setCopy] = useState(() => normalizeHomeSectionCopy(DEFAULT_HOME_SECTION_COPY));

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      const token = await getToken();
      const { data } = await axios.get('/api/store/appearance/sections', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCopy(normalizeHomeSectionCopy(data?.homeSectionCopy));
    } catch (error) {
      console.error(error);
      toast.error('Failed to load homepage section text');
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
      const payload = normalizeHomeSectionCopy(copy);
      await axios.post('/api/store/appearance/sections', {
        homeSectionCopy: payload,
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCopy(payload);
      toast.success('Homepage section text saved');
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Failed to save homepage section text');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div lang="en" dir="ltr" className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href="/store/customize"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft size={16} />
          Back to Customize
        </Link>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Homepage sections</h1>
        <p className="mt-1 text-sm text-slate-500">
          Open the editor for each homepage block. Banner images support mobile, tablet, desktop, English, and Arabic.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {SECTION_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-emerald-300"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900">{item.title}</h2>
              <ArrowRight size={16} className="mt-0.5 shrink-0 text-slate-400" />
            </div>
            <p className="mt-1 text-sm text-slate-500">{item.detail}</p>
          </Link>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-8 text-sm text-slate-500">
          <Loader2 size={16} className="animate-spin" />
          Loading section text…
        </div>
      ) : (
        <div className="space-y-5">
          {COPY_GROUPS.map((group) => (
            <div key={group.title} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900">{group.title}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {group.fields.map(([key, label]) => (
                  <label key={key} className="block space-y-1.5">
                    <span className="text-sm font-semibold text-slate-700">{label}</span>
                    <input
                      className={inputClass}
                      dir={key.endsWith('Ar') ? 'rtl' : 'ltr'}
                      value={copy[key] || ''}
                      onChange={(event) => setCopy((current) => ({ ...current, [key]: event.target.value }))}
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
