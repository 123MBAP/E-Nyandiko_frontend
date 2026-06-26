import { cn } from '@/lib/utils'

export default function LoadingLogo({ fullScreen = false, label = null, className }) {
    const ariaLabel = label || 'Loading'

    return (
        <div
            className={cn(
                'flex flex-col items-center justify-center gap-3',
                fullScreen && 'fixed inset-0 bg-gray-900 text-white z-[9999]',
                className
            )}
            role="status"
            aria-live="polite"
            aria-busy="true"
            aria-label={ariaLabel}
        >
            <div className="flex gap-3 items-center justify-center" aria-hidden="true">
                <div className="w-4 h-4 rounded-full bg-gray-900 hover:bg-gray-800 transition-colors animate-[beep_1.4s_ease-in-out_infinite_both] [animation-delay:0s]"></div>
                <div className="w-4 h-4 rounded-full bg-gray-900 hover:bg-gray-800 transition-colors animate-[beep_1.4s_ease-in-out_infinite_both] [animation-delay:0.2s]"></div>
                <div className="w-4 h-4 rounded-full bg-gray-900 hover:bg-gray-800 transition-colors animate-[beep_1.4s_ease-in-out_infinite_both] [animation-delay:0.4s]"></div>
            </div>
            {label ? <span className="text-white/70">{label}</span> : null}
        </div>
    )
}