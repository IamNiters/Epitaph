import { useId, type ReactNode } from 'react'

/** Keeps the tooltip reachable when its button is disabled. */
export function BlockedControl({ reason, children }: { reason?: string; children: ReactNode }) {
  const tooltipId = useId()
  if (!reason) return children

  return (
    <span
      tabIndex={0}
      aria-describedby={tooltipId}
      onPointerDown={(event) => event.stopPropagation()}
      className="group/blocked relative inline-flex shrink-0 cursor-not-allowed rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 [&>button]:pointer-events-none"
    >
      {children}
      <span
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none invisible absolute bottom-full right-0 z-50 mb-1 w-max max-w-48 rounded-lg bg-stone-900 px-2 py-1 text-left text-[11px] font-medium text-white shadow-lg group-hover/blocked:visible group-focus/blocked:visible dark:bg-stone-100 dark:text-stone-900"
      >
        {reason}
      </span>
    </span>
  )
}
