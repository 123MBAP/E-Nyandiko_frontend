import { apiClient } from './apiClient';

export function getProfile() {
    return apiClient.request('/sellers/profile', { method: 'GET' });
}

export function updateProfile(data) {
    return apiClient.request('/sellers/profile', { method: 'PATCH', body: data });
}

export function getDashboardStats() {
    return apiClient.request('/sellers/dashboard-stats', { method: 'GET' });
}

export function searchClients(query) {
    return apiClient.request(`/sellers/clients/search?q=${encodeURIComponent(query)}`, { method: 'GET' });
}

export function searchShops(query) {
    return apiClient.request(`/sellers/shops/search?q=${encodeURIComponent(query)}`, { method: 'GET' });
}
