'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import toast from 'react-hot-toast';
import { ArrowLeft, ImageIcon, Loader2, Save } from 'lucide-react';
import { useAuth } from '@/lib/useAuth';
import { uploadStoreImage } from '@/lib/uploadStoreImage';
import { readableUploadUrl } from '@/lib/readableUploadUrl';
import { DEFAULT_HOME_PROMO_CARDS, HOME_PROMO_CARD_PRODUCT_MAX, normalizeHomePromoCards } from '@/lib/homePromoCardsSettings';
import ExploreMoreCardMerchandising from '@/components/store/ExploreMoreCardMerchandising';

const inputClass = 'h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-slate-400';

function Field({ label, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  );
}

function previewSrc(url) {
  return readableUploadUrl(url) || url || '';
}

function sliderSlugFromHref(href) {
  const value = String(href || '').trim();
  const sliderMatch = value.match(/\/slider\/([^/?#]+)/i);
  if (sliderMatch) return decodeURIComponent(sliderMatch[1]).trim().toLowerCase();
  if (value === '/new-arrivals') return 'new-arrivals';
  if (value === '/special-offers') return 'special-offers';
  return '';
}

function findSliderForCard(sliders, card) {
  const slug = sliderSlugFromHref(card?.href);
  const label = String(card?.label || '').trim().toLowerCase();
  return (Array.isArray(sliders) ? sliders : []).find((slider) => {
    const sliderSlug = String(slider?.slug || '').trim().toLowerCase();
    const title = String(slider?.title || '').trim().toLowerCase();
    return (slug && sliderSlug === slug) || (label && title === label);
  }) || null;
}

function expandCategoryIds(categories, selectedIds) {
  const childrenByParent = new Map();
  const walk = (list) => {
    for (const item of Array.isArray(list) ? list : []) {
      const id = String(item?._id || item?.id || '').trim();
      const parentId = String(item?.parentId || '').trim();
      if (id && parentId) {
        const children = childrenByParent.get(parentId) || [];
        if (!children.includes(id)) children.push(id);
        childrenByParent.set(parentId, children);
      }
      if (Array.isArray(item?.children)) walk(item.children);
    }
  };
  walk(categories);
  const result = new Set((selectedIds || []).map((id) => String(id || '').trim()).filter(Boolean));
  const stack = [...result];
  while (stack.length) {
    const current = stack.pop();
    for (const childId of childrenByParent.get(current) || []) {
      if (result.has(childId)) continue;
      result.add(childId);
      stack.push(childId);
    }
  }
  return [...result];
}

async function resolveCardProductIds(card, token, categories) {
  const excluded = new Set(card.excludedProductIds || []);
  if (card.sourceMode === 'manual') {
    return (card.productIds || []).filter((id) => !excluded.has(id)).slice(0, HOME_PROMO_CARD_PRODUCT_MAX);
  }
  if (card.sourceMode === 'latest') {
    const { data } = await axios.get('/api/store/product', {
      params: { manage: 'true', page: 1, limit: HOME_PROMO_CARD_PRODUCT_MAX, sort: 'newest' },
      headers: { Authorization: `Bearer ${token}` },
    });
    return (data?.products || [])
      .map((product) => String(product?._id || '').trim())
      .filter((id) => id && !excluded.has(id))
      .slice(0, HOME_PROMO_CARD_PRODUCT_MAX);
  }
  if (card.sourceMode === 'category' && !(card.categoryIds || []).length) return [];
  if (card.sourceMode === 'brand' && !(card.brands || []).length) return [];
  const { data } = await axios.get('/api/store/product', {
    params: {
      idsOnly: 'true',
      categories: card.sourceMode === 'category' ? expandCategoryIds(categories, card.categoryIds).join(',') : undefined,
      brands: card.sourceMode === 'brand' ? (card.brands || []).join(',') : undefined,
    },
    headers: { Authorization: `Bearer ${token}` },
  });
  return (Array.isArray(data?.productIds) ? data.productIds : [])
    .filter((id) => !excluded.has(id))
    .slice(0, HOME_PROMO_CARD_PRODUCT_MAX);
}

async function syncCardSlider(card, productIds, sliders, token) {
  if (!productIds.length) return sliders;
  const existing = findSliderForCard(sliders, card);
  const headers = { Authorization: `Bearer ${token}` };
  if (existing?._id) {
    await axios.put(`/api/store/category-slider/${existing._id}`, {
      ...existing,
      title: existing.title || card.label,
      titleAr: existing.titleAr || card.labelAr,
      productIds,
      slug: existing.slug || sliderSlugFromHref(card.href),
    }, { headers });
    return sliders;
  }
  const { data } = await axios.post('/api/store/category-slider', {
    title: card.label || 'Explore more',
    titleAr: card.labelAr || '',
    productIds,
    slug: sliderSlugFromHref(card.href) || undefined,
    viewAllEnabled: true,
    viewAllTarget: 'default',
  }, { headers });
  return data?.slider ? [...sliders, data.slider] : sliders;
}

export default function ExploreMoreCardsPage() {
  const { getToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState('');
  const [settings, setSettings] = useState(() => normalizeHomePromoCards(DEFAULT_HOME_PROMO_CARDS));
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [sliders, setSliders] = useState([]);

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      const token = await getToken();
      const headers = { Authorization: `Bearer ${token}` };
      const [appearanceRes, categoriesRes, brandsRes, slidersRes] = await Promise.all([
        axios.get('/api/store/appearance/sections', { headers }),
        axios.get('/api/store/categories', { params: { view: 'picker' }, headers }).catch(() => ({ data: { categories: [] } })),
        axios.get('/api/store/product', { params: { manage: 'true', distinct: 'brands', page: 1 }, headers }).catch(() => ({ data: { brands: [] } })),
        axios.get('/api/store/category-slider', { headers }).catch(() => ({ data: { sliders: [] } })),
      ]);
      const nextSliders = Array.isArray(slidersRes?.data?.sliders) ? slidersRes.data.sliders : [];
      const nextSettings = normalizeHomePromoCards(appearanceRes?.data?.homePromoCards);
      nextSettings.cards = nextSettings.cards.map((card) => {
        if (card.productIds.length) return card;
        const slider = findSliderForCard(nextSliders, card);
        const productIds = Array.isArray(slider?.productIds) ? slider.productIds.map((id) => String(id || '').trim()).filter(Boolean) : [];
        return productIds.length ? { ...card, productIds, sourceMode: card.sourceMode === 'latest' ? 'manual' : card.sourceMode } : card;
      });
      setSettings(nextSettings);
      setCategories(Array.isArray(categoriesRes?.data?.categories) ? categoriesRes.data.categories : []);
      setBrands((Array.isArray(brandsRes?.data?.brands) ? brandsRes.data.brands : []).map((brand) => String(brand || '').trim()).filter(Boolean));
      setSliders(nextSliders);
    } catch (error) {
      console.error(error);
      toast.error('Failed to load Explore more cards');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const updateCard = (id, patch) => {
    setSettings((current) => ({
      ...current,
      cards: current.cards.map((card) => (card.id === id ? { ...card, ...patch } : card)),
    }));
  };

  const uploadCardImage = async (cardId, field, file) => {
    if (!file) return;
    if (!String(file.type || '').startsWith('image/')) {
      toast.error('Choose an image file');
      return;
    }
    try {
      setUploadingKey(`${cardId}:${field}`);
      const token = await getToken();
      const data = await uploadStoreImage(file, { token, type: 'banner' });
      const url = String(data?.url || '').trim();
      if (!url) throw new Error('Upload did not return an image');
      updateCard(cardId, { [field]: url });
      toast.success('Image uploaded. Save to show it on the homepage.');
    } catch (error) {
      toast.error(error?.message || 'Failed to upload image');
    } finally {
      setUploadingKey('');
    }
  };

  const save = async () => {
    try {
      setSaving(true);
      const token = await getToken();
      const payload = normalizeHomePromoCards(settings);
      let nextSliders = sliders;
      for (const card of payload.cards) {
        const productIds = await resolveCardProductIds(card, token, categories);
        card.productIds = productIds;
        nextSliders = await syncCardSlider(card, productIds, nextSliders, token);
      }
      await axios.post('/api/store/appearance/sections', {
        homePromoCards: payload,
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSettings(payload);
      setSliders(nextSliders);
      toast.success('Explore more cards saved');
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Failed to save Explore more cards');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div lang="en" dir="ltr" className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          href="/store/customize"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft size={16} />
          Back to Customize
        </Link>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Explore more cards</h1>
        <p className="mt-1 text-sm text-slate-500">
          Merchandise New Arrivals and Special Offers with products, categories, or brands, and keep the card images and links.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-8 text-sm text-slate-500">
          <Loader2 size={16} className="animate-spin" />
          Loading settings…
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(event) => setSettings((current) => ({ ...current, enabled: event.target.checked }))}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>
                <span className="text-sm font-semibold text-slate-900">Show this section on the homepage</span>
                <span className="mt-0.5 block text-sm text-slate-500">
                  Turn this off to hide the Explore more cards from customers.
                </span>
              </span>
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Section title">
                <input
                  className={inputClass}
                  value={settings.title}
                  onChange={(event) => setSettings((current) => ({ ...current, title: event.target.value }))}
                />
              </Field>
              <Field label="Section title Arabic">
                <input
                  className={inputClass}
                  dir="rtl"
                  value={settings.titleAr}
                  onChange={(event) => setSettings((current) => ({ ...current, titleAr: event.target.value }))}
                />
              </Field>
            </div>
          </div>

          {settings.cards.map((card, index) => (
            <div key={card.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-slate-900">Card {index + 1}</h2>
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={card.enabled}
                    onChange={(event) => updateCard(card.id, { enabled: event.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  Show card
                </label>
              </div>

              {[
                {
                  title: 'English images',
                  hint: 'Desktop is used when tablet or mobile is empty.',
                  slots: [
                    ['image', 'Desktop'],
                    ['tabletImage', 'Tablet'],
                    ['mobileImage', 'Mobile'],
                  ],
                },
                {
                  title: 'Arabic images',
                  hint: 'Used on the Arabic homepage. Empty slots fall back to the English image for that screen.',
                  slots: [
                    ['imageAr', 'Desktop'],
                    ['tabletImageAr', 'Tablet'],
                    ['mobileImageAr', 'Mobile'],
                  ],
                },
              ].map((group) => (
                <div key={group.title} className="space-y-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{group.title}</p>
                    <p className="text-xs text-slate-400">{group.hint}</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {group.slots.map(([field, label]) => {
                      const src = previewSrc(card[field]);
                      const uploading = uploadingKey === `${card.id}:${field}`;
                      return (
                        <div key={field} className="rounded-xl border border-slate-200 p-3">
                          <p className="text-sm font-semibold text-slate-700">{label}</p>
                          <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                            {src ? (
                              <img src={src} alt="" className="aspect-[1.7/1] w-full object-cover" />
                            ) : (
                              <div className="flex aspect-[1.7/1] items-center justify-center text-slate-400">
                                <ImageIcon size={22} />
                              </div>
                            )}
                          </div>
                          <div className="mt-3 flex items-center gap-3">
                            <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                              {uploading ? 'Uploading...' : 'Upload'}
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                disabled={Boolean(uploadingKey)}
                                onChange={(event) => {
                                  const file = event.target.files?.[0];
                                  event.target.value = '';
                                  void uploadCardImage(card.id, field, file);
                                }}
                              />
                            </label>
                            {card[field] && field !== 'image' ? (
                              <button
                                type="button"
                                onClick={() => updateCard(card.id, { [field]: '' })}
                                className="text-xs font-semibold text-red-600"
                              >
                                Remove
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Label">
                  <input
                    className={inputClass}
                    value={card.label}
                    onChange={(event) => updateCard(card.id, { label: event.target.value })}
                  />
                </Field>
                <Field label="Label Arabic">
                  <input
                    className={inputClass}
                    dir="rtl"
                    value={card.labelAr}
                    onChange={(event) => updateCard(card.id, { labelAr: event.target.value })}
                  />
                </Field>
              </div>

              <Field label="Link">
                <input
                  className={inputClass}
                  value={card.href}
                  onChange={(event) => updateCard(card.id, { href: event.target.value })}
                  placeholder="/slider/new-arrivals"
                />
              </Field>

              <ExploreMoreCardMerchandising
                card={card}
                categories={categories}
                brands={brands}
                getToken={getToken}
                onChange={(patch) => updateCard(card.id, patch)}
              />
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
