export function LoadFailure({ what, reason, backHref, backLabel }: { what: string; reason?: string; backHref: string; backLabel: string }) {
  return (
    <div className="p-8 max-w-xl mx-auto text-center">
      <h1 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Could not load this {what} right now</h1>
      <p className="text-sm text-gray-500 mb-4">The server could not reach the farm database. Your data is not affected. Please refresh in a moment.</p>
      <a href="" className="text-sm text-[#176B4A] underline mr-3">Try again</a>
      <a href={backHref} className="text-sm text-[#176B4A] underline">{backLabel}</a>
      {reason && <p className="mt-6 text-[11px] text-gray-300">server: {reason}</p>}
    </div>
  );
}
