// shadcn/ui New York button, sized for the viewer's touch controls.
import type { ComponentProps } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const standard =
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] font-semibold no-underline transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0 [&_svg]:size-[18px]'
const buttonVariants = cva(
  'touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary [&_svg]:pointer-events-none',
  {
    variants: {
      variant: {
        control: 'disabled:cursor-default',
        default: cn(standard, 'bg-primary text-primary-foreground hover:bg-primary/90'),
        secondary: cn(standard, 'bg-accent text-primary hover:bg-primary/15'),
        segment: cn(standard, 'gap-1.5 transition-none'),
        ghost: cn(standard, 'text-foreground hover:bg-accent hover:text-primary'),
      },
      size: {
        control: '',
        default: 'min-h-[44px] px-3 text-[14px]',
        icon: 'size-[44px] text-[14px]',
        segment: 'min-w-0 shrink',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}
