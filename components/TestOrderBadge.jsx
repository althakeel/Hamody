export default function TestOrderBadge({ order, className = '' }) {
  if (order?.isTestOrder !== true) return null;
  return (
    <span
      dir="ltr"
      className={`inline-block w-fit whitespace-nowrap rounded-full bg-fuchsia-600 px-2 py-0.5 font-sans text-[10px] font-bold text-white ${className}`.trim()}
      title="Test order: no stock deduction or Zoho sync"
    >
      TEST ORDER
    </span>
  );
}
