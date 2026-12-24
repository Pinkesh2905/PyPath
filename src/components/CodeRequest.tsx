/** Django code answers an address. This shows which one the browser opens. */
export const CodeRequest = ({ url }: { url: string }) => (
  <p className="flex flex-wrap items-center gap-x-2 text-[16px] text-soft">
    The browser opens
    <span className="rounded-chip bg-lift px-2 py-0.5 font-mono text-[15px] font-semibold text-ink">{url}</span>
  </p>
)
