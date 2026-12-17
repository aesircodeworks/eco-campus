import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const field =
  'min-w-0 max-w-full accent-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input data-slot="input" className={cn(field, className)} {...props} />
}

// Use the device's native mobile chooser, including its keyboard and search.
export function NativeSelect({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      data-slot="native-select"
      className={cn(field, 'touch-manipulation', className)}
      {...props}
    />
  )
}
