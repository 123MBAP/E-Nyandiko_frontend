import { apiClient } from './apiClient';

export function listDeviceTypes() {
    return apiClient.request('/device-types', { method: 'GET' });
}

export function createDeviceType(payload) {
    return apiClient.request('/device-types', { method: 'POST', body: payload });
}

export function updateDeviceType(deviceTypeId, payload) {
    return apiClient.request(`/device-types/${deviceTypeId}`, { method: 'PUT', body: payload });
}

export function deleteDeviceType(deviceTypeId) {
    return apiClient.request(`/device-types/${deviceTypeId}`, { method: 'DELETE' });
}

export function addDeviceField(deviceTypeId, payload) {
    return apiClient.request(`/device-types/${deviceTypeId}/fields`, { method: 'POST', body: payload });
}

export function updateDeviceField(deviceTypeId, fieldId, payload) {
    return apiClient.request(`/device-types/${deviceTypeId}/fields/${fieldId}`, { method: 'PUT', body: payload });
}

export function deleteDeviceField(deviceTypeId, fieldId) {
    return apiClient.request(`/device-types/${deviceTypeId}/fields/${fieldId}`, { method: 'DELETE' });
}
