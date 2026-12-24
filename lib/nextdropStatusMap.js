/**
 * Pure Next Drop courier → Hamody order.status mapping (safe for client + server).
 */

/** Rank so webhooks cannot move an order backwards (e.g. DELIVERED → OFD). */
export const NEXTDROP_STATUS_RANK = {
  ORDER_PLACED: 10,
  PROCESSING: 20,
  PICKUP_REQUESTED: 30,
  WAITING_FOR_PICKUP: 35,
  SHIPPED: 40,
  OUT_FOR_DELIVERY: 50,
  UNDELIVERED: 50,
  DELIVERED: 60,
  RTO: 70,
  RETURNED: 80,
  CANCELLED: 90,
  REFUNDED: 100,
};

function isNextDropTrulyDelivered(haystack = '') {
  // "undelivered" contains the substring "delivered" — never treat it as success.
  if (
    haystack.includes('undeliver')
    || haystack.includes('not delivered')
    || haystack.includes('delivery failed')
    || haystack.includes('failed delivery')
    || haystack.includes('no response')
    || haystack.includes('customer not available')
    || haystack.includes('consignee not available')
    || haystack.includes('refused')
  ) {
    return false;
  }
  return (
    /\bdelivered\b/.test(haystack)
    || haystack.includes('delivery completed')
    || haystack.includes('consignee received')
  );
}

export function isNextDropUndeliveredAttempt(haystack = '') {
  const text = String(haystack || '').toLowerCase();
  return (
    text.includes('undeliver')
    || text.includes('not delivered')
    || text.includes('delivery failed')
    || text.includes('failed delivery')
    || text.includes('delivery attempted')
    || text.includes('attempted delivery')
    || text.includes('no response')
    || text.includes('customer not available')
    || text.includes('consignee not available')
    || text.includes('refused the shipment')
    || text.includes('refused to accept')
    || text.includes('shipment refused')
    || text.includes('customer refused')
    || text.includes('consignee refused')
  );
}

/** True cancel of the AWB — not Next Drop's "Refused … (Cancelled)—open cancel" undelivered note. */
export function isNextDropTrueCancel(haystack = '') {
  const text = String(haystack || '').toLowerCase();
  if (!text.includes('cancel')) return false;
  if (isNextDropUndeliveredAttempt(text)) return false;
  if (text.includes('open cancel')) return false;
  return true;
}

/**
 * Map Next Drop courier_status / status_details → Hamody order.status.
 */
export function mapNextDropCourierStatusToOrderStatus(courierStatus = '', statusDetails = '') {
  const haystack = `${courierStatus} ${statusDetails}`.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!haystack) return null;

  if (
    haystack.includes('returned to shipper')
    || haystack.includes('return to shipper')
    || haystack.includes('return to sender')
    || haystack.includes('returned to sender')
    || haystack.includes('rto')
    || (
      haystack.includes('return')
      && !haystack.includes('out for delivery')
      && !isNextDropUndeliveredAttempt(haystack)
    )
  ) {
    return 'RTO';
  }

  // Failed delivery attempt before cancel — Next Drop writes
  // "Refused the shipment (Cancelled)—open cancel".
  if (isNextDropUndeliveredAttempt(haystack)) {
    return 'UNDELIVERED';
  }

  if (isNextDropTrueCancel(haystack)) return 'CANCELLED';

  if (isNextDropTrulyDelivered(haystack)) {
    return 'DELIVERED';
  }

  if (
    haystack.includes('out for delivery')
    || haystack.includes('ofd')
    || haystack.includes('with courier')
    || haystack.includes('with driver')
  ) {
    return 'OUT_FOR_DELIVERY';
  }

  if (
    haystack.includes('arrived at facility')
    || haystack.includes('arrived at hub')
    || haystack.includes('check-in')
    || haystack.includes('in sorting')
    || haystack.includes('in transit')
    || haystack.includes('picked up')
    || haystack.includes('pickup done')
    || haystack.includes('collected')
    || haystack.includes('at hub')
    || haystack.includes('at facility')
    || haystack.includes('departed')
    || haystack.includes('shipment under processing')
  ) {
    return 'SHIPPED';
  }

  if (
    haystack.includes('awb created')
    || haystack.includes('new shipment')
    || haystack.includes('label generated')
    || haystack.includes('shipment submitted')
    || haystack.includes('information received')
  ) {
    return 'SHIPPED';
  }

  if (haystack.includes('pickup requested') || haystack.includes('awaiting pickup')) {
    return 'PICKUP_REQUESTED';
  }

  return null;
}

export function shouldAdvanceNextDropOrderStatus(currentStatus = '', nextStatus = '') {
  if (!nextStatus) return false;
  if (nextStatus === currentStatus) return false;
  const currentRank = NEXTDROP_STATUS_RANK[String(currentStatus || '').toUpperCase()];
  const nextRank = NEXTDROP_STATUS_RANK[String(nextStatus || '').toUpperCase()];
  if (currentRank == null) return true;
  if (nextRank == null) return false;
  return nextRank >= currentRank;
}

/** Resolve Next Drop fields on an order into a status to apply (or null). */
export function resolveNextDropMappedOrderStatus(order = {}) {
  const nextdrop = order?.nextdrop;
  if (!nextdrop) return null;
  const courierStatus = String(nextdrop.currentStatus || nextdrop.appStatus || '').trim();
  const statusDetails = String(
    nextdrop.statusDetails
    || nextdrop.lastRemarks
    || (Array.isArray(nextdrop.events) && nextdrop.events.length
      ? (nextdrop.events[nextdrop.events.length - 1]?.remarks || nextdrop.events[nextdrop.events.length - 1]?.status || '')
      : ''),
  ).trim();
  if (!courierStatus && !statusDetails) return null;

  const mapped = mapNextDropCourierStatusToOrderStatus(courierStatus, statusDetails);
  if (!mapped) return null;

  const currentStatus = String(order?.status || '').toUpperCase();
  const haystack = `${courierStatus} ${statusDetails}`.toLowerCase();
  const correctingFalseTerminal = (
    ['DELIVERED', 'OUT_FOR_DELIVERY', 'CANCELLED', 'CANCELED'].includes(currentStatus)
    && mapped === 'UNDELIVERED'
    && isNextDropUndeliveredAttempt(haystack)
  );
  if (correctingFalseTerminal) return mapped;
  if (shouldAdvanceNextDropOrderStatus(order?.status, mapped)) return mapped;
  return null;
}
