import { NextResponse } from 'next/server';
import { applyNextDropWebhookEvent } from '@/lib/nextdropShipmentService';

export const dynamic = 'force-dynamic';

/**
 * GET /api/webhooks/nextdrop — health check for Next Drop webhook URL config.
 */
export async function GET() {
  return NextResponse.json({
    status: 1,
    message: 'Next Drop webhook endpoint is live',
    path: '/api/webhooks/nextdrop',
    expects: 'POST JSON array of status events',
  });
}

/**
 * POST /api/webhooks/nextdrop
 * Next Drop pushes an array (or single object) of status updates.
 * Optional shared secret: NEXTDROP_WEBHOOK_SECRET via header API-KEY / x-nextdrop-secret.
 */
export async function POST(request) {
  try {
    const configuredSecret = String(process.env.NEXTDROP_WEBHOOK_SECRET || '').trim();
    if (configuredSecret) {
      const incoming = String(
        request.headers.get('api-key')
        || request.headers.get('API-KEY')
        || request.headers.get('x-nextdrop-secret')
        || '',
      ).trim();
      if (incoming !== configuredSecret) {
        return NextResponse.json({ status: 0, message: 'unauthorized' }, { status: 401 });
      }
    }

    const body = await request.json().catch(() => null);
    const events = Array.isArray(body) ? body : (body ? [body] : []);
    if (!events.length) {
      return NextResponse.json({ status: 0, message: 'empty payload' }, { status: 400 });
    }

    const results = [];
    for (const event of events) {
      // eslint-disable-next-line no-await-in-loop
      results.push(await applyNextDropWebhookEvent(event || {}));
    }

    return NextResponse.json({
      status: 1,
      message: 'success',
      results,
    });
  } catch (error) {
    console.error('[webhooks/nextdrop]', error);
    return NextResponse.json(
      { status: 0, message: error?.message || 'failed' },
      { status: 500 },
    );
  }
}
