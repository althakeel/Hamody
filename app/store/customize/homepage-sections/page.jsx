'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import toast from 'react-hot-toast';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import { useAuth } from '@/lib/useAuth';
import { DEFAULT_HOME_SECTION_COPY, normalizeHomeSectionCopy } from '@/lib/homeSectionCopy';

const inputClass = 'h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-slate-400';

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
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Homepage text</h1>
        <p className="mt-1 text-sm text-slate-500">
          Edit the headings for collections, recommended products, and recently viewed.
        </p>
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
