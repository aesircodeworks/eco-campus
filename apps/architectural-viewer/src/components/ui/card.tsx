import type { ComponentProps } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@/lib/utils'

export function Card({
  className,
  asChild = false,
  ...props
}: ComponentProps<'div'> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'div'
  return (
    <Comp
      data-slot="card"
      className={cn(
        'min-w-0 rounded-[16px] border border-solid border-foreground/10 bg-background text-foreground shadow-[var(--shadow)]',
        className,
      )}
      {...props}
    />
  )
}
