import { getDisplayOrderNumber, getOrderCustomerDisplayName } from '@/lib/orderDisplay';
import { getStoreOrderDisplayItems } from '@/lib/storeOrderLineItems';
import { resolveLineSku } from '@/lib/storePickupExcelSku';
import { isSentToEmxOrder } from '@/lib/storePickupExcel';
import {
  formatVariantOptionsLabel,
  normalizeSellerVariantOptions,
} from '@/lib/productVariantOptions';

export const MANIFEST_EXCEL_HEADERS = [
  'Order Number',
  'Courier',
  'Customer Name',
  'Customer Phone',
  'Product',
  'Variant',
  'Color',
  'Size / Number',
  'Qty',
  'SKU',
  'AWB',
];

const COL = {
  orderNumber: 0,
  courier: 1,
  customerName: 2,
  customerPhone: 3,
  product: 4,
  variantName: 5,
  color: 6,
  number: 7,
  quantity: 8,
  sku: 9,
  awb: 10,
};

/** Order-level columns merged when one order has multiple products. */
const MERGED_COLUMNS = [
  COL.orderNumber,
  COL.courier,
  COL.customerName,
  COL.customerPhone,
  COL.awb,
];

const HEADER_FILL = 'FF1E293B';
const HEADER_FONT = 'FFFFFFFF';
const ZEBRA_FILL = 'FFF8FAFC';
const BORDER_COLOR = 'FFE2E8F0';

function resolveLineQuantity(item = {}) {
  const units = Number(item.quantity) || 0;
  const packs = Number(item.packQuantity) || 0;
  const bundleUnits = Number(item.bundleUnits) || 0;
  if (bundleUnits > 1) return units || (bundleUnits * (packs || 1));
  return units || packs || 1;
}

function resolveLineProductName(item = {}) {
  const name = String(item.name || item.productName || item.title || '').trim();
  const bundleUnits = Number(item.bundleUnits) || 0;
  if (item.isBulkBundle && bundleUnits > 1 && name && !/bundle of\s+\d+/i.test(name)) {
    return `${name} Bundle of ${bundleUnits}`;
  }
  return name || 'Item';
}

function resolveCustomerPhone(order = {}) {
  const address = order?.shippingAddress || {};
  const raw = String(
    address.phone
    || order.guestPhone
    || order.alternatePhone
    || '',
  ).trim();
  if (!raw) return '';
  const code = String(
    address.phoneCode
    || order.alternatePhoneCode
    || '',
  ).trim();
  if (code && !raw.startsWith('+') && !raw.startsWith(code.replace('+', ''))) {
    const digits = raw.replace(/\D/g, '');
    const codeDigits = code.replace(/\D/g, '');
    if (digits && codeDigits && !digits.startsWith(codeDigits)) {
      return `${code} ${raw}`.replace(/\s+/g, ' ').trim();
    }
  }
  return raw;
}

/** Pull variant name / color / size-number from the order line for warehouse packing. */
function resolveLineVariantFields(item = {}) {
  const raw = item?.variantOptions || item?.options || {};
  const options = normalizeSellerVariantOptions(
    raw && typeof raw === 'object' ? raw : {},
  );

  const color = String(
    options.color
    || options.Colour
    || options.Color
    || '',
  ).trim();

  const number = String(
    options.number
    || options.Number
    || options.no
    || options.size
    || options.Size
    || '',
  ).trim();

  // Prefer explicit variant title/option; avoid repeating color/size already in their columns.
  let variantName = String(options.title || options.option || '').trim();
  if (!variantName) {
    const label = String(item.variantLabel || formatVariantOptionsLabel(options) || '').trim();
    if (label) {
      const skip = new Set([color, number].filter(Boolean).map((value) => value.toLowerCase()));
      variantName = label
        .split(/\s*[·|,/]\s*/)
        .map((part) => part.trim())
        .filter((part) => part && !skip.has(part.toLowerCase()))
        .join(' · ');
    }
  }

  return { variantName, color, number };
}

function resolveOrderAwb(order = {}) {
  return String(
    order?.nextdrop?.awbNumber
    || order?.waslah?.awbNumber
    || order?.waslah?.emxTrackingNumber
    || order?.waslah?.trackingNumber
    || order?.emx?.awbNumber
    || order?.trackingId
    || order?.awbNumber
    || ''
  ).trim();
}

export function resolveNextDropSentAt(order = {}) {
  const candidates = [
    order?.nextdrop?.processedAt,
    order?.nextdrop?.lastStatusSyncAt,
    order?.nextdrop?.lastEventAt,
  ];
  for (const value of candidates) {
    if (!value) continue;
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date;
  }
  return null;
}

export function isSentToNextDropOrder(order = {}) {
  const status = String(order?.status || '').toUpperCase();
  if (['CANCELLED', 'REFUNDED', 'PAYMENT_FAILED', 'TRASH', 'DELETED'].includes(status)) {
    return false;
  }
  const courier = String(order?.courier || '').trim().toLowerCase();
  return Boolean(
    resolveNextDropSentAt(order)
    || order?.nextdrop?.processed
    || String(order?.nextdrop?.awbNumber || '').trim()
    || courier === 'nextdrop'
    || courier === 'next drop'
  );
}

export function isSentToNextDropInRange(order = {}, start, end) {
  if (!start || !end) return false;
  if (!isSentToNextDropOrder(order)) return false;
  const sentAt = resolveNextDropSentAt(order);
  if (!sentAt) {
    // Fallback: if booked without processedAt, include when order created in range.
    const createdAt = order?.createdAt ? new Date(order.createdAt) : null;
    if (!createdAt || Number.isNaN(createdAt.getTime())) return false;
    return createdAt >= start && createdAt < end;
  }
  return sentAt >= start && sentAt < end;
}

export function resolveOrderCourierLabel(order = {}) {
  const courier = String(order?.courier || '').trim().toLowerCase();
  const tracking = String(order?.trackingId || '').trim();

  if (
    order?.nextdrop?.awbNumber
    || order?.nextdrop?.processed
    || courier === 'nextdrop'
    || courier === 'next drop'
    || /^ND\d+/i.test(tracking)
  ) {
    return 'Next Drop';
  }

  if (String(order?.waslah?.orderId || '').trim()) {
    return 'Waslah';
  }

  if (
    order?.emx?.processed
    || String(order?.emx?.awbNumber || '').trim()
    || courier === 'emx'
    || isSentToEmxOrder(order)
  ) {
    return 'EMX';
  }

  if (courier) {
    return String(order.courier).trim();
  }

  return '';
}

/**
 * One Excel row per product line.
 * Order-level fields are filled only on the first line of each order (for merge).
 */
export function buildSelectedManifestRows(orders = []) {
  const rows = [];

  (Array.isArray(orders) ? orders : []).forEach((order) => {
    const orderNumber = getDisplayOrderNumber(order)
      || String(order?.shortOrderNumber || order?.legacySourceId || order?._id || '').trim();
    const courier = resolveOrderCourierLabel(order);
    const awb = resolveOrderAwb(order);
    const customerName = getOrderCustomerDisplayName(order) || '';
    const customerPhone = resolveCustomerPhone(order);
    const items = getStoreOrderDisplayItems(order);
    const lines = items.length
      ? items
      : [{ name: orderNumber, quantity: 1, sku: '' }];

    lines.forEach((item, itemIndex) => {
      const isFirst = itemIndex === 0;
      const variant = resolveLineVariantFields(item);
      rows.push({
        orderNumber: isFirst ? orderNumber : null,
        courier: isFirst ? courier : null,
        customerName: isFirst ? customerName : null,
        customerPhone: isFirst ? customerPhone : null,
        product: resolveLineProductName(item),
        variantName: variant.variantName,
        color: variant.color,
        number: variant.number,
        quantity: resolveLineQuantity(item),
        sku: resolveLineSku(item),
        awb: isFirst ? awb : null,
        orderRowSpan: lines.length,
        isOrderFirst: isFirst,
      });
    });
  });

  return rows;
}

function thinBorder(argb = BORDER_COLOR) {
  return {
    top: { style: 'thin', color: { argb } },
    left: { style: 'thin', color: { argb } },
    bottom: { style: 'thin', color: { argb } },
    right: { style: 'thin', color: { argb } },
  };
}

export async function downloadSelectedManifestExcel(orders = [], options = {}) {
  const list = Array.isArray(orders) ? orders : [];
  if (!list.length) {
    throw new Error('No orders selected to export');
  }

  const rows = buildSelectedManifestRows(list);
  if (!rows.length) {
    throw new Error('No product lines found on selected orders');
  }

  const ExcelJSMod = await import('exceljs');
  const ExcelJS = ExcelJSMod.default || ExcelJSMod;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Hamody';
  workbook.created = new Date();

  const uniqueOrderCount = list.length;
  const productLineCount = rows.length;

  const sheet = workbook.addWorksheet('Manifest', {
    views: [{ state: 'frozen', ySplit: 2 }],
  });

  const headerBorder = thinBorder('FF334155');
  const cellBorder = thinBorder();

  // Title / counts so warehouse can see order count vs product-line count.
  sheet.mergeCells(1, 1, 1, MANIFEST_EXCEL_HEADERS.length);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = `Hamody Manifest · ${uniqueOrderCount} order(s) · ${productLineCount} product row(s)${
    productLineCount > uniqueOrderCount
      ? ' · extra rows = orders with more than one product'
      : ''
  }`;
  titleCell.font = { bold: true, size: 12, name: 'Calibri', color: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE2E8F0' },
  };
  sheet.getRow(1).height = 24;

  const headerRow = sheet.getRow(2);
  MANIFEST_EXCEL_HEADERS.forEach((header, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = header;
    cell.font = { bold: true, size: 11, name: 'Calibri', color: { argb: HEADER_FONT } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: HEADER_FILL },
    };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = headerBorder;
  });
  headerRow.height = 26;

  const centerCols = new Set([
    COL.orderNumber,
    COL.courier,
    COL.quantity,
    COL.color,
    COL.number,
    COL.awb,
  ]);
  const wrapCols = new Set([COL.product, COL.variantName, COL.customerName]);

  rows.forEach((row, rowIndex) => {
    const excelRow = sheet.getRow(rowIndex + 3);
    const values = [
      row.orderNumber,
      row.courier,
      row.customerName,
      row.customerPhone,
      row.product,
      row.variantName,
      row.color,
      row.number,
      row.quantity,
      row.sku,
      row.awb,
    ];
    const zebra = rowIndex % 2 === 1;
    values.forEach((value, columnIndex) => {
      const cell = excelRow.getCell(columnIndex + 1);
      if (row.isOrderFirst || !MERGED_COLUMNS.includes(columnIndex)) {
        cell.value = value == null || value === '' ? '' : value;
      }
      cell.font = { name: 'Calibri', size: 11, color: { argb: 'FF0F172A' } };
      if (zebra) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: ZEBRA_FILL },
        };
      }
      cell.alignment = {
        vertical: 'middle',
        wrapText: wrapCols.has(columnIndex),
        horizontal: centerCols.has(columnIndex) ? 'center' : 'left',
      };
      cell.border = cellBorder;
    });
    excelRow.height = 22;
  });

  // Merge order-level columns when one order has multiple products.
  rows.forEach((row, rowIndex) => {
    if (!row.isOrderFirst || row.orderRowSpan <= 1) return;
    const startRow = rowIndex + 3;
    const endRow = startRow + row.orderRowSpan - 1;
    MERGED_COLUMNS.forEach((columnIndex) => {
      const column = columnIndex + 1;
      sheet.mergeCells(startRow, column, endRow, column);
      const cell = sheet.getCell(startRow, column);
      cell.alignment = {
        vertical: 'middle',
        horizontal: centerCols.has(columnIndex) ? 'center' : 'left',
        wrapText: wrapCols.has(columnIndex),
      };
      cell.border = cellBorder;
      if (rowIndex % 2 === 1) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: ZEBRA_FILL },
        };
      }
    });
  });

  sheet.columns = [
    { width: 14 }, // Order Number
    { width: 12 }, // Courier
    { width: 22 }, // Customer Name
    { width: 16 }, // Customer Phone
    { width: 42 }, // Product
    { width: 18 }, // Variant
    { width: 12 }, // Color
    { width: 12 }, // Size / Number
    { width: 8 },  // Qty
    { width: 16 }, // SKU
    { width: 14 }, // AWB
  ];

  sheet.autoFilter = {
    from: { row: 2, column: 1 },
    to: { row: 2, column: MANIFEST_EXCEL_HEADERS.length },
  };

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const dateLabel = new Date().toISOString().slice(0, 10);
  const fileName = options.fileName
    || `order-manifest-${list.length}-orders-${dateLabel}.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return { orderCount: list.length, rowCount: rows.length, fileName };
}
