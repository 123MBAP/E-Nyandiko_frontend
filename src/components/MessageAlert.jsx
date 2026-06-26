import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { OFFLINE_MESSAGE, SERVER_MESSAGE } from '@/api/apiClient';

const VARIANTS = {
    error: {
        wrapper: 'bg-red-50 border-red-400 text-red-700',
        title: 'text-red-800',
        accent: 'text-red-600'
    },
    success: {
        wrapper: 'bg-green-50 border-green-400 text-green-700',
        title: 'text-green-800',
        accent: 'text-green-600'
    },
    warning: {
        wrapper: 'bg-amber-50 border-amber-400 text-amber-700',
        title: 'text-amber-800',
        accent: 'text-amber-600'
    },
    info: {
        wrapper: 'bg-blue-50 border-blue-400 text-blue-700',
        title: 'text-blue-800',
        accent: 'text-blue-600'
    }
};

function isRetryableMessage(msg) {
    const text = String(msg || '');
    return text.includes('No internet connection') || text.includes('Server is not responding') ||
        text.includes(OFFLINE_MESSAGE) || text.includes(SERVER_MESSAGE) ||
        text.toLowerCase().includes('database server is unreachable') ||
        text.toLowerCase().includes('database is running') ||
        text.toLowerCase().includes('database connection failed') ||
        text.toLowerCase().includes('timed out');
}

function normalizeLines(value) {
    if (!value) return [];
    if (Array.isArray(value)) {
        return value.flatMap((item) => normalizeLines(item));
    }
    if (typeof value === 'string') {
        return [value];
    }
    if (typeof value === 'object') {
        if (value.formErrors || value.fieldErrors) {
            return [
                ...normalizeLines(value.formErrors),
                ...normalizeLines(value.fieldErrors)
            ];
        }
        if (value.message) {
            return [value.message];
        }
        return Object.entries(value).flatMap(([, item]) =>
            normalizeLines(item)
        );
    }
    return [String(value)];
}

export default function MessageAlert({
    variant = 'error',
    title,
    message,
    messages,
    onRetry,
    onClose,
    className,
    retryLabel,
    closeLabel,
    children
}) {
    const { t } = useTranslation();
    const theme = VARIANTS[variant] || VARIANTS.error;

    const lines = normalizeLines(messages ?? message).filter(Boolean);
    if (lines.length === 0 && !children) return null;

    const showRetry = lines.some(isRetryableMessage);
    const finalRetryLabel = retryLabel || t('components.errorAlert.retry', 'Retry');
    const finalCloseLabel = closeLabel || t('common.close', 'Close');

    function handleRetry() {
        if (typeof onRetry === 'function') {
            onRetry();
            return;
        }
        window.location.reload();
    }

    return (
        <div className={cn('border-l-4 p-4 rounded-md', theme.wrapper, className)}>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                    {title && <p className={cn('text-sm font-semibold', theme.title)}>{title}</p>}
                    {lines.length > 0 && (
                        <div className="space-y-1">
                            {lines.map((line, index) => (
                                <p key={`${line}-${index}`} className="text-sm wrap-break-word">{line}</p>
                            ))}
                        </div>
                    )}
                    {children}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    {showRetry && (
                        <Button type="button" variant="outline" size="sm" onClick={handleRetry}>
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className={theme.accent}
                            >
                                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                                <path d="M21 3v6h-6" />
                            </svg>
                            {finalRetryLabel}
                        </Button>
                    )}

                    {onClose && (
                        <Button type="button" variant="outline" size="sm" onClick={onClose}>
                            {finalCloseLabel}
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}