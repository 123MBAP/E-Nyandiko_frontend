import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import logo from '../images/E-Nyandiko.png';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import * as subscriptionApi from '@/api/subscriptionApi';
import SellerSubscriptionGate from '@/components/SellerSubscriptionGate';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import { formatApiError } from '@/utils/formatters';

export default function DashboardLayout() {
    const { t } = useTranslation();
    const { user, logout, type } = useAuth();
    const location = useLocation();
    const isShop = type === 'SHOP';
    const isProfilePage = location.pathname === '/profile';

    const [subscription, setSubscription] = useState(null);
    const [subLoading, setSubLoading] = useState(isShop);
    const [subError, setSubError] = useState(null);
    const [claimLoading, setClaimLoading] = useState(false);

    const activeSubscription = subscription?.activeSubscription || null;
    const hasActiveSubscription = Boolean(activeSubscription);
    const subscriptionExpired = activeSubscription && new Date(activeSubscription.endAt) < new Date();

    const isBlocked = isShop && !isProfilePage && (!hasActiveSubscription || subscriptionExpired);

    useEffect(() => {
        if (!isShop) return;
        let cancelled = false;

        async function fetchSub() {
            setSubLoading(true);
            setSubError(null);
            try {
                const res = await subscriptionApi.getMySubscription();
                if (!cancelled) {
                    setSubscription(res?.data || null);
                }
            } catch (err) {
                if (!cancelled) {
                    setSubError(formatApiError(err));
                }
            } finally {
                if (!cancelled) {
                    setSubLoading(false);
                }
            }
        }

        fetchSub();
        return () => {
            cancelled = true;
        };
    }, [isShop]);

    async function onClaimSubscription() {
        setClaimLoading(true);
        setSubError(null);
        try {
            await subscriptionApi.claimSubscription();
            const refreshed = await subscriptionApi.getMySubscription();
            setSubscription(refreshed?.data || null);
        } catch (err) {
            setSubError(formatApiError(err));
        } finally {
            setClaimLoading(false);
        }
    }
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [supportOpen, setSupportOpen] = useState(false);
    const supportRef = useRef(null);

    function closeSidebar() {
        setSidebarOpen(false);
    }

    const getNavLinkClass = ({ isActive }) => {
        return `flex items-center px-3 py-2 text-xs font-medium rounded-none transition-colors ${isActive
            ? 'bg-gray-100 text-gray-900 border-l-2 border-gray-900'
            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
        }`;
    };

    useEffect(() => {
        function onDocClick(event) {
            if (!supportRef.current) return;
            if (!supportRef.current.contains(event.target)) {
                setSupportOpen(false);
            }
        }

        document.addEventListener('mousedown', onDocClick);
        return () => document.removeEventListener('mousedown', onDocClick);
    }, []);

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header - More Compact */}
            <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
                <div className="px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-14">
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                className="inline-flex items-center justify-center p-1.5 rounded-none text-gray-500 hover:text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-1 focus:ring-gray-400 lg:hidden"
                                aria-controls="sidebar-nav"
                                aria-expanded={sidebarOpen}
                                onClick={() => setSidebarOpen((value) => !value)}
                            >
                                <span className="sr-only">{t('sidebar.openSidebar', 'Open sidebar')}</span>
                                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                            </button>

                            <Link to="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                                <img className="h-7 w-auto" src={logo} alt="E-Nyandiko" />
                                <span className="text-base font-semibold text-gray-900">E-Nyandiko</span>
                            </Link>
                        </div>

                        <div className="flex items-center gap-2">
                            {/* Support Dropdown - Minimal */}
                            <div ref={supportRef} className="relative hidden sm:block">
                                <button
                                    type="button"
                                    onClick={() => setSupportOpen((value) => !value)}
                                    className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50 rounded-none transition-colors"
                                    aria-haspopup="menu"
                                    aria-expanded={supportOpen}
                                >
                                    <svg className="h-3.5 w-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    {t('sidebar.support', 'Support')}
                                    <svg className="h-3.5 w-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>

                                {supportOpen && (
                                    <div role="menu" className="absolute right-0 mt-1 w-48 bg-white border border-gray-200 shadow-sm overflow-hidden">
                                        <Link to="/help" onClick={() => setSupportOpen(false)} className="block px-3 py-2 text-xs text-gray-700 hover:bg-gray-50">
                                            {t('sidebar.help', 'Help')}
                                        </Link>
                                        <Link to="/how-it-works" onClick={() => setSupportOpen(false)} className="block px-3 py-2 text-xs text-gray-700 hover:bg-gray-50">
                                            {t('sidebar.howItWorks', 'How it works')}
                                        </Link>
                                    </div>
                                )}
                            </div>

                            {/* User Info - Compact */}
                            {user?.email && (
                                <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 bg-gray-50 rounded-none border border-gray-200">
                                    <svg className="h-3.5 w-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                    </svg>
                                    <span className="text-xs text-gray-700">{user.email}</span>
                                </div>
                            )}

                            {/* User Type Badge */}
                            <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 bg-gray-50 rounded-none border border-gray-200">
                                <svg className="h-3.5 w-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                <span className="text-xs text-gray-700">{type || '-'}</span>
                            </div>

                            <LanguageSwitcher />

                            <button
                                type="button"
                                onClick={logout}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-red-600 rounded-none hover:bg-red-50 transition-colors"
                            >
                                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                                </svg>
                                <span className="hidden sm:inline">{t('sidebar.logout', 'Logout')}</span>
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            <div className="flex">
                {/* Sidebar - Sharp Minimal */}
                <aside
                    id="sidebar-nav"
                    className={`fixed left-0 top-14 bottom-0 transform lg:translate-x-0 z-20 w-56 bg-white border-r border-gray-200 transition-transform duration-200 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
                >
                    <nav className="h-full flex flex-col">
                        <div className="lg:hidden flex items-center justify-end px-3 py-2 border-b border-gray-200">
                            <button
                                type="button"
                                className="inline-flex items-center justify-center p-1.5 rounded-none text-gray-500 hover:text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-1 focus:ring-gray-400"
                                onClick={closeSidebar}
                                aria-label="Close sidebar"
                            >
                                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        <div className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
                            {type === 'ADMIN' && (
                                <>
                                    <div className="px-3 pt-2 pb-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                                        {t('sidebar.admin', 'Admin')}
                                    </div>

                                    <NavLink to="/admin/device-types" onClick={closeSidebar} className={({ isActive }) => getNavLinkClass({ isActive })}>
                                        <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                        </svg>
                                        {t('sidebar.deviceTypes', 'Device Types')}
                                    </NavLink>

                                    <NavLink to="/admin/subscribers" onClick={closeSidebar} className={({ isActive }) => getNavLinkClass({ isActive })}>
                                        <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                                        </svg>
                                        {t('sidebar.subscribers', 'Subscribers')}
                                    </NavLink>

                                    <NavLink to="/admin/users" onClick={closeSidebar} className={({ isActive }) => getNavLinkClass({ isActive })}>
                                        <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                                        </svg>
                                        {t('sidebar.users', 'Users')}
                                    </NavLink>

                                    <NavLink to="/admin/reports" onClick={closeSidebar} className={({ isActive }) => getNavLinkClass({ isActive })}>
                                        <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17v-2a4 4 0 014-4h6m0 0l-3 3m3-3l-3-3M3 7a2 2 0 012-2h6a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
                                        </svg>
                                        {t('sidebar.reports', 'Reports')}
                                    </NavLink>
                                </>
                            )}

                            {type === 'SHOP' && (
                                <>
                                    <NavLink to="/seller/dashboard" end onClick={closeSidebar} className={({ isActive }) => getNavLinkClass({ isActive })}>
                                        <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                                        </svg>
                                        {t('sidebar.dashboard', 'Dashboard')}
                                    </NavLink>
                                    <NavLink to="/seller/devices" onClick={closeSidebar} className={({ isActive }) => getNavLinkClass({ isActive })}>
                                        <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                        </svg>
                                        {t('sidebar.devices', 'Devices')}
                                    </NavLink>
                                </>
                            )}

                            {type === 'INDIVIDUAL' && (
                                <NavLink to="/individual/dashboard" onClick={closeSidebar} className={({ isActive }) => getNavLinkClass({ isActive })}>
                                    <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                                    </svg>
                                    {t('sidebar.dashboard', 'Dashboard')}
                                </NavLink>
                            )}

                            {(type === 'SHOP' || type === 'INDIVIDUAL') && (
                                <NavLink to="/agreements" onClick={closeSidebar} className={({ isActive }) => getNavLinkClass({ isActive })}>
                                    <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                    {t('sidebar.agreements', 'Agreements')}
                                </NavLink>
                            )}

                            <NavLink to="/profile" end onClick={closeSidebar} className={({ isActive }) => getNavLinkClass({ isActive })}>
                                <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                                {t('sidebar.profile', 'Profile')}
                            </NavLink>

                            <div className="px-3 pt-3 pb-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                                {t('sidebar.support', 'Support')}
                            </div>

                            <NavLink to="/help" onClick={closeSidebar} className={({ isActive }) => getNavLinkClass({ isActive })}>
                                <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                {t('sidebar.help', 'Help')}
                            </NavLink>

                            <NavLink to="/how-it-works" onClick={closeSidebar} className={({ isActive }) => getNavLinkClass({ isActive })}>
                                <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                {t('sidebar.howItWorks', 'How it works')}
                            </NavLink>
                        </div>

                        <div className="p-2 border-t border-gray-200">
                            <button
                                type="button"
                                className="w-full flex items-center px-3 py-2 text-xs font-medium text-red-600 rounded-none hover:bg-red-50 transition-colors"
                                onClick={() => {
                                    closeSidebar();
                                    logout();
                                }}
                            >
                                <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                                </svg>
                                {t('sidebar.logout', 'Logout')}
                            </button>
                        </div>
                    </nav>
                </aside>

                {sidebarOpen && <div className="fixed inset-0 bg-black bg-opacity-30 z-10 lg:hidden" onClick={closeSidebar} />}

                <main className="flex-1 min-w-0 lg:ml-56">
                    {subLoading ? (
                        <div className="flex justify-center py-12">
                            <LoadingLogo />
                        </div>
                    ) : subError ? (
                        <div className="p-6">
                            <ErrorAlert message={subError} />
                        </div>
                    ) : isBlocked ? (
                        <SellerSubscriptionGate
                            subscription={subscription}
                            onClaim={onClaimSubscription}
                            claimLoading={claimLoading}
                        />
                    ) : (
                        <Outlet />
                    )}
                </main>
            </div>
        </div>
    );
}