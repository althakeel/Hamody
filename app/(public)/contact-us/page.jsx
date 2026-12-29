'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  HAMODY_CUSTOMER_SUPPORT_PHONE,
  HAMODY_CUSTOMER_SUPPORT_TEL,
  HAMODY_SUPPORT_EMAIL,
  formatCustomerSupportPhoneDisplay,
} from '@/lib/storeContact';
import {
  HAMODY_LEGAL_NAME,
  HAMODY_LEGAL_NAME_AR,
  HAMODY_TRADE_LICENSE_NO,
  HAMODY_SUPPORT_HOURS_EN,
  HAMODY_SUPPORT_HOURS_AR,
  getRegisteredOfficeSingleLine,
  getFulfilmentAddressSingleLine,
} from '@/lib/businessIdentity';
import Link from 'next/link';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const fieldClass =
  'w-full rounded-xl border border-[#E2E7E8] bg-[#F8FAFA] px-4 py-2.5 text-sm text-[#05090D] placeholder:text-[#879198]/45 focus:border-[#C8F404] focus:outline-none focus:ring-2 focus:ring-[#C8F404]/25 transition';

const TOPIC_VALUES = ['Question', 'Complaint', 'Return Request', 'Order Issue', 'Other'];

function TopicSelect({ value, onChange, options, isArabic }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const selected = options.find((option) => option.value === value) || options[0];

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className={`${fieldClass} flex items-center justify-between gap-3 text-start`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{selected?.label}</span>
        <span aria-hidden="true" className="text-xs text-[#5E6870]">{open ? '▴' : '▾'}</span>
      </button>
      {open ? (
        <ul
          role="listbox"
          dir={isArabic ? 'rtl' : 'ltr'}
          className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-[#E7D7B8] bg-white py-1 shadow-[0_12px_28px_rgba(120,90,40,0.12)]"
        >
          {options.map((option) => {
            const active = option.value === value;
            return (
              <li key={option.value} role="option" aria-selected={active}>
                <button
                  type="button"
                  className={`block w-full px-4 py-2.5 text-start text-sm ${
                    active ? 'bg-[#F8F1DE] font-semibold text-[#05090D]' : 'text-[#05090D] hover:bg-[#FBF7F0]'
                  }`}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                >
                  {option.label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export default function ContactUs() {
  const searchParams = useSearchParams();
  const { t, isArabic } = useStorefrontI18n();
  const [form, setForm] = useState({ name: '', email: '', topic: 'Question', orderNumber: '', message: '' });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const hours = isArabic ? HAMODY_SUPPORT_HOURS_AR : HAMODY_SUPPORT_HOURS_EN;
  const legalName = isArabic ? HAMODY_LEGAL_NAME_AR : HAMODY_LEGAL_NAME;
  const office = isArabic ? 'دبي، الإمارات العربية المتحدة' : getRegisteredOfficeSingleLine();
  const fulfilment = isArabic
    ? 'المستودع رقم 1، شارع 18 مليحة، المنطقة الصناعية، الشارقة، الإمارات العربية المتحدة'
    : getFulfilmentAddressSingleLine();
  const topicOptions = [
    { value: 'Question', label: t('contact.topicQuestion') },
    { value: 'Complaint', label: t('contact.topicComplaint') },
    { value: 'Return Request', label: t('contact.topicReturn') },
    { value: 'Order Issue', label: t('contact.topicOrder') },
    { value: 'Other', label: t('contact.topicOther') },
  ];

  useEffect(() => {
    try {
      const draftRaw = sessionStorage.getItem('productReportDraft');
      if (draftRaw) {
        const draft = JSON.parse(draftRaw);
        const composedMessage = [
          draft?.subject ? `Subject: ${draft.subject}` : '',
          draft?.message || '',
        ].filter(Boolean).join('\n\n');

        setForm((prev) => ({
          ...prev,
          message: composedMessage || prev.message,
        }));
        sessionStorage.removeItem('productReportDraft');
        return;
      }
    } catch {
      // ignore malformed draft
    }

    const subject = searchParams.get('subject');
    const message = searchParams.get('message');
    if (!subject && !message) return;

    setForm((prev) => ({
      ...prev,
      message: [
        subject ? `Subject: ${subject}` : '',
        message || prev.message,
      ].filter(Boolean).join('\n\n'),
    }));
  }, [searchParams]);

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          topic: TOPIC_VALUES.includes(form.topic) ? form.topic : 'Question',
          orderNumber: form.orderNumber,
          message: form.message,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(t('contact.sendError'));
      }
      setSubmitted(true);
    } catch (error) {
      setSubmitError(error?.message || t('contact.sendError'));
    } finally {
      setSubmitting(false);
    }
  };

  const infoCards = [
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81a19.79 19.79 0 01-3.07-8.7A2 2 0 012.18 1h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 8.15a16 16 0 006.94 6.94l1.52-1.52a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/>
        </svg>
      ),
      label: t('contact.support'),
      value: formatCustomerSupportPhoneDisplay(HAMODY_CUSTOMER_SUPPORT_PHONE),
      ltr: true,
      href: HAMODY_CUSTOMER_SUPPORT_TEL,
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>
        </svg>
      ),
      label: t('contact.emailUs'),
      value: HAMODY_SUPPORT_EMAIL,
      href: null,
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
        </svg>
      ),
      label: t('contact.hours'),
      value: hours,
      href: null,
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <path d="M12 22s-8-4.5-8-11.8A8 8 0 0112 2a8 8 0 018 8.2c0 7.3-8 11.8-8 11.8z"/><circle cx="12" cy="10" r="3"/>
        </svg>
      ),
      label: t('contact.office'),
      value: office,
      href: null,
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
        </svg>
      ),
      label: t('contact.fulfilment'),
      value: fulfilment,
      href: null,
    },
  ];

  return (
    <div className="w-full" dir={isArabic ? 'rtl' : 'ltr'}>
      <div className="w-full bg-[#05090D] py-16 px-4 flex flex-col items-center text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F8FEE6] text-[#05090D] shadow-lg">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7">
            <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
          </svg>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight drop-shadow">{t('contact.title')}</h1>
        <p className="mt-2 text-white/80 text-sm sm:text-base max-w-md">
          {t('contact.hero', { hours })}
        </p>
      </div>

      <div className="storefront-navbar-inner py-12">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          <div className="lg:col-span-2 flex flex-col gap-4">
            {infoCards.map(({ icon, label, value, href, ltr }) => (
              <div key={label} className="flex items-start gap-4 rounded-2xl border border-[#E2E7E8]/80 bg-white px-5 py-4 shadow-sm transition-shadow hover:shadow-md">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[#F8FEE6] text-[#05090D]">
                  {icon}
                </div>
                <div className="min-w-0">
                  <p className="mb-0.5 text-xs font-semibold uppercase tracking-wider text-[#5E6870]">{label}</p>
                  {href ? (
                    <a href={href} dir={ltr ? 'ltr' : undefined} className="break-all text-sm font-medium text-[#05090D] hover:text-[#05090D] hover:underline">
                      {value}
                    </a>
                  ) : (
                    <p className="text-sm font-medium text-[#05090D]">{value}</p>
                  )}
                </div>
              </div>
            ))}

            <div className="space-y-2 rounded-2xl border border-[#E2E7E8]/80 bg-[#F8FAFA] px-5 py-4 text-sm text-[#05090D]/80">
              <p className="font-semibold text-[#05090D]">hamody.com</p>
              <p>{t('contact.operatedBy', { legal: legalName, license: HAMODY_TRADE_LICENSE_NO })}</p>
              <p>
                {t('contact.companyDetails')}{' '}
                <Link href="/business-information" className="font-semibold text-[#5E6870] hover:text-[#05090D] hover:underline">
                  {t('contact.businessInfo')}
                </Link>
              </p>
              <p>{t('contact.replyNote')}</p>
              <p>
                {t('contact.guestHelp')}{' '}
                <Link href="/support" className="font-semibold text-[#5E6870] hover:text-[#05090D] hover:underline">
                  {t('contact.supportForm')}
                </Link>
                {' '}{t('contact.orThisPage')}{' '}
                <Link href="/return-request" className="font-semibold text-[#5E6870] hover:text-[#05090D] hover:underline">
                  {t('contact.returnRequest')}
                </Link>.
              </p>
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="rounded-2xl border border-[#E2E7E8]/80 bg-white shadow-sm">
              <div className="h-1 w-full rounded-t-2xl bg-[#C8F404]" />

              <div className="p-7">
                {submitted ? (
                  <div className="flex flex-col items-center justify-center py-14 text-center gap-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F8FEE6]">
                      <svg viewBox="0 0 24 24" fill="none" stroke="#05090D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-8 h-8">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">{t('contact.sentTitle')}</h3>
                      <p className="text-sm text-gray-500 mt-1">{t('contact.sentBody')}</p>
                    </div>
                    <button
                      onClick={() => { setSubmitted(false); setForm({ name: '', email: '', topic: 'Question', orderNumber: '', message: '' }); }}
                      className="mt-2 rounded-xl bg-[#C8F404] px-5 py-2 text-sm font-semibold text-[#05090D] transition hover:bg-[#ADD300]"
                    >
                      {t('contact.sendAnother')}
                    </button>
                  </div>
                ) : (
                  <>
                    <h2 className="text-xl font-bold text-gray-900 mb-1">{t('contact.sendTitle')}</h2>
                    <p className="text-sm text-gray-400 mb-6">{t('contact.sendIntro')}</p>

                    <form onSubmit={handleSubmit} className="space-y-5">
                      {submitError ? (
                        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                          {submitError}
                        </p>
                      ) : null}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{t('contact.topic')}</label>
                          <TopicSelect
                            value={form.topic}
                            onChange={(topic) => setForm((prev) => ({ ...prev, topic }))}
                            options={topicOptions}
                            isArabic={isArabic}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{t('contact.orderNumber')}</label>
                          <input
                            type="text"
                            name="orderNumber"
                            value={form.orderNumber}
                            onChange={handleChange}
                            placeholder={t('contact.orderPlaceholder')}
                            className={fieldClass}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{t('contact.fullName')}</label>
                          <input
                            type="text"
                            name="name"
                            value={form.name}
                            onChange={handleChange}
                            required
                            placeholder={t('contact.namePlaceholder')}
                            className={fieldClass}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{t('contact.email')}</label>
                          <input
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={handleChange}
                            required
                            placeholder={t('contact.emailPlaceholder')}
                            className={fieldClass}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{t('contact.message')}</label>
                        <textarea
                          name="message"
                          value={form.message}
                          onChange={handleChange}
                          required
                          rows={6}
                          placeholder={t('contact.messagePlaceholder')}
                          className={`${fieldClass} resize-none`}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C8F404] py-3 text-sm font-bold text-[#05090D] shadow-[0_4px_14px_rgba(5,9,13,0.35)] transition hover:bg-[#ADD300] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                          <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
                        </svg>
                        {submitting ? t('contact.sending') : t('contact.send')}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
