import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as sellerApi from '../../api/sellerApi';
import * as deviceApi from '../../api/deviceApi';
import * as agreementApi from '../../api/agreementApi';
import * as subscriptionApi from '../../api/subscriptionApi';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { formatApiError } from '../../utils/formatters';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import { Button } from '@/components/ui/button';

function safeDate(value) {
    if (!value) return 0;
    const d = new Date(value);
    const t = d.getTime();
    return Number.isNaN(t) ? 0 : t;
}

function formatDate(value, lang = 'en-US') {
    if (!value) return '-';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    const locale = lang === 'rw' ? 'rw-RW' : 'en-US';
    return d.toLocaleDateString(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function getStatusColor(status) {
    const colors = {
        PENDING: 'bg-yellow-100 text-yellow-800',
        ACCEPTED: 'bg-green-100 text-green-800',
        REJECTED: 'bg-red-100 text-red-800',
        COMPLETED: 'bg-blue-100 text-blue-800',
        ACTIVE: 'bg-green-100 text-green-800',
        SOLD: 'bg-gray-100 text-gray-800'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
}

export default function SellerDashboardPage() {
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const [devices, setDevices] = useState([]);
    const [agreements, setAgreements] = useState([]);
    const [stats, setStats] = useState(null);
    const [subscription, setSubscription] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [nowTs, setNowTs] = useState(() => Date.now());

    const [claimLoading, setClaimLoading] = useState(false);

    // Extract subscription data early
    const subscriptionSettings = subscription?.settings || null;
    const activeSubscription = subscription?.activeSubscription || null;
    const pendingClaim = subscription?.pendingClaim || null;

    // Check user type and subscription status
    const isIndividual = user?.type === 'INDIVIDUAL';
    const isShop = user?.type === 'SHOP';
    const hasActiveSubscription = Boolean(activeSubscription);
    const subscriptionExpired = activeSubscription && new Date(activeSubscription.endAt) < new Date();

    // For individuals: always allow creating devices (they pay fees)
    // For shops: only allow if they have active non-expired subscription
    const canCreateDevice = isIndividual || (isShop && hasActiveSubscription && !subscriptionExpired);

    const showSubscriptionCard = !loading && !activeSubscription;

    useEffect(() => {
        let cancelled = false;

        async function load() {
            setLoading(true);
            setError(null);
            try {
                const [statsRes, devicesRes, agreementsRes, subscriptionRes] = await Promise.all([
                    sellerApi.getDashboardStats(),
                    deviceApi.listMyDevices({ limit: 4 }),
                    agreementApi.listSoldAgreements({ limit: 4 }),
                    subscriptionApi.getMySubscription()
                ]);

                if (cancelled) return;
                setStats(statsRes?.data || null);
                setDevices(devicesRes?.data || []);
                setAgreements(agreementsRes?.data || []);
                setSubscription(subscriptionRes?.data || null);
            } catch (err) {
                if (!cancelled) setError(formatApiError(err));
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        load();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        const id = setInterval(() => setNowTs(Date.now()), 60 * 1000);
        return () => clearInterval(id);
    }, []);

    const subscriptionCountdown = useMemo(() => {
        if (!activeSubscription?.endAt) return null;
        const endMs = safeDate(activeSubscription.endAt);
        if (!endMs) return null;

        const msPerDay = 24 * 60 * 60 * 1000;
        const diff = endMs - nowTs;
        const daysRemaining = Math.max(0, Math.ceil(diff / msPerDay));

        return {
            daysRemaining,
            startAt: activeSubscription.startAt,
            endAt: activeSubscription.endAt
        };
    }, [activeSubscription, nowTs]);

    async function onClaimSubscription() {
        setClaimLoading(true);
        setError(null);
        try {
            await subscriptionApi.claimSubscription();
            const refreshed = await subscriptionApi.getMySubscription();
            setSubscription(refreshed?.data || null);
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setClaimLoading(false);
        }
    }

    const deviceStats = useMemo(() => {
        if (!stats) return { total: 0, sold: 0, available: 0 };
        const { total, sold, active } = stats.devices;
        return { total, sold, available: active };
    }, [stats]);

    const agreementStats = useMemo(() => {
        if (!stats) return { pending: 0, accepted: 0, other: 0, total: 0 };
        const { total, pending, accepted } = stats.agreements;
        return { pending, accepted, other: total - pending - accepted, total };
    }, [stats]);

    const recentDevices = useMemo(() => {
        return [...devices]
            .sort((a, b) => safeDate(b.createdAt) - safeDate(a.createdAt))
            .slice(0, 4);
    }, [devices]);

    const recentAgreements = useMemo(() => {
        return [...agreements]
            .sort((a, b) => safeDate(b.createdAt) - safeDate(a.createdAt))
            .slice(0, 4);
    }, [agreements]);

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-0">
                {/* Header Section */}
                <div className="mb-8">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <div>
                            <h1 className="text-3xl font-bold text-gray-900">{t('sellerDashboard.title', 'Seller Dashboard')}</h1>
                            <p className="mt-1 text-gray-600">{t('sellerDashboard.subtitle', 'Manage your devices and track sales agreements')}</p>
                        </div>
                        <div className="flex flex-col gap-3">
                            <div className="flex flex-wrap gap-3">
                                <Link
                                    to={canCreateDevice ? '/seller/devices/new' : '#'}
                                    onClick={(e) => !canCreateDevice && e.preventDefault()}
                                    className={`inline-flex items-center px-4 py-2 rounded-lg transition-colors ${canCreateDevice
                                            ? 'bg-blue-600 text-white hover:bg-blue-700'
                                            : 'bg-gray-300 text-gray-500 cursor-not-allowed opacity-60'
                                        }`}
                                >
                                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                    </svg>
                                    {t('sellerDashboard.createDevice', 'Create Device')}
                                </Link>
                                <Link
                                    to="/seller/devices"
                                    className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                                >
                                    {t('sellerDashboard.viewAllDevices', 'View All Devices')}
                                </Link>
                                <Link
                                    to="/agreements"
                                    className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                                >
                                    {t('sellerDashboard.viewAgreements', 'View Agreements')}
                                </Link>
                            </div>
                            {!canCreateDevice && (
                                <div className="text-red-600 text-sm font-medium">
                                    {isShop && !hasActiveSubscription && (
                                        <>⚠️ {t('sellerDashboard.subscriptionRequired', 'You need an active subscription to create devices.')}</>
                                    )}
                                    {isShop && subscriptionExpired && (
                                        <>⚠️ {t('sellerDashboard.subscriptionExpired', 'Your subscription has expired. Please renew to create devices.')}</>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {error && (
                    <ErrorAlert className="mb-6" message={error} />
                )}

                {loading && (
                    <div className="flex justify-center py-12">
                        <LoadingLogo />
                    </div>
                )}

                {!loading && !error && (
                    <>
                        {activeSubscription && (
                            <div className="mb-8 bg-white rounded-lg border border-green-200 shadow-sm overflow-hidden">
                                <div className="px-6 py-4 border-b border-green-200 bg-green-50">
                                    <h2 className="text-lg font-semibold text-green-900">{t('sellerDashboard.subscription', 'Subscription')}</h2>
                                    <p className="text-sm text-green-800 mt-1">{t('sellerDashboard.activeDesc', 'Your subscription is active.')}</p>
                                </div>
                                <div className="p-6">
                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                        <div className="rounded-lg border border-gray-200 p-4">
                                            <p className="text-xs text-gray-500">{t('sellerDashboard.daysRemaining', 'Days remaining')}</p>
                                            <p className={`text-2xl font-bold ${subscriptionCountdown?.daysRemaining <= 3 ? 'text-red-600' : 'text-gray-900'}`}>
                                                {subscriptionCountdown?.daysRemaining ?? '-'}
                                            </p>
                                        </div>
                                        <div className="rounded-lg border border-gray-200 p-4">
                                            <p className="text-xs text-gray-500">{t('sellerDashboard.startDate', 'Start date')}</p>
                                            <p className="text-lg font-semibold text-gray-900">{formatDate(subscriptionCountdown?.startAt || activeSubscription.startAt, i18n.language)}</p>
                                        </div>
                                        <div className="rounded-lg border border-gray-200 p-4">
                                            <p className="text-xs text-gray-500">{t('sellerDashboard.endDate', 'End date')}</p>
                                            <p className="text-lg font-semibold text-gray-900">{formatDate(subscriptionCountdown?.endAt || activeSubscription.endAt, i18n.language)}</p>
                                        </div>
                                        <div className="rounded-lg border border-gray-200 p-4">
                                            <p className="text-xs text-gray-500">{t('sellerDashboard.status', 'Status')}</p>
                                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                                {t('sellerDashboard.activeStatus', 'ACTIVE')}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {showSubscriptionCard && (
                            <div className="mb-8 bg-white rounded-lg border border-amber-200 shadow-sm overflow-hidden">
                                <div className="px-6 py-4 border-b border-amber-200 bg-amber-50">
                                    <h2 className="text-lg font-semibold text-amber-900">{t('sellerDashboard.subscriptionRequired', 'Subscription required')}</h2>
                                    <p className="text-sm text-amber-800 mt-1">
                                        {t('sellerDashboard.subscriptionRequiredDesc', 'You need to have an active subscription to use this service.')}
                                    </p>
                                </div>
                                <div className="p-6">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div className="rounded-lg border border-gray-200 p-4">
                                            <p className="text-xs text-gray-500">{t('components.subscriptionGate.monthlyFee', 'Monthly fee')}</p>
                                            <p className="text-xl font-bold text-gray-900">
                                                {subscriptionSettings?.monthlyFee ?? 2000} {subscriptionSettings?.currency || 'RWF'}
                                            </p>
                                        </div>
                                        <div className="rounded-lg border border-gray-200 p-4">
                                            <p className="text-xs text-gray-500">{t('components.subscriptionGate.payTo', 'Pay to number')}</p>
                                            <p className="text-xl font-bold text-gray-900">
                                                {subscriptionSettings?.paymentNumber || '0791689396'}
                                            </p>
                                        </div>
                                        <div className="rounded-lg border border-gray-200 p-4">
                                            <p className="text-xs text-gray-500">{t('components.subscriptionGate.receiverNames', 'Receiver names')}</p>
                                            <p className="text-lg font-semibold text-gray-900">
                                                {(subscriptionSettings?.receiverNames || '').trim() || '-'}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                        <div className="text-sm text-gray-600">
                                            {pendingClaim
                                                ? t('sellerDashboard.claimSent', { date: formatDate(pendingClaim.createdAt, i18n.language) })
                                                : t('sellerDashboard.defaultClaimInfo', 'After you pay, click the button to claim your subscription.')}
                                        </div>

                                        <Button
                                            onClick={onClaimSubscription}
                                            loading={claimLoading}
                                            disabled={Boolean(pendingClaim)}
                                        >
                                            {t('sellerDashboard.claimSubscription', 'Claim subscription')}
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Stats Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                            {/* Devices Stats */}
                            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-lg font-semibold text-gray-900">{t('sellerDashboard.devicesOverview', 'Devices Overview')}</h2>
                                    <div className="bg-blue-50 rounded-lg p-2">
                                        <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                </div>
                                <div className="grid grid-cols-3 gap-4">
                                    <div>
                                        <p className="text-sm text-gray-500">{t('common.total', 'Total')}</p>
                                        <p className="text-2xl font-bold text-gray-900">{deviceStats.total}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">{t('sellerDashboard.available', 'Available')}</p>
                                        <p className="text-2xl font-bold text-green-600">{deviceStats.available}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">{t('sellerDashboard.sold', 'Sold')}</p>
                                        <p className="text-2xl font-bold text-gray-600">{deviceStats.sold}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Agreements Stats */}
                            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-lg font-semibold text-gray-900">{t('sellerDashboard.agreementsOverview', 'Agreements Overview')}</h2>
                                    <div className="bg-purple-50 rounded-lg p-2">
                                        <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                        </svg>
                                    </div>
                                </div>
                                <div className="grid grid-cols-4 gap-4">
                                    <div>
                                        <p className="text-sm text-gray-500">{t('common.total', 'Total')}</p>
                                        <p className="text-2xl font-bold text-gray-900">{agreementStats.total}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">{t('sellerDashboard.pending', 'Pending')}</p>
                                        <p className="text-2xl font-bold text-yellow-600">{agreementStats.pending}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">{t('sellerDashboard.confirmed', 'Confirmed')}</p>
                                        <p className="text-2xl font-bold text-green-600">{agreementStats.accepted}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">{t('sellerDashboard.other', 'Other')}</p>
                                        <p className="text-2xl font-bold text-gray-600">{agreementStats.other}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Recent Items Grid */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* Recent Devices */}
                            <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                                <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                                    <h2 className="text-lg font-semibold text-gray-900">{t('sellerDashboard.recentDevices', 'Recent Devices')}</h2>
                                    <Link to="/seller/devices" className="text-sm text-blue-600 hover:text-blue-700">
                                        {t('sellerDashboard.viewAll', 'View all →')}
                                    </Link>
                                </div>
                                <div className="divide-y divide-gray-200">
                                    {recentDevices.length === 0 ? (
                                        <div className="px-6 py-8 text-center text-gray-500">
                                            {t('sellerDashboard.noDevices', 'No devices yet. Create your first device!')}
                                        </div>
                                    ) : (
                                        recentDevices.map((device) => (
                                            <Link
                                                key={device.id}
                                                to={`/seller/devices/${device.id}`}
                                                className="block px-6 py-4 hover:bg-gray-50 transition-colors"
                                            >
                                                <div className="flex items-center justify-between mb-1">
                                                    <h3 className="font-medium text-gray-900">
                                                        {device.deviceType?.name || 'Device'}
                                                    </h3>
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(device.status)}`}>
                                                        {device.status}
                                                    </span>
                                                </div>
                                                <p className="text-sm text-gray-600 mb-1">
                                                    {device.title || device.id}
                                                </p>
                                                {device.createdAt && (
                                                    <p className="text-xs text-gray-400">
                                                        {t('sellerDevices.created', 'Created')}: {formatDate(device.createdAt, i18n.language)}
                                                    </p>
                                                )}
                                            </Link>
                                        ))
                                    )}
                                </div>
                            </div>

                            {/* Recent Agreements */}
                            <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                                <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                                    <h2 className="text-lg font-semibold text-gray-900">{t('sellerDashboard.recentAgreements', 'Recent Agreements')}</h2>
                                    <Link to="/agreements" className="text-sm text-blue-600 hover:text-blue-700">
                                        {t('sellerDashboard.viewAll', 'View all →')}
                                    </Link>
                                </div>
                                <div className="divide-y divide-gray-200">
                                    {recentAgreements.length === 0 ? (
                                        <div className="px-6 py-8 text-center text-gray-500">
                                            {t('sellerDashboard.noAgreements', 'No agreements yet.')}
                                        </div>
                                    ) : (
                                        recentAgreements.map((agreement) => (
                                            <Link
                                                key={agreement.id}
                                                to={`/agreements/${agreement.id}/pdf`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="block px-6 py-4 hover:bg-gray-50 transition-colors"
                                            >
                                                <div className="flex items-center justify-between mb-1">
                                                    <h3 className="font-medium text-gray-900">
                                                        {agreement.device?.title || agreement.device?.deviceType?.name || 'Agreement'}
                                                    </h3>
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(agreement.status)}`}>
                                                        {agreement.status}
                                                    </span>
                                                </div>
                                                <p className="text-sm text-gray-600 mb-1">
                                                    Amount: {agreement.price} {agreement.currency}
                                                </p>
                                                <p className="text-xs text-gray-400">
                                                    ID: <code>{agreement.id.slice(0, 8)}...</code>
                                                </p>
                                            </Link>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}