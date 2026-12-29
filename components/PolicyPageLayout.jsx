export default function PolicyPageLayout({ children, dir }) {
  return (
    <div className="w-full bg-white" dir={dir}>
      <div className="storefront-navbar-inner py-10 min-h-[60vh]">
        {children}
      </div>
    </div>
  );
}
