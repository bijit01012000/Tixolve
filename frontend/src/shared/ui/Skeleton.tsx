import { clsx } from 'clsx'

interface SkeletonProps {
  className?: string
  width?:     string
  height?:    string
}

export function Skeleton({ className, width, height }: SkeletonProps) {
  return (
    <span
      role="presentation"
      aria-hidden="true"
      className={clsx('skeleton block', className)}
      style={{ width, height }}
    />
  )
}

export function SkeletonText({ lines = 1, className }: { lines?: number; className?: string }) {
  return (
    <div className={clsx('flex flex-col gap-2', className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={clsx('h-3 rounded', i === lines - 1 && lines > 1 ? 'w-3/5' : 'w-full')}
        />
      ))}
    </div>
  )
}

export function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 px-4 py-3" aria-hidden="true">
      <Skeleton className="h-4 w-24 rounded" />
      <Skeleton className="h-4 flex-1 rounded" />
      <Skeleton className="h-5 w-20 rounded" />
      <Skeleton className="h-5 w-16 rounded" />
      <Skeleton className="h-4 w-28 rounded" />
    </div>
  )
}
