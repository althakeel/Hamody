import { NextResponse } from 'next/server';
import { getAuth } from '@/lib/firebase-admin';
import authSeller from '@/middlewares/authSeller';
import {
  downloadNextDropLabel,
  downloadNextDropLabelsBulk,
  getNextDropShipmentHttpError,
} from '@/lib/nextdropShipmentService';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * POST /api/store/nextdrop/label
 * Body: { orderId?, awbNumber? } → single label base64
 * Body: { orderIds: string[] } → merged multi-label PDF base64
 */
export async function POST(request) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let decodedToken;
    try {
      decodedToken = await getAuth().verifyIdToken(authHeader.slice('Bearer '.length));
    } catch {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const storeId = await authSeller(decodedToken.uid);
    if (!storeId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const orderIds = Array.isArray(body?.orderIds) ? body.orderIds : [];

    if (orderIds.length) {
      const result = await downloadNextDropLabelsBulk({
        orderIds,
        storeId,
      });
      return NextResponse.json(result);
    }

    const result = await downloadNextDropLabel({
      orderId: String(body?.orderId || '').trim(),
      storeId,
      awbNumber: String(body?.awbNumber || '').trim(),
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('[store/nextdrop/label]', error);
    const mapped = getNextDropShipmentHttpError(error);
    return NextResponse.json(
      {
        error: error?.message || 'Failed to download Next Drop label',
        code: mapped.code,
        detail: error?.detail || null,
      },
      { status: mapped.status },
    );
  }
}
