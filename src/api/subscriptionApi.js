import { apiClient } from './apiClient';

export function getSubscriptionSettings() {
    return apiClient.request('/subscriptions/settings', { method: 'GET' });
}

export function updateSubscriptionSettings(payload) {
    return apiClient.request('/subscriptions/settings', { method: 'PUT', body: payload });
}

export function getMySubscription() {
    return apiClient.request('/subscriptions/me', { method: 'GET' });
}

export function claimSubscription() {
    return apiClient.request('/subscriptions/claim', { method: 'POST' });
}

export function adminListSellers() {
    return apiClient.request('/subscriptions/admin/sellers', { method: 'GET' });
}

export function adminDeleteSeller(sellerId) {
    return apiClient.request(`/subscriptions/admin/sellers/${encodeURIComponent(sellerId)}`, { method: 'DELETE' });
}

export function adminListClaims({ status } = {}) {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return apiClient.request(`/subscriptions/admin/claims${qs}`, { method: 'GET' });
}

export function adminApproveClaim(claimId) {
    return apiClient.request(`/subscriptions/admin/claims/${claimId}/approve`, { method: 'POST' });
}

export function adminRejectClaim(claimId) {
    return apiClient.request(`/subscriptions/admin/claims/${claimId}/reject`, { method: 'POST' });
}

export function adminReport({ month, year }) {
    const qs = `?month=${encodeURIComponent(month)}&year=${encodeURIComponent(year)}`;
    return apiClient.request(`/subscriptions/admin/report${qs}`, { method: 'GET' });
}
