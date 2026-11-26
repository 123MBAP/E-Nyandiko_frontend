import { apiClient } from './apiClient';

export function register(payload) {
    return apiClient.request('/auth/register', { method: 'POST', body: payload });
}

export function clientRegister(payload) {
    return apiClient.request('/auth/client/register', { method: 'POST', body: payload });
}

export function login(payload) {
    return apiClient.request('/auth/login', { method: 'POST', body: payload });
}

export function clientLogin(payload) {
    return apiClient.request('/auth/client/login', { method: 'POST', body: payload });
}

// `email` is optional but should be sent whenever known: codes are checked against that account.
function withEmail(body, email) {
    return email ? { ...body, email } : body;
}

export function verifyEmail(token, email) {
    return apiClient.request('/auth/verify-email', { method: 'POST', body: withEmail({ token }, email) });
}

export function forgotPassword(email) {
    return apiClient.request('/auth/forgot-password', { method: 'POST', body: { email } });
}

export function verifyResetToken(token, email) {
    return apiClient.request('/auth/verify-reset-token', { method: 'POST', body: withEmail({ token }, email) });
}

export function resetPassword(token, password, email) {
    return apiClient.request('/auth/reset-password', { method: 'POST', body: withEmail({ token, password }, email) });
}

export function resendVerification(userId) {
    const body =
        typeof userId === 'string'
            ? { userId }
            : {
                userId: userId?.userId,
                email: userId?.email
            };

    return apiClient.request('/auth/resend-verification', { method: 'POST', body });
}

export function getMe() {
    return apiClient.request('/auth/me', { method: 'GET' });
}

export function updateMe(data) {
    return apiClient.request('/auth/me', { method: 'PATCH', body: data });
}
