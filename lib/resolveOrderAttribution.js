import CustomerBehaviorEvent from '@/models/CustomerBehaviorEvent';
import { attributionToOrderFields, readAttributionFromEnvironment } from '@/lib/orderAttributionCapture';
import { hasMeaningfulOrderAttribution } from '@/lib/orderAttributionDisplay';

function eventSearch(event = {}) {
  const path = String(event?.context?.pagePath || '');
  const entryUrl = String(event?.context?.metadata?.entryUrl || '');
  const queryFromPath = path.includes('?') ? path.slice(path.indexOf('?')) : '';
  if (queryFromPath) return queryFromPath;
  try {
    return entryUrl ? new URL(entryUrl).search : '';
  } catch {
    return '';
  }
}

export function attributionFromBehaviorEvents(events = []) {
  const ordered = [...events].sort((left, right) => new Date(left.createdAt || 0) - new Date(right.createdAt || 0));

  for (const event of ordered) {
    const metadata = event?.context?.metadata || {};
    const fromUrl = readAttributionFromEnvironment({
      search: eventSearch(event),
      referrer: metadata.referrer || '',
      host: 'www.hamody.com',
      href: metadata.entryUrl || '',
    });
    if (fromUrl) return attributionToOrderFields(fromUrl);

    const source = String(metadata.utmSource || metadata.utm_source || '').trim();
    const medium = String(metadata.utmMedium || metadata.utm_medium || '').trim();
    const campaign = String(metadata.utmCampaign || metadata.utm_campaign || '').trim();
    const referrer = String(metadata.referrer || '').trim();
    if (source || medium || campaign || (referrer && referrer.toLowerCase() !== 'direct')) {
      const recovered = readAttributionFromEnvironment({
        search: source || medium || campaign
          ? `?utm_source=${encodeURIComponent(source)}&utm_medium=${encodeURIComponent(medium)}&utm_campaign=${encodeURIComponent(campaign)}`
          : '',
        referrer,
        host: 'www.hamody.com',
      });
      if (recovered) return attributionToOrderFields(recovered);
    }
  }

  return null;
}

export async function lookupAttributionForTracking(trackingContext = {}, { since } = {}) {
  const anonymousId = String(trackingContext?.anonymousId || '').trim();
  const sessionId = String(trackingContext?.sessionId || '').trim();
  if (!anonymousId && !sessionId) return null;

  const createdAt = {};
  if (since) createdAt.$gte = new Date(since);

  const events = await CustomerBehaviorEvent.find({
    $or: [
      ...(anonymousId ? [{ 'identifier.anonymousId': anonymousId }] : []),
      ...(sessionId ? [{ 'context.sessionId': sessionId }] : []),
    ],
    ...(Object.keys(createdAt).length ? { createdAt } : {}),
  })
    .select('createdAt context.pagePath context.sessionId context.metadata identifier.anonymousId')
    .sort({ createdAt: 1 })
    .limit(80)
    .lean();

  return attributionFromBehaviorEvents(events);
}

export async function fillMissingOrderAttribution(orderData = {}) {
  if (hasMeaningfulOrderAttribution(orderData.attribution)) return orderData.attribution || null;

  const recovered = await lookupAttributionForTracking(orderData.trackingContext || {}, {
    since: Date.now() - 14 * 24 * 60 * 60 * 1000,
  });
  return recovered;
}

export async function enrichOrdersWithRecoveredAttribution(orders = []) {
  const list = Array.isArray(orders) ? orders : [];
  const missing = list.filter((order) => !hasMeaningfulOrderAttribution(order?.attribution));
  if (!missing.length) return list;

  const anonymousIds = [...new Set(missing.map((order) => String(order?.trackingContext?.anonymousId || '').trim()).filter(Boolean))];
  const sessionIds = [...new Set(missing.map((order) => String(order?.trackingContext?.sessionId || '').trim()).filter(Boolean))];
  if (!anonymousIds.length && !sessionIds.length) return list;

  const oldest = missing.reduce((min, order) => {
    const time = new Date(order.createdAt || 0).getTime();
    return Number.isFinite(time) ? Math.min(min, time) : min;
  }, Date.now());

  const events = await CustomerBehaviorEvent.find({
    $or: [
      ...(anonymousIds.length ? [{ 'identifier.anonymousId': { $in: anonymousIds } }] : []),
      ...(sessionIds.length ? [{ 'context.sessionId': { $in: sessionIds } }] : []),
    ],
    createdAt: { $gte: new Date(oldest - 14 * 24 * 60 * 60 * 1000) },
  })
    .select('createdAt context.pagePath context.sessionId context.metadata identifier.anonymousId')
    .sort({ createdAt: 1 })
    .limit(2000)
    .lean();

  const byAnonymous = new Map();
  const bySession = new Map();
  for (const event of events) {
    const anonymousId = String(event?.identifier?.anonymousId || '').trim();
    const sessionId = String(event?.context?.sessionId || '').trim();
    if (anonymousId) {
      if (!byAnonymous.has(anonymousId)) byAnonymous.set(anonymousId, []);
      byAnonymous.get(anonymousId).push(event);
    }
    if (sessionId) {
      if (!bySession.has(sessionId)) bySession.set(sessionId, []);
      bySession.get(sessionId).push(event);
    }
  }

  return list.map((order) => {
    if (hasMeaningfulOrderAttribution(order?.attribution)) return order;
    const anonymousId = String(order?.trackingContext?.anonymousId || '').trim();
    const sessionId = String(order?.trackingContext?.sessionId || '').trim();
    const related = [
      ...(anonymousId ? (byAnonymous.get(anonymousId) || []) : []),
      ...(sessionId ? (bySession.get(sessionId) || []) : []),
    ].filter((event) => {
      const eventTime = new Date(event.createdAt || 0).getTime();
      const orderTime = new Date(order.createdAt || 0).getTime();
      return eventTime <= orderTime + 60 * 60 * 1000;
    });
    const recovered = attributionFromBehaviorEvents(related);
    if (!recovered || !hasMeaningfulOrderAttribution(recovered)) return order;
    return {
      ...order,
      attribution: recovered,
      attributionRecovered: true,
    };
  });
}
