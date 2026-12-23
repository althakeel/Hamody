export const FREE_DELIVERY_THRESHOLD_AED = 150;
export const STANDARD_DELIVERY_FEE_AED = 15;

export const FREE_DELIVERY_STATEMENT = {
  en: 'Free standard delivery applies to orders with a qualifying merchandise total of AED 150 or more. Orders below AED 150 have a standard delivery charge of AED 15. Any exclusions, express-delivery charges, remote-area charges or Cash on Delivery fees will be displayed at checkout before the customer places the order.',
  ar: 'التوصيل العادي مجاني للطلبات التي يبلغ مجموع بضاعتها المؤهلة 150 درهم أو أكثر. الطلبات الأقل من 150 درهم عليها رسوم توصيل عادي 15 درهم. تظهر أي استثناءات أو رسوم توصيل سريع أو رسوم مناطق نائية أو رسوم الدفع عند الاستلام عند الدفع قبل أن يقدّم العميل الطلب.',
};

export function getFreeDeliveryStatement(isArabic = false) {
  return isArabic ? FREE_DELIVERY_STATEMENT.ar : FREE_DELIVERY_STATEMENT.en;
}

export function getFreeDeliveryThreshold(shippingSetting) {
  const configured = Number(shippingSetting?.freeShippingMin);
  if (Number.isFinite(configured) && configured > 0) return configured;
  return FREE_DELIVERY_THRESHOLD_AED;
}
