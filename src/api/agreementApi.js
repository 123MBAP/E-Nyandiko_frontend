import { apiClient, OFFLINE_MESSAGE, SERVER_MESSAGE } from './apiClient';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';



function isOffline() {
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

function getToken() {
    return localStorage.getItem('en_token');
}

export function createAgreement(payload) {
    return apiClient.request('/agreements', { method: 'POST', body: payload });
}

export function listSoldAgreements(params = {}) {
    const query = new URLSearchParams(params).toString();
    const path = query ? `/agreements/sold?${query}` : '/agreements/sold';
    return apiClient.request(path, { method: 'GET' });
}

export function listBoughtAgreements(params = {}) {
    const query = new URLSearchParams(params).toString();
    const path = query ? `/agreements/bought?${query}` : '/agreements/bought';
    return apiClient.request(path, { method: 'GET' });
}

export function confirmAgreement(agreementId) {
    return apiClient.request(`/agreements/${agreementId}/confirm`, { method: 'PATCH' });
}

export function getAgreementById(agreementId) {
    return apiClient.request(`/agreements/${agreementId}`, { method: 'GET' });
}

export function getAgreementDocumentToken(agreementId) {
    return apiClient.request(`/agreements/${agreementId}/document-token`, { method: 'GET' });
}

export function deleteAgreement(agreementId) {
    return apiClient.request(`/agreements/${agreementId}`, { method: 'DELETE' });
}

export async function getAgreementDocumentPdf(agreementId, approvalToken = '') {
    const token = getToken();
    const qs = new URLSearchParams();
    if (approvalToken) qs.set('token', String(approvalToken));
    qs.set('_t', String(Date.now())); // Cache buster to force fresh download
    const tokenQuery = '?' + qs.toString();

    let res;
    try {
        res = await fetch(`${API_BASE_URL}/agreements/${agreementId}/document${tokenQuery}`, {
            method: 'GET',
            headers: {
                Accept: 'application/pdf'
                ,...(token ? { Authorization: `Bearer ${token}` } : {})
            }
        });
    } catch (err) {
        throw createNetworkError(err);
    }

    if (!res.ok) {
        // Try to read JSON error from API, else fall back to status.
        const isUpstreamDown = res.status === 502 || res.status === 503 || res.status === 504;
        let message = isUpstreamDown ? SERVER_MESSAGE : `Request failed (${res.status})`;
        try {
            const contentType = res.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
                const payload = await res.json();
                if (payload?.message) message = payload.message;
            }
        } catch {
            // ignore
        }
        const err = new Error(message);
        err.status = res.status;
        if (isUpstreamDown) {
            err.code = 'SERVER_UNREACHABLE';
            err.isServerUnreachable = true;
        }
        throw err;
    }

    return res.blob();
}

export async function publicGetAgreement(agreementId, approvalToken) {
    const token = approvalToken ? String(approvalToken) : '';
    const qs = `?token=${encodeURIComponent(token)}`;

    let res;
    try {
        res = await fetch(`${API_BASE_URL}/agreements/${encodeURIComponent(agreementId)}/public${qs}`, {
            method: 'GET',
            headers: {
                Accept: 'application/json'
            }
        });
    } catch (err) {
        throw createNetworkError(err);
    }

    const payload = await res.json().catch(() => null);
    if (!res.ok) {
        const isUpstreamDown = res.status === 502 || res.status === 503 || res.status === 504;
        const message = isUpstreamDown
            ? SERVER_MESSAGE
            : (payload?.message || `Request failed (${res.status})`);
        const err = new Error(message);
        err.status = res.status;
        if (isUpstreamDown) {
            err.code = 'SERVER_UNREACHABLE';
            err.isServerUnreachable = true;
        }
        throw err;
    }

    return payload;
}

export async function publicConfirmAgreement(agreementId, approvalToken) {
    let res;
    try {
        res = await fetch(`${API_BASE_URL}/agreements/${encodeURIComponent(agreementId)}/public-confirm`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json'
            },
            body: JSON.stringify({ token: String(approvalToken || '') })
        });
    } catch (err) {
        throw createNetworkError(err);
    }

    const payload = await res.json().catch(() => null);
    if (!res.ok) {
        const isUpstreamDown = res.status === 502 || res.status === 503 || res.status === 504;
        const message = isUpstreamDown
            ? SERVER_MESSAGE
            : (payload?.message || `Request failed (${res.status})`);
        const err = new Error(message);
        err.status = res.status;
        if (isUpstreamDown) {
            err.code = 'SERVER_UNREACHABLE';
            err.isServerUnreachable = true;
        }
        throw err;
    }

    return payload;
}
