import i18n from '../i18n';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const TOKEN_KEY = 'en_token';
const USER_KEY = 'en_user';

export const OFFLINE_MESSAGE = i18n.t('components.errorAlert.offline', 'No internet connection. Connect to the internet and try again.');
export const SERVER_MESSAGE = i18n.t('components.errorAlert.server', 'Server is not responding. Please try again later.');

function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

function clearStoredAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}

function isOffline() {
    // navigator.onLine is best-effort; treat false as offline.
    return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function createNetworkError(cause) {
    const offline = isOffline();
    const err = new Error(offline ? OFFLINE_MESSAGE : SERVER_MESSAGE);
    err.code = offline ? 'OFFLINE' : 'SERVER_UNREACHABLE';
    err.isNetworkError = true;
    err.isOffline = offline;
    err.isServerUnreachable = !offline;
    err.cause = cause;
    return err;
}

async function request(path, { method = 'GET', body, headers } = {}) {
    const token = getToken();

    let res;
    try {
        res = await fetch(`${API_BASE_URL}${path}`, {
            method,
            headers: {
                ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                ...(headers || {})
            },
            body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined
        });
    } catch (err) {
        throw createNetworkError(err);
    }

    const contentType = res.headers.get('content-type') || '';
    const payload = contentType.includes('application/json') ? await res.json() : null;

    if (!res.ok) {
        // Auto-logout when token is expired/invalid
        if (res.status === 401 && token) {
            clearStoredAuth();
            if (window.location?.pathname !== '/login') {
                window.location.replace('/login');
            }
        }

        const isUpstreamDown = res.status === 502 || res.status === 503 || res.status === 504;
        const message = isUpstreamDown
            ? SERVER_MESSAGE
            : (payload?.message || `Request failed (${res.status})`);
        const errors = payload?.errors || null;
        const error = new Error(message);
        error.status = res.status;
        error.errors = errors;
        if (isUpstreamDown) {
            error.code = 'SERVER_UNREACHABLE';
            error.isServerUnreachable = true;
        }
        throw error;
    }

    return payload;
}

export const apiClient = {
    request
};
