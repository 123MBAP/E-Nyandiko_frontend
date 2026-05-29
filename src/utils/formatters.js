import { OFFLINE_MESSAGE, SERVER_MESSAGE } from '@/api/apiClient';

export function formatApiError(err) {
    if (!err) return 'Unknown error';
    if (typeof err === 'string') return err;

    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (offline) {
        return OFFLINE_MESSAGE;
    }

    const code = err.code || err?.cause?.code;
    if (code === 'OFFLINE' || err.isOffline) {
        return OFFLINE_MESSAGE;
    }

    if (code === 'SERVER_UNREACHABLE' || err.isServerUnreachable) {
        return SERVER_MESSAGE;
    }

    const status = err.status;
    if (status === 502 || status === 503 || status === 504) {
        return SERVER_MESSAGE;
    }

    // If the API provided structured validation errors, show them clearly.
    const errors = err.errors || err?.cause?.errors;
    if (errors) {
        try {
            const collectMessages = (value, prefix = '') => {
                if (!value) return [];
                if (Array.isArray(value)) {
                    return value.flatMap((item) => collectMessages(item, prefix));
                }
                if (typeof value === 'string') {
                    return [prefix ? `${prefix}: ${value}` : value];
                }
                if (typeof value === 'object') {
                    if (Array.isArray(value.formErrors) || value.fieldErrors) {
                        return [
                            ...collectMessages(value.formErrors, prefix),
                            ...collectMessages(value.fieldErrors, prefix)
                        ];
                    }

                    if (value.message) {
                        return [prefix ? `${prefix}: ${value.message}` : value.message];
                    }

                    return Object.entries(value).flatMap(([k, v]) => collectMessages(v, prefix ? `${prefix}.${k}` : k));
                }

                return [prefix ? `${prefix}: ${String(value)}` : String(value)];
            };

            const msgs = collectMessages(errors).filter(Boolean).join('; ');
            if (msgs) return msgs;
        } catch {
            // ignore formatting errors and fall back to generic message
        }
    }

    return err.message || 'Request failed';
}
