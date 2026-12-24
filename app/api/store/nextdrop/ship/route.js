import { NextResponse } from 'next/server';
import { getAuth } from '@/lib/firebase-admin';
import authSeller from '@/middlewares/authSeller';
import {
  getNextDropShipmentHttpError,
  shipOrderWithNextDrop,
} from '@/lib/nextdropShipmentService';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * POST /api/store/nextdrop/ship
 * Body: { orderId, dryRun?, special_instruction? }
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

    const body = await request.json();
    const orderId = String(body?.orderId || '').trim();
    if (!orderId) {
      return NextResponse.json({ error: 'orderId is required' }, { status: 400 });
    }

    const result = await shipOrderWithNextDrop({
      orderId,
      storeId,
      dryRun: Boolean(body?.dryRun),
      forceReship: Boolean(body?.forceReship || body?.reship),
      overrides: {
        ...(body?.special_instruction || body?.specialNotes
          ? { special_instruction: body.special_instruction || body.specialNotes }
          : {}),
      },
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('[store/nextdrop/ship]', error);
    const mapped = getNextDropShipmentHttpError(error);
    return NextResponse.json(
      {
        error: error?.message || 'Failed to create Next Drop shipment',
        code: mapped.code,
        detail: error?.detail || null,
        validationIssues: error?.detail?.validationIssues || undefined,
      },
      { status: mapped.status },
    );
  }
}
