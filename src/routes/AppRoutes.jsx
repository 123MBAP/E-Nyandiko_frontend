import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

import DashboardLayout from '../layouts/DashboardLayout';
import AdminLayout from '../layouts/AdminLayout';

import HomePage from '../pages/HomePage';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';
import ResetPasswordPage from '../pages/auth/ResetPasswordPage';
import VerifyEmailPage from '../pages/auth/VerifyEmailPage';
import VerifyCodePage from '../pages/auth/VerifyCodePage';
import DeviceTypesPage from '../pages/admin/DeviceTypesPage';
import SubscribersPage from '../pages/admin/SubscribersPage';
import PlansPage from '../pages/admin/PlansPage';
import SubscriptionReportsPage from '../pages/admin/SubscriptionReportsPage';
import AdminUsersPage from '../pages/admin/AdminUsersPage';
import CreateDevicePage from '../pages/seller/CreateDevicePage';
import ConfirmAgreementPage from '../pages/buyer/ConfirmAgreementPage';
import ProfilePage from '../pages/ProfilePage';
import SellerDashboardPage from '../pages/seller/SellerDashboardPage';
import SellerDevicesPage from '../pages/seller/SellerDevicesPage';
import SellerDeviceDetailPage from '../pages/seller/SellerDeviceDetailPage';
import IndividualDashboardPage from '../pages/individual/IndividualDashboardPage';
import AgreementsPage from '../pages/AgreementsPage';
import AgreementPdfPage from '@/pages/AgreementPdfPage';
import AgreementApprovePage from '@/pages/AgreementApprovePage';
import HelpPage from '../pages/HelpPage';
import HowItWorksPage from '../pages/HowItWorksPage';

function RequireAuth({ children }) {
    const { isAuthenticated } = useAuth();
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    return children;
}

function RequireRole({ role, children }) {
    const { type } = useAuth();
    // Legacy support - map old roles to types
    const typeMap = { 'SELLER': 'SHOP', 'BUYER': 'INDIVIDUAL', 'ADMIN': 'ADMIN' };
    const requiredType = typeMap[role] || role;
    if (type !== requiredType) return <Navigate to="/" replace />;
    return children;
}

function RequireType({ type, children }) {
    const { type: userType } = useAuth();
    const allowedTypes = Array.isArray(type) ? type : [type];
    if (!userType || !allowedTypes.includes(userType)) {
        return <Navigate to="/" replace />;
    }
    return children;
}

export default function AppRoutes() {
    return (
        <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/client/register" element={<Navigate to="/register" replace />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-code" element={<VerifyCodePage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />

            {/* Public email-link approval (no login required) */}
            <Route path="/agreements/:id/approve" element={<AgreementApprovePage />} />

            <Route
                path="/"
                element={
                    <RequireAuth>
                        <DashboardLayout />
                    </RequireAuth>
                }
            >
                <Route index element={<HomePage />} />

                <Route path="profile" element={<ProfilePage />} />

                <Route path="agreements" element={<AgreementsPage />} />
                <Route path="agreements/:id/pdf" element={<AgreementPdfPage />} />

                <Route
                    path="admin"
                    element={
                        <RequireType type="ADMIN">
                            <AdminLayout />
                        </RequireType>
                    }
                >
                    <Route index element={<Navigate to="device-types" replace />} />
                    <Route path="device-types" element={<DeviceTypesPage />} />
                    <Route path="plans" element={<PlansPage />} />
                    <Route path="subscribers" element={<SubscribersPage />} />
                    <Route path="users" element={<AdminUsersPage />} />
                    <Route path="reports" element={<SubscriptionReportsPage />} />
                </Route>

                <Route
                    path="seller/devices/new"
                    element={
                        <RequireType type={['SHOP', 'INDIVIDUAL']}>
                            <CreateDevicePage />
                        </RequireType>
                    }
                />

                <Route
                    path="seller/dashboard"
                    element={
                        <RequireType type="SHOP">
                            <SellerDashboardPage />
                        </RequireType>
                    }
                />

                <Route
                    path="seller/devices"
                    element={
                        <RequireType type={['SHOP', 'INDIVIDUAL']}>
                            <SellerDevicesPage />
                        </RequireType>
                    }
                />

                <Route
                    path="seller/devices/:id"
                    element={
                        <RequireType type={['SHOP', 'INDIVIDUAL']}>
                            <SellerDeviceDetailPage />
                        </RequireType>
                    }
                />

                <Route
                    path="individual/dashboard"
                    element={
                        <RequireType type="INDIVIDUAL">
                            <IndividualDashboardPage />
                        </RequireType>
                    }
                />

                <Route
                    path="buyer/agreements/confirm"
                    element={<ConfirmAgreementPage />}
                />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}
