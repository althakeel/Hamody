'use client';

import { useEffect } from 'react';
import toast from 'react-hot-toast';

const ALLOW_SELECTOR = '[data-view-allow], nav, aside, header';
const LOCK_ATTR = 'data-view-only-locked';

function isSearchField(element) {
  if (!(element instanceof HTMLElement)) return false;
  const tag = element.tagName.toLowerCase();
  if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') return false;
  const type = String(element.getAttribute('type') || '').toLowerCase();
  if (type === 'search' || type === 'hidden') return true;
  const hint = `${element.getAttribute('name') || ''} ${element.getAttribute('placeholder') || ''} ${element.getAttribute('aria-label') || ''}`.toLowerCase();
  return /search|filter|find|query/.test(hint);
}

function isAllowedControl(element) {
  if (!(element instanceof HTMLElement)) return false;
  if (element.closest(ALLOW_SELECTOR)) return true;
  if (element.closest('a[href]')) return true;
  if (isSearchField(element)) return true;
  const label = `${element.getAttribute('aria-label') || ''} ${element.textContent || ''}`.toLowerCase();
  return /^(next|previous|prev|page|close|cancel|back|show|hide|filter|search)\b/.test(label.trim());
}

function unlockRoot(root) {
  if (!(root instanceof HTMLElement)) return;
  root.querySelectorAll(`[${LOCK_ATTR}]`).forEach((node) => {
    if (!(node instanceof HTMLElement)) return;
    if (node instanceof HTMLButtonElement || node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement || node instanceof HTMLSelectElement) {
      node.disabled = false;
    }
    if (node.getAttribute('contenteditable') === 'false') {
      node.setAttribute('contenteditable', 'true');
    }
    node.removeAttribute(LOCK_ATTR);
  });
}

export default function StoreViewOnlyGuard({ enabled = false }) {
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return undefined;

    const root = document.querySelector('[data-store-dashboard]');
    if (!root) return undefined;

    const lock = () => {
      root.querySelectorAll('input, textarea, select, button').forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        if (isAllowedControl(node) || node.closest('[data-view-allow]')) return;
        if (node instanceof HTMLButtonElement || node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement || node instanceof HTMLSelectElement) {
          if (!node.disabled) {
            node.disabled = true;
            node.setAttribute(LOCK_ATTR, 'true');
          } else if (node.getAttribute(LOCK_ATTR) === 'true') {
            node.disabled = true;
          }
        }
      });
      root.querySelectorAll('[contenteditable="true"]').forEach((node) => {
        if (node instanceof HTMLElement && !node.closest('[data-view-allow]')) {
          node.setAttribute('contenteditable', 'false');
          node.setAttribute(LOCK_ATTR, 'true');
        }
      });
    };

    const block = (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (!root.contains(target)) return;
      if (isAllowedControl(target) || target.closest('[data-view-allow]')) return;
      const control = target.closest('button, input, textarea, select, [contenteditable="true"], a[download]');
      if (!control || isAllowedControl(control)) return;
      if (control.matches('a[href]') && !control.hasAttribute('download')) return;
      event.preventDefault();
      event.stopPropagation();
      toast.error('View only access. You can look, but you cannot make changes.');
    };

    lock();
    const observer = new MutationObserver(lock);
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'contenteditable'] });
    root.addEventListener('click', block, true);
    root.addEventListener('submit', block, true);
    root.addEventListener('change', block, true);

    return () => {
      observer.disconnect();
      root.removeEventListener('click', block, true);
      root.removeEventListener('submit', block, true);
      root.removeEventListener('change', block, true);
      unlockRoot(root);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950">
      View only. You can open this page, and you cannot edit anything here.
    </div>
  );
}
