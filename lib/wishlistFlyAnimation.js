const FLY_MS = 760;
const FLYER_ATTR = 'data-wishlist-flyer';

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

function isVisiblyOnScreen(el) {
  if (!(el instanceof Element)) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false;
  }
  return rect.bottom > 0
    && rect.right > 0
    && rect.top < window.innerHeight
    && rect.left < window.innerWidth;
}

function visibleArea(el) {
  const rect = el.getBoundingClientRect();
  const width = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
  const height = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
  return width * height;
}

function pickLargestVisible(nodes) {
  let best = null;
  let bestArea = 0;
  for (const node of nodes) {
    if (!isVisiblyOnScreen(node)) continue;
    const area = visibleArea(node);
    if (area > bestArea) {
      best = node;
      bestArea = area;
    }
  }
  return best;
}

function mediaNodes(root) {
  if (!(root instanceof Element)) return [];
  if (root.matches('img, video')) return [root];
  return [...root.querySelectorAll('img, video')];
}

export function findWishlistFlySource(fromEl) {
  if (typeof document === 'undefined') return null;

  const clicked = fromEl instanceof Element ? fromEl : null;
  const localRoot = clicked?.closest('[data-wishlist-fly-source]')
    || clicked?.closest('a')
    || clicked?.closest('[role="dialog"]')
    || clicked;
  const local = pickLargestVisible(mediaNodes(localRoot));
  if (local) return local;

  return pickLargestVisible([
    ...document.querySelectorAll('[data-wishlist-fly-source] img, [data-wishlist-fly-source] video'),
  ]);
}

export function findWishlistFlyTarget() {
  if (typeof document === 'undefined') return null;
  const targets = [...document.querySelectorAll('[data-wishlist-fly-target]')];
  const visibleTarget = pickLargestVisible(targets);
  if (visibleTarget) return visibleTarget;
  return pickLargestVisible([...document.querySelectorAll('[data-wishlist-fly-fallback]')]);
}

function mediaSrc(node) {
  if (!node) return '';
  if (node instanceof HTMLVideoElement) {
    return node.poster || node.currentSrc || node.src || '';
  }
  return node.currentSrc || node.src || '';
}

function pulseTarget(target) {
  if (!(target instanceof Element) || typeof target.animate !== 'function') return;
  target.animate(
    [
      { transform: 'scale(1)' },
      { transform: 'scale(1.28)' },
      { transform: 'scale(1)' },
    ],
    { duration: 280, easing: 'ease-out' },
  );
}

function removeExistingFlyers() {
  document.querySelectorAll(`[${FLYER_ATTR}]`).forEach((node) => node.remove());
}

export function playWishlistFlyAnimation(fromEl) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const target = findWishlistFlyTarget();
  if (prefersReducedMotion()) {
    pulseTarget(target);
    return;
  }

  const source = findWishlistFlySource(fromEl);
  const src = mediaSrc(source);
  if (!source || !target || !src) {
    pulseTarget(target);
    return;
  }

  const start = source.getBoundingClientRect();
  const end = target.getBoundingClientRect();
  if (start.width < 8 || start.height < 8) {
    pulseTarget(target);
    return;
  }

  removeExistingFlyers();

  const flyer = document.createElement('img');
  flyer.setAttribute(FLYER_ATTR, 'true');
  flyer.src = src;
  flyer.alt = '';
  flyer.setAttribute('aria-hidden', 'true');
  flyer.draggable = false;
  flyer.style.cssText = [
    'position:fixed',
    `left:${start.left}px`,
    `top:${start.top}px`,
    `width:${start.width}px`,
    `height:${start.height}px`,
    'margin:0',
    'padding:0',
    'object-fit:contain',
    'object-position:center',
    'background:#fff',
    'border-radius:18px',
    'box-shadow:0 18px 40px rgba(5,9,13,0.22)',
    'pointer-events:none',
    'z-index:10050',
    'transform-origin:center center',
    'will-change:transform,opacity',
  ].join(';');
  document.body.appendChild(flyer);

  const dx = (end.left + end.width / 2) - (start.left + start.width / 2);
  const dy = (end.top + end.height / 2) - (start.top + start.height / 2);
  const endScale = Math.max(
    0.1,
    Math.min(0.22, Math.min(end.width, end.height) / Math.max(start.width, start.height)),
  );
  const lift = Math.min(90, Math.max(36, Math.abs(dy) * 0.18));

  const animation = flyer.animate(
    [
      {
        transform: 'translate(0px, 0px) scale(1)',
        opacity: 1,
        borderRadius: '18px',
        offset: 0,
      },
      {
        transform: `translate(${dx * 0.42}px, ${dy * 0.28 - lift}px) scale(0.52)`,
        opacity: 0.96,
        borderRadius: '22px',
        offset: 0.48,
      },
      {
        transform: `translate(${dx}px, ${dy}px) scale(${endScale})`,
        opacity: 0.18,
        borderRadius: '999px',
        offset: 1,
      },
    ],
    {
      duration: FLY_MS,
      easing: 'cubic-bezier(0.22, 0.7, 0.2, 1)',
      fill: 'forwards',
    },
  );

  const finish = () => {
    flyer.remove();
    pulseTarget(target);
  };

  animation.addEventListener('finish', finish, { once: true });
  animation.addEventListener('cancel', () => flyer.remove(), { once: true });
  window.setTimeout(() => {
    if (flyer.isConnected) finish();
  }, FLY_MS + 120);
}
