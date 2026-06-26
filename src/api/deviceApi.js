import { apiClient } from './apiClient';

export function createDevice({ deviceTypeId, title, fields, images }) {
    const form = new FormData();
    form.append('deviceTypeId', deviceTypeId);
    if (title) form.append('title', title);
    if (fields) form.append('fields', JSON.stringify(fields));
    if (images && images.length > 0) {
        for (const file of images) form.append('images', file);
    }

    return apiClient.request('/devices', { method: 'POST', body: form });
}

export function listMyDevices(params = {}) {
    const query = new URLSearchParams(params).toString();
    const path = query ? `/devices?${query}` : '/devices';
    return apiClient.request(path, { method: 'GET' });
}


export function getMyDevice(deviceId) {
    return apiClient.request(`/devices/${deviceId}`, { method: 'GET' });
}

export function updateDevice(deviceId, { title, fields, images }) {
    const form = new FormData();
    if (title) form.append('title', title);
    if (fields) form.append('fields', JSON.stringify(fields));
    if (images && images.length > 0) {
        for (const file of images) {
            if (file instanceof File) {
                form.append('images', file);
            }
        }
    }

    return apiClient.request(`/devices/${deviceId}`, {
        method: 'PATCH',
        body: form
    });
}

export function deleteDevice(deviceId) {
    return apiClient.request(`/devices/${deviceId}`, {
        method: 'DELETE'
    });
}

export function grantExchangeAccess(deviceId, grantedToSellerId) {
    return apiClient.request(`/devices/${deviceId}/exchange-access`, {
        method: 'POST',
        body: { grantedToSellerId }
    });
}

export function revokeExchangeAccess(deviceId) {
    return apiClient.request(`/devices/${deviceId}/exchange-access`, {
        method: 'DELETE'
    });
}

export function listSharedExchangeDevices() {
    return apiClient.request('/devices/shared/exchange-access', { method: 'GET' });
}
