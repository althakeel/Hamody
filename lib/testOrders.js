export const TEST_ORDER_VALUE = 'test';
export const TEST_ORDER_EMAIL = 'althakeel.com@gmail.com';

function normalize(value) {
  return String(value || '').trim().toLowerCase();
}

function isTestText(value) {
  const parts = normalize(value).split(/[\s,]+/).filter(Boolean);
  return parts.length > 0 && parts.every((part) => part === TEST_ORDER_VALUE);
}

/**
 * A checkout is a test order when the name and the free-text address inputs are
 * "test" and the email is the fixed test email.
 */
export function matchesTestCustomer(contact, { pickup = false } = {}) {
  if (!contact) return false;
  if (normalize(contact.name) !== TEST_ORDER_VALUE) return false;
  if (normalize(contact.email) !== TEST_ORDER_EMAIL) return false;
  if (pickup) return true;

  if (!isTestText(contact.address || contact.street)) return false;
  const district = normalize(contact.district);
  return !district || district === TEST_ORDER_VALUE || district === normalize(contact.state);
}
