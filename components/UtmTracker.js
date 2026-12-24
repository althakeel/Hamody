"use client";
import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { ensureMetaClickId, whenFbqReady } from "@/lib/metaBrowserAttribution";
import { META_PIXEL_ID } from "@/lib/metaPixelConfig";
import { captureAndPersistAttribution } from "@/lib/orderAttributionCapture";

export default function UtmTracker() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const search = searchParams?.toString() ? `?${searchParams.toString()}` : window.location.search;
    ensureMetaClickId(search);

    const utmData = captureAndPersistAttribution();
    if (!utmData?.source) return;

    const hasCampaignSignal = Boolean(
      searchParams.get('utm_source')
      || searchParams.get('utm_medium')
      || searchParams.get('utm_campaign')
      || searchParams.get('fbclid')
      || searchParams.get('ttclid')
      || searchParams.get('gclid')
      || utmData.fbclid
      || utmData.ttclid
      || utmData.gclid
    );
    if (!hasCampaignSignal) return;

    const fbclid = searchParams.get('fbclid') || utmData.fbclid || null;

    window.attributionData = {
      utm_source: utmData.source,
      utm_medium: utmData.medium,
      utm_campaign: utmData.campaign,
      utm_content: utmData.content,
      utm_id: utmData.id,
      utm_term: utmData.term,
      referrer: utmData.referrer,
      entry_page_url: window.location.href,
    };

    const pageKey = `${window.location.pathname}${window.location.search}`;
    const utmEventKey = `meta_utm_sent_${pageKey}`;

    if (sessionStorage.getItem(utmEventKey)) return;

    whenFbqReady((fbq) => {
      fbq('trackSingleCustom', META_PIXEL_ID, 'UTMAttribution', {
        utm_source: utmData.source,
        utm_campaign: utmData.campaign,
        utm_medium: utmData.medium,
        fbclid: fbclid || undefined,
      });
    });

    sessionStorage.setItem(utmEventKey, '1');

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'utm_attribution',
      utm_source: utmData.source,
      utm_medium: utmData.medium,
      utm_campaign: utmData.campaign,
      utm_content: utmData.content,
      utm_id: utmData.id,
    });
  }, [searchParams]);

  return null;
}
