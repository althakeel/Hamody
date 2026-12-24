/**
 * Next Drop ship / label persistence for store orders.
 */

import dbConnect from '@/lib/mongodb';
import Order from '@/models/Order';
import { PDFDocument } from 'pdf-lib';
import {
  createNextDropCustomerOrder,
  extractNextDropBookingResult,
  extractNextDropPdf,
  generateNextDropLabelPdf,
  isNextDropConfigured,
} from '@/lib/nextdrop';
import {
  buildNextDropCustomerPayload,
  buildNextDropReference,
  validateNextDropOrderForShip,
} from '@/lib/nextdropOrderMapper';
import { hydrateOrderForWaslah } from '@/lib/hydrateWaslahOrder';
import {
  isNextDropUndeliveredAttempt,
  mapNextDropCourierStatusToOrderStatus,
  shouldAdvanceNextDropOrderStatus,
} from '@/lib/nextdropStatusMap';

export {
  mapNextDropCourierStatusToOrderStatus,
  shouldAdvanceNextDropOrderStatus,
} from '@/lib/nextdropStatusMap';

const MAX_BULK_NEXTDROP_LABELS = 40;

export async function mergeNextDropLabelPdfs(pdfBuffers = []) {
  const output = await PDFDocument.create();
  let added = 0;
  for (const buffer of pdfBuffers) {
    if (!buffer?.length) continue;
    const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    const pages = await output.copyPages(doc, doc.getPageIndices());
    pages.forEach((page) => {
      output.addPage(page);
      added += 1;
    });
  }
  if (!added) {
    throw shipmentError('No Next Drop label pages to merge', {
      status: 502,
      code: 'NEXTDROP_EMPTY_MERGE',
    });
  }
  return Buffer.from(await output.save());
}

function shipmentError(message, { status = 400, code = 'NEXTDROP_SHIP_ERROR', detail = null } = {}) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.detail = detail;
  return error;
}

export function getNextDropShipmentHttpError(error = {}) {
  const status = Number(error?.status || 500);
  return {
    status: status >= 400 && status < 600 ? status : 500,
    code: error?.code || 'NEXTDROP_SHIP_ERROR',
  };
}

export async function shipOrderWithNextDrop({
  orderId,
  storeId,
  overrides = {},
  dryRun = false,
  forceReship = false,
} = {}) {
  if (!isNextDropConfigured()) {
    throw shipmentError(
      'Next Drop is not configured. Set NEXTDROP_API_KEY in .env',
      { status: 503, code: 'NEXTDROP_NOT_CONFIGURED' },
    );
  }

  await dbConnect();
  const order = await Order.findOne({ _id: orderId, storeId });
  if (!order) {
    throw shipmentError('Order not found for this store', { status: 404, code: 'ORDER_NOT_FOUND' });
  }

  const existingWaslahId = String(order.waslah?.orderId || '').trim();
  const existingEmxAwb = String(order.waslah?.emxTrackingNumber || '').trim();
  if (existingWaslahId || existingEmxAwb) {
    throw shipmentError(
      'This order is already booked on Waslah / EMX. Cancel that booking before shipping with Next Drop.',
      { status: 409, code: 'NEXTDROP_BLOCKED_BY_WASLAH' },
    );
  }

  if (
    order.nextdrop?.processed
    && order.nextdrop?.awbNumber
    && !order.nextdrop?.cancelledAt
    && !forceReship
  ) {
    return {
      success: true,
      alreadyShipped: true,
      message: 'Order already has a Next Drop AWB',
      awbNumber: order.nextdrop.awbNumber,
      order: order.toObject ? order.toObject() : order,
    };
  }

  // Reship: mark cancelled so reference becomes {orderNo}-ND{n} and a new AWB is created.
  // Next Drop cannot update Description/Instruction on an existing booking.
  const plainOrder = order.toObject ? order.toObject() : order;
  if (forceReship && plainOrder.nextdrop?.awbNumber) {
    plainOrder.nextdrop = {
      ...plainOrder.nextdrop,
      cancelledAt: new Date(),
      processed: false,
    };
  }
  const hydratedOrder = await hydrateOrderForWaslah(plainOrder);

  const validationIssues = validateNextDropOrderForShip(hydratedOrder);
  if (validationIssues.length) {
    throw shipmentError(validationIssues[0], {
      status: 400,
      code: 'NEXTDROP_VALIDATION',
      detail: { validationIssues },
    });
  }

  const reference = buildNextDropReference(hydratedOrder);
  const payload = buildNextDropCustomerPayload(hydratedOrder, {
    ...overrides,
    reference_number: reference,
  });

  if (dryRun) {
    return {
      success: true,
      dryRun: true,
      payload,
      message: 'Dry run — payload built, no Next Drop call made',
    };
  }

  let response;
  try {
    // customer_order: shipper is the warehouse on the Next Drop account.
    // thirdparty_order returns "Incomplete request parameters" for this API key.
    response = await createNextDropCustomerOrder(payload);
  } catch (error) {
    throw shipmentError(error?.message || 'Next Drop create booking failed', {
      status: error?.status || 502,
      code: error?.code || 'NEXTDROP_CREATE_FAILED',
      detail: error?.detail || null,
    });
  }

  const extracted = extractNextDropBookingResult(response);
  if (!extracted.awbNumber) {
    throw shipmentError(
      'Next Drop accepted the request but returned no AWB number.',
      {
        status: 502,
        code: 'NEXTDROP_NO_AWB',
        detail: { raw: response },
      },
    );
  }

  const trackingUrl = `https://app.nextdrop.ae/`;
  const currentStatus = String(order.status || '');
  const nextStatus = (currentStatus === 'ORDER_PLACED' || currentStatus === 'PROCESSING')
    ? 'SHIPPED'
    : currentStatus;

  const previousEvents = Array.isArray(
    hydratedOrder.nextdrop?.events || order.nextdrop?.events,
  )
    ? (hydratedOrder.nextdrop?.events || order.nextdrop?.events)
    : [];
  const priorCancelCount = Number(order.nextdrop?.cancelCount || 0);
  const nextCancelCount = forceReship ? priorCancelCount + 1 : priorCancelCount;
  const nextdropDoc = {
    awbNumber: extracted.awbNumber,
    reference,
    processed: true,
    processedAt: new Date(),
    cancelledAt: null,
    cancelCount: nextCancelCount,
    currentStatus: extracted.currentStatus || 'AWB Created',
    appStatus: extracted.currentStatus || 'AWB Created',
    lastStatusSyncAt: new Date(),
    lastCreateResponse: {
      at: new Date(),
      awbNumber: extracted.awbNumber,
      currentStatus: extracted.currentStatus || '',
      statusDetails: extracted.statusDetails || '',
      reference,
      itemDescription: payload.item_description || '',
      specialInstruction: payload.special_instruction || '',
    },
    events: [
      ...previousEvents,
      {
        time: extracted.statusDatetime || new Date().toISOString(),
        status: extracted.currentStatus || 'AWB Created',
        location: extracted.location || '',
        remarks: extracted.statusDetails || '',
        employeeName: '',
        doneBy: '',
      },
    ],
  };

  const updated = await Order.findByIdAndUpdate(
    orderId,
    {
      $set: {
        trackingId: extracted.awbNumber,
        courier: 'NextDrop',
        trackingUrl,
        ...(nextStatus && nextStatus !== currentStatus ? { status: nextStatus } : {}),
        nextdrop: nextdropDoc,
      },
    },
    { new: true, runValidators: false },
  ).lean();

  if (nextStatus && nextStatus !== currentStatus) {
    try {
      const { notifyCustomerOfOrderStatusChange } = await import('@/lib/orderStatusCustomerNotify');
      await notifyCustomerOfOrderStatusChange(updated || order, nextStatus, {
        previousStatus: currentStatus,
      });
    } catch {
      // Non-blocking.
    }
  }

  return {
    success: true,
    message: `Next Drop AWB ${extracted.awbNumber} created`,
    awbNumber: extracted.awbNumber,
    currentStatus: extracted.currentStatus,
    order: updated,
  };
}

export async function downloadNextDropLabel({ orderId, storeId, awbNumber = '' } = {}) {
  if (!isNextDropConfigured()) {
    throw shipmentError('Next Drop is not configured', {
      status: 503,
      code: 'NEXTDROP_NOT_CONFIGURED',
    });
  }

  await dbConnect();
  let order = null;
  if (orderId) {
    order = await Order.findOne({ _id: orderId, storeId }).lean();
    if (!order) {
      throw shipmentError('Order not found for this store', { status: 404, code: 'ORDER_NOT_FOUND' });
    }
  }

  const tracking = String(
    awbNumber || order?.nextdrop?.awbNumber || order?.trackingId || '',
  ).trim();
  if (!tracking) {
    throw shipmentError('AWB number is required', { status: 400, code: 'NEXTDROP_AWB_REQUIRED' });
  }

  const response = await generateNextDropLabelPdf(tracking);
  const pdf = extractNextDropPdf(response);
  if (!pdf.base64) {
    throw shipmentError('Next Drop returned an empty label PDF', {
      status: 502,
      code: 'NEXTDROP_EMPTY_LABEL',
      detail: response,
    });
  }

  return {
    success: true,
    awbNumber: tracking,
    fileName: pdf.name || `nextdrop-label-${tracking}.pdf`,
    contentType: pdf.contentType || 'application/pdf',
    base64: pdf.base64,
  };
}

/**
 * Fetch Next Drop labels for many orders and merge into one PDF (base64).
 */
export async function downloadNextDropLabelsBulk({ orderIds = [], storeId } = {}) {
  if (!isNextDropConfigured()) {
    throw shipmentError('Next Drop is not configured', {
      status: 503,
      code: 'NEXTDROP_NOT_CONFIGURED',
    });
  }

  const ids = [...new Set(
    (Array.isArray(orderIds) ? orderIds : [])
      .map((id) => String(id || '').trim())
      .filter(Boolean),
  )].slice(0, MAX_BULK_NEXTDROP_LABELS);

  if (!ids.length) {
    throw shipmentError('orderIds is required', {
      status: 400,
      code: 'NEXTDROP_ORDER_IDS_REQUIRED',
    });
  }

  await dbConnect();
  const orders = await Order.find({ _id: { $in: ids }, storeId }).lean();
  const byId = new Map(orders.map((order) => [String(order._id), order]));
  const ordered = ids.map((id) => byId.get(id)).filter(Boolean);

  const labelReady = ordered.filter((order) => {
    const awb = String(order?.nextdrop?.awbNumber || '').trim()
      || (String(order?.courier || '').toLowerCase() === 'nextdrop'
        ? String(order?.trackingId || '').trim()
        : '')
      || (/^ND\d+/i.test(String(order?.trackingId || ''))
        ? String(order.trackingId).trim()
        : '');
    return Boolean(awb);
  });

  if (!labelReady.length) {
    throw shipmentError('None of the selected orders have a Next Drop AWB yet', {
      status: 400,
      code: 'NEXTDROP_NO_LABEL_READY',
    });
  }

  const buffers = [];
  const downloadedIds = [];
  const awbNumbers = [];
  const errors = [];

  for (const order of labelReady) {
    try {
      const result = await downloadNextDropLabel({
        orderId: String(order._id),
        storeId,
        awbNumber: String(order?.nextdrop?.awbNumber || order?.trackingId || '').trim(),
      });
      buffers.push(Buffer.from(String(result.base64 || ''), 'base64'));
      downloadedIds.push(String(order._id));
      if (result.awbNumber) awbNumbers.push(result.awbNumber);
    } catch (error) {
      errors.push(`${order._id}: ${error?.message || 'label failed'}`);
    }
  }

  if (!buffers.length) {
    throw shipmentError('Could not download Next Drop labels for the selected orders', {
      status: 502,
      code: 'NEXTDROP_BULK_LABEL_FAILED',
      detail: { errors: errors.slice(0, 8) },
    });
  }

  const merged = buffers.length === 1
    ? buffers[0]
    : await mergeNextDropLabelPdfs(buffers);

  const stamp = new Date().toISOString().slice(0, 10);
  return {
    success: true,
    count: buffers.length,
    downloadedIds,
    awbNumbers,
    errors: errors.slice(0, 8),
    fileName: `nextdrop-labels-${buffers.length}-${stamp}.pdf`,
    contentType: 'application/pdf',
    base64: merged.toString('base64'),
  };
}

export async function applyNextDropWebhookEvent(event = {}) {
  const awbNumber = String(event?.booking_number || event?.awb_number || event?.awbNumber || '').trim();
  const reference = String(event?.reference_number || event?.referenceNumber || '').trim();
  if (!awbNumber && !reference) {
    return { matched: false, reason: 'missing_booking_number' };
  }

  await dbConnect();
  const query = awbNumber
    ? {
      $or: [
        { 'nextdrop.awbNumber': awbNumber },
        { trackingId: awbNumber },
      ],
    }
    : { 'nextdrop.reference': reference };

  const order = await Order.findOne(query);
  if (!order) {
    console.warn('[nextdrop webhook] order not found', { awbNumber, reference });
    return { matched: false, reason: 'order_not_found', awbNumber, reference };
  }

  const courierStatus = String(
    event?.courier_status || event?.courierStatus || event?.status || '',
  ).trim();
  const statusDetails = String(
    event?.status_details || event?.statusDetails || event?.remarks || '',
  ).trim();
  const location = String(event?.location || '').trim();
  const statusDatetime = String(
    event?.status_datetime || event?.statusDatetime || new Date().toISOString(),
  ).trim();

  const mappedStatus = mapNextDropCourierStatusToOrderStatus(courierStatus, statusDetails);
  const currentStatus = String(order.status || '');
  const undeliveredHaystack = `${courierStatus} ${statusDetails}`.toLowerCase();
  // Allow correcting false DELIVERED / OFD / CANCELLED when courier clearly says Undelivered
  // (Next Drop often labels refused attempts as "(Cancelled)—open cancel").
  const correctingFalseTerminal = (
    ['DELIVERED', 'OUT_FOR_DELIVERY', 'CANCELLED', 'CANCELED'].includes(String(currentStatus).toUpperCase())
    && mappedStatus === 'UNDELIVERED'
    && isNextDropUndeliveredAttempt(undeliveredHaystack)
  );
  const nextStatus = (
    correctingFalseTerminal
    || shouldAdvanceNextDropOrderStatus(currentStatus, mappedStatus)
  )
    ? mappedStatus
    : null;

  const displayStatus = courierStatus || statusDetails || order.nextdrop?.currentStatus || '';
  const $set = {
    'nextdrop.currentStatus': displayStatus,
    'nextdrop.appStatus': displayStatus,
    'nextdrop.statusDetails': statusDetails || order.nextdrop?.statusDetails || '',
    'nextdrop.lastStatusSyncAt': new Date(),
    'nextdrop.lastLocation': location || order.nextdrop?.lastLocation || '',
    'nextdrop.lastEventAt': statusDatetime ? new Date(statusDatetime) : new Date(),
  };
  if (nextStatus) {
    $set.status = nextStatus;
  }

  // Skip duplicate consecutive event spam from Next Drop retries.
  const lastEvent = Array.isArray(order.nextdrop?.events) && order.nextdrop.events.length
    ? order.nextdrop.events[order.nextdrop.events.length - 1]
    : null;
  const isDuplicate = lastEvent
    && String(lastEvent.status || '') === courierStatus
    && String(lastEvent.remarks || '') === statusDetails
    && String(lastEvent.time || '') === statusDatetime;

  const update = { $set };
  if (!isDuplicate) {
    update.$push = {
      'nextdrop.events': {
        time: statusDatetime,
        status: courierStatus || statusDetails || 'Update',
        location,
        remarks: statusDetails,
        employeeName: String(event?.employee_name || event?.employeeName || ''),
        doneBy: String(event?.done_by || event?.doneBy || ''),
      },
    };
  }

  await Order.updateOne({ _id: order._id }, update);

  if (nextStatus && nextStatus !== currentStatus) {
    try {
      const updated = await Order.findById(order._id).lean();
      const { notifyCustomerOfOrderStatusChange } = await import('@/lib/orderStatusCustomerNotify');
      await notifyCustomerOfOrderStatusChange(updated || order, nextStatus, {
        previousStatus: currentStatus,
        source: 'nextdrop_webhook',
      });
    } catch {
      // Non-blocking.
    }
  } else if (!mappedStatus && (courierStatus || statusDetails)) {
    console.warn('[nextdrop webhook] unmapped status', {
      orderId: String(order._id),
      awbNumber: order.nextdrop?.awbNumber || awbNumber,
      courierStatus,
      statusDetails,
    });
  }

  return {
    matched: true,
    orderId: String(order._id),
    awbNumber: order.nextdrop?.awbNumber || awbNumber,
    courierStatus: displayStatus,
    mappedStatus,
    nextStatus,
    statusAdvanced: Boolean(nextStatus && nextStatus !== currentStatus),
  };
}
