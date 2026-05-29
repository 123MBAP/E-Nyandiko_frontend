import { useCallback, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/authApi';
import { AuthContext } from './auth-context';

const TOKEN_KEY = 'en_token';
const USER_KEY = 'en_user';

function normalizeUser(user) {
    if (!user) return null;
    const typeMap = { BUYER: 'INDIVIDUAL', SELLER: 'SHOP' };
    return {
        ...user,
        type: typeMap[user.type] || user.type
    };
}

function readStoredAuth() {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    const user = rawUser ? normalizeUser(JSON.parse(rawUser)) : null;
    return { token, user };
}

export function AuthProvider({ children }) {
    const [{ token, user }, setState] = useState(() => readStoredAuth());

    useEffect(() => {
        if (token) localStorage.setItem(TOKEN_KEY, token);
        else localStorage.removeItem(TOKEN_KEY);

        if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
        else localStorage.removeItem(USER_KEY);
    }, [token, user]);

    const logout = useCallback(() => {
        setState({ token: null, user: null });
    }, []);

    const login = useCallback(async ({ email, password }) => {
        const res = await authApi.login({ email, password });
        const data = res?.data;
        setState({ token: data.token, user: normalizeUser(data.user) });
        return data;
    }, []);

    const clientLogin = useCallback(async ({ identifier, pin }) => {
        const res = await authApi.clientLogin({ identifier, pin });
        const data = res?.data;
        setState({ token: data.token, user: normalizeUser(data.user) });
        return data;
    }, []);

    const register = useCallback(async ({ email, phone, fullName, password, businessName, type = 'INDIVIDUAL' }) => {
        const res = await authApi.register({ email, phone, fullName, password, businessName, type });
        return res?.data;
    }, []);

    const clientRegister = useCallback(async ({ email, phone, fullName, password, type = 'INDIVIDUAL' }) => {
        const res = await authApi.clientRegister({ email, phone, fullName, password, type });
        return res?.data;
    }, []);

    const updateUser = useCallback((nextUser) => {
        setState((prev) => ({
            ...prev,
            user: normalizeUser({ ...(prev.user || {}), ...(nextUser || {}) })
        }));
    }, []);

    const refreshUser = useCallback(async () => {
        const res = await authApi.getMe();
        const data = res?.data;
        if (data) updateUser(data);
        return data;
    }, [updateUser]);

    const value = useMemo(() => {
        return {
            token,
            user,
            isAuthenticated: Boolean(token && user),
            type: user?.type || null,
            login,
            clientLogin,
            register,
            clientRegister,
            updateUser,
            refreshUser,
            logout
        };
    }, [token, user, login, clientLogin, register, clientRegister, updateUser, refreshUser, logout]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
