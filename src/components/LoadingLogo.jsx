import logo from '@/images/enyandiko_logo.png'
import { cn } from '@/lib/utils'

export default function LoadingLogo({ fullScreen = false, label = null, className }) {
    const ariaLabel = label || 'Loading'

    return (
        <div
            className={cn('loading', fullScreen && 'loading--fullscreen', className)}
            role="status"
            aria-live="polite"
            aria-busy="true"
            aria-label={ariaLabel}
        >
            <div className="loading__logo" aria-hidden="true">
                <img className="loading__img" src={logo} alt="" />
            </div>
            {label ? <span className="muted">{label}</span> : null}
        </div>
    )
}
