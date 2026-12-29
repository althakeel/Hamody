// Keeps the label in place (hidden) so the button does not change size while loading.
export default function ButtonLoader({ loading = false, className = '', children }) {
  return (
    <span className="relative inline-flex items-center justify-center">
      <span className={`${className} transition-opacity duration-150 ${loading ? 'opacity-0' : ''}`}>
        {children}
      </span>
      {loading ? (
        <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <span className="h-[18px] w-[18px] shrink-0 animate-spin rounded-full border-2 border-[#05090D]/20 border-t-[#05090D]" />
        </span>
      ) : null}
    </span>
  )
}
