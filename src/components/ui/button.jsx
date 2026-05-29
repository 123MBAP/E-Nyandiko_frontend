import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98]',
    {
        variants: {
            variant: {
                // Primary action buttons (like Submit, Save, Create)
                default: 'bg-blue-600 text-white shadow-sm hover:bg-blue-700 focus:ring-blue-500',

                // Destructive actions (Delete, Remove, Cancel)
                destructive: 'bg-red-600 text-white shadow-sm hover:bg-red-700 focus:ring-red-500',

                // Outline buttons (Secondary actions, Cancel)
                outline: 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-400 focus:ring-blue-500',

                // Secondary buttons (Alternative actions)
                secondary: 'bg-gray-100 text-gray-700 border border-gray-200 hover:bg-gray-200 hover:border-gray-300 focus:ring-gray-500',

                // Ghost buttons (Minimal actions)
                ghost: 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 focus:ring-gray-500',

                // Link buttons (Navigation, text-based actions)
                link: 'text-blue-600 underline-offset-4 hover:underline hover:text-blue-700 focus:ring-blue-500',

                // Success actions (Confirm, Approve)
                success: 'bg-green-600 text-white shadow-sm hover:bg-green-700 focus:ring-green-500',

                // Warning actions (Caution, Archive)
                warning: 'bg-amber-600 text-white shadow-sm hover:bg-amber-700 focus:ring-amber-500',
            },
            size: {
                default: 'h-10 px-4 py-2 text-sm',
                sm: 'h-8 px-3 text-xs',
                lg: 'h-12 px-6 text-base',
                xl: 'h-14 px-8 text-lg',
                icon: 'h-10 w-10',
                'icon-sm': 'h-8 w-8',
            },
            fullWidth: {
                true: 'w-full',
                false: '',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
            fullWidth: false,
        },
    }
)

const Button = React.forwardRef(
    (
        {
            className,
            variant,
            size,
            asChild = false,
            fullWidth = false,
            loading = false,
            loadingText,
            children,
            disabled,
            onClick,
            ...props
        },
        ref
    ) => {
        const isDisabled = Boolean(disabled || loading)
        // When `asChild` is true, Radix Slot requires exactly one React element child.
        // JSX formatting can introduce extra whitespace-string children, so we normalize.
        const slottedChild = asChild
            ? React.Children.toArray(children).find((child) => React.isValidElement(child))
            : null

        // If `asChild` is requested but we don't have a valid element child,
        // fall back to a normal <button> to avoid runtime crashes.
        const canSlot = Boolean(asChild && slottedChild)
        const Comp = canSlot ? Slot : 'button'
        // Don't inject extra siblings (spinner) or replace the child with text in `asChild` mode.
        const content = canSlot
            ? slottedChild
            : (loading && loadingText ? loadingText : children)

        function handleClick(event) {
            if (isDisabled) {
                event.preventDefault()
                event.stopPropagation()
                return
            }
            onClick?.(event)
        }

        return (
            <Comp
                className={cn(
                    buttonVariants({ variant, size, fullWidth }),
                    loading && 'disabled:cursor-wait',
                    className
                )}
                ref={ref}
                disabled={asChild ? undefined : isDisabled}
                aria-disabled={isDisabled ? true : undefined}
                aria-busy={loading ? true : undefined}
                onClick={handleClick}
                {...props}
            >
                {canSlot ? content : (
                    <>
                        {loading && (
                            <svg
                                className="animate-spin h-4 w-4"
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                            >
                                <circle
                                    className="opacity-25"
                                    cx="12"
                                    cy="12"
                                    r="10"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                />
                                <path
                                    className="opacity-75"
                                    fill="currentColor"
                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                />
                            </svg>
                        )}
                        {content}
                    </>
                )}
            </Comp>
        )
    }
)
Button.displayName = 'Button'

export { Button }