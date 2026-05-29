import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as deviceApi from '../../api/deviceApi';
import * as subscriptionApi from '../../api/subscriptionApi';
import { useTranslation } from 'react-i18next';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';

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
        ACTIVE: 'bg-green-100 text-green-800',
        SOLD: 'bg-gray-100 text-gray-800',
        DRAFT: 'bg-yellow-100 text-yellow-800'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
}

export default function IndividualDashboardPage() {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const [devices, setDevices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [actionLoading, setActionLoading] = useState(null);
    const [activeTab, setActiveTab] = useState('ACTIVE');
    const [planSettings, setPlanSettings] = useState(null);
    const [planLoading, setPlanLoading] = useState(true);

    // Load devices on mount
    useEffect(() => {
        let cancelled = false;

        async function load() {
            setLoading(true);
            setError(null);
            try {
                const res = await deviceApi.listMyDevices({ limit: 100 });
                if (!cancelled) setDevices(res.data || []);
            } catch (err) {
                if (!cancelled) setError(err.message || 'Failed to load devices');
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
        let cancelled = false;

        async function loadPlanSettings() {
            setPlanLoading(true);
            try {
                const res = await subscriptionApi.getSubscriptionSettings();
                if (!cancelled) setPlanSettings(res.data || null);
            } catch (err) {
                if (!cancelled) console.error('Failed to load plan settings', err);
            } finally {
                if (!cancelled) setPlanLoading(false);
            }
        }

        loadPlanSettings();
        return () => {
            cancelled = true;
        };
    }, []);

    // Mark device as stolen
    async function markAsStolenDevice(deviceId) {
        if (!window.confirm('Mark this device as stolen? This action cannot be undone.')) return;

        setActionLoading(`stolen-${deviceId}`);
        try {
            // For now, we'll update status to SOLD (as a workaround)
            // In a real app, you'd have a dedicated endpoint for marking as stolen
            setDevices(prev =>
                prev.map(d => d.id === deviceId ? { ...d, status: 'SOLD' } : d)
            );
            // If you have a dedicated API endpoint, uncomment this:
            // await deviceApi.markAsStolenDevice(deviceId);
        } catch (err) {
            setError(err.message || 'Failed to mark device as stolen');
        } finally {
            setActionLoading(null);
        }
    }

    async function handleCreateOffer(deviceId) {
        setActionLoading(`agreement-${deviceId}`);
        try {
            navigate(`/seller/devices/${deviceId}`, {
                state: {
                    initialMode: 'SELL',
                    from: '/individual/dashboard'
                }
            });
        } finally {
            setActionLoading(null);
        }
    }

    const soldDevices = devices.filter((d) => {
        const hasAgreement = Boolean(d.agreements?.length);
        return d.status === 'SOLD' || hasAgreement;
    });

    const activeDevices = devices.filter((d) => !soldDevices.some((s) => s.id === d.id));
    const canAddDevice = true;

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <LoadingLogo fullScreen />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header Section */}
                <div className="mb-8">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <div>
                            <h1 className="text-3xl font-bold text-gray-900">
                                {t('individualDashboard.title', 'My Device')}
                            </h1>
                            <p className="mt-1 text-gray-600">
                                {t('individualDashboard.subtitle', 'Manage your device and create selling agreements')}
                            </p>
                        </div>
                        <div>
                                <Link
                                to={canAddDevice ? '/seller/devices/new' : '#'}
                                onClick={(e) => !canAddDevice && e.preventDefault()}
                                className={`inline-flex items-center px-4 py-2 rounded-lg transition-colors ${canAddDevice
                                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                                        : 'bg-gray-300 text-gray-500 cursor-not-allowed opacity-60'
                                    }`}
                            >
                                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                {t('individualDashboard.addDevice', 'Add Device')}
                            </Link>
                        </div>
                    </div>
                </div>

                {error && <ErrorAlert className="mb-6" message={error} />}

                <div className="mb-6">
                    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                            <h2 className="text-lg font-semibold text-gray-900">{t('individualDashboard.planInfoTitle', 'Individual Plan & Fees')}</h2>
                            <p className="text-sm text-gray-600 mt-1">{t('individualDashboard.planInfoSubtitle', 'See your current device registration and extra-device fees.')}</p>
                        </div>
                        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="rounded-lg border border-gray-200 bg-white p-4">
                                <p className="text-sm text-gray-500">{t('individualDashboard.registerDeviceFee', 'Device registration fee')}</p>
                                <p className="mt-2 text-xl font-semibold text-gray-900">{planLoading ? '...' : `${planSettings?.registerDeviceFee ?? '-'} ${planSettings?.currency || 'RWF'}`}</p>
                            </div>
                            <div className="rounded-lg border border-gray-200 bg-white p-4">
                                <p className="text-sm text-gray-500">{t('individualDashboard.extraDeviceFee', 'Extra device fee')}</p>
                                <p className="mt-2 text-xl font-semibold text-gray-900">{planLoading ? '...' : `${planSettings?.extraDeviceFee ?? '-'} ${planSettings?.currency || 'RWF'}`}</p>
                            </div>
                            <div className="rounded-lg border border-gray-200 bg-white p-4">
                                <p className="text-sm text-gray-500">{t('individualDashboard.stolenDeviceFee', 'Stolen device reporting fee')}</p>
                                <p className="mt-2 text-xl font-semibold text-gray-900">{planLoading ? '...' : `${planSettings?.stolenDeviceFee ?? '-'} ${planSettings?.currency || 'RWF'}`}</p>
                            </div>
                            <div className="rounded-lg border border-gray-200 bg-white p-4">
                                <p className="text-sm text-gray-500">{t('individualDashboard.shopMonthlyFee', 'Shop monthly subscription')}</p>
                                <p className="mt-2 text-xl font-semibold text-gray-900">{planLoading ? '...' : `${planSettings?.monthlyFee ?? '-'} ${planSettings?.currency || 'RWF'}`}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="mb-6">
                    <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
                        <button
                            type="button"
                            onClick={() => setActiveTab('ACTIVE')}
                            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'ACTIVE'
                                ? 'bg-blue-600 text-white'
                                : 'text-gray-700 hover:bg-gray-50'
                                }`}
                        >
                            {t('individualDashboard.activeTab', 'Active')} ({activeDevices.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('SOLD')}
                            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'SOLD'
                                ? 'bg-blue-600 text-white'
                                : 'text-gray-700 hover:bg-gray-50'
                                }`}
                        >
                            {t('individualDashboard.soldTab', 'Sold')} ({soldDevices.length})
                        </button>
                    </div>
                </div>

                {/* Active Devices */}
                {activeTab === 'ACTIVE' && (
                <div className="mb-8">
                    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
                        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                            <h2 className="text-lg font-semibold text-gray-900">
                                {t('individualDashboard.activeDevices', 'Active Device')}
                            </h2>
                            <p className="text-sm text-gray-600 mt-1">
                                {activeDevices.length === 0
                                    ? t('individualDashboard.noActiveDevices', 'You have not registered a device yet.')
                                    : `${activeDevices.length} device available`}
                            </p>
                        </div>

                        {activeDevices.length === 0 ? (
                            <div className="px-6 py-12 text-center">
                                <svg className="h-12 w-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                </svg>
                                <p className="text-gray-600 mb-4">
                                    {t('individualDashboard.noDeviceMsg', 'Start by registering your device')}
                                </p>
                                <Link
                                    to="/seller/devices/new"
                                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                                >
                                    {t('individualDashboard.registerDevice', 'Register Device')}
                                </Link>
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-200">
                                {activeDevices.map((device) => (
                                    <div key={device.id} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-3 mb-2">
                                                    <h3 className="text-lg font-semibold text-gray-900">
                                                        {device.title || `${device.deviceType?.name || 'Device'} #${device.id.slice(0, 8)}`}
                                                    </h3>
                                                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(device.status)}`}>
                                                        {device.status}
                                                    </span>
                                                </div>
                                                <p className="text-sm text-gray-600 mb-1">
                                                    {t('individualDashboard.type', 'Type')}: {device.deviceType?.name || 'Unknown'}
                                                </p>
                                                <p className="text-sm text-gray-500">
                                                    {t('common.createdAt', 'Created')}: {formatDate(device.createdAt, i18n.language)}
                                                </p>
                                            </div>

                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => handleCreateOffer(device.id)}
                                                    disabled={actionLoading === `agreement-${device.id}`}
                                                    className="px-3 py-2 bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors text-sm font-medium disabled:opacity-60"
                                                >
                                                    {actionLoading === `agreement-${device.id}` ? '...' : t('individualDashboard.createAgreement', 'Create Offer')}
                                                </button>

                                                <button
                                                    onClick={() => markAsStolenDevice(device.id)}
                                                    disabled={actionLoading === `stolen-${device.id}`}
                                                    className="px-3 py-2 bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition-colors text-sm font-medium disabled:opacity-60"
                                                >
                                                    {actionLoading === `stolen-${device.id}` ? '...' : t('individualDashboard.markStolen', 'Mark Stolen')}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
                )}

                {/* Sold Devices */}
                {activeTab === 'SOLD' && (
                    <div>
                        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
                            <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                                <h2 className="text-lg font-semibold text-gray-900">
                                    {t('individualDashboard.soldDevices', 'Sold Devices')}
                                </h2>
                                <p className="text-sm text-gray-600 mt-1">
                                    {soldDevices.length === 0
                                        ? t('individualDashboard.noSoldDevices', 'No sold devices yet.')
                                        : `${soldDevices.length} device(s)`}
                                </p>
                            </div>
                            {soldDevices.length > 0 && (
                                <div className="divide-y divide-gray-200">
                                    {soldDevices.map((device) => {
                                        const agreementId = device.agreements?.[0]?.id || null;

                                        return (
                                            <div key={device.id} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                                                <div className="flex items-start justify-between gap-4">
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-3 mb-2">
                                                            <h3 className="text-lg font-semibold text-gray-900">
                                                                {device.title || `${device.deviceType?.name || 'Device'} #${device.id.slice(0, 8)}`}
                                                            </h3>
                                                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(device.status)}`}>
                                                                {device.status}
                                                            </span>
                                                        </div>
                                                        <p className="text-sm text-gray-600 mb-1">
                                                            {t('individualDashboard.type', 'Type')}: {device.deviceType?.name || 'Unknown'}
                                                        </p>
                                                        <p className="text-sm text-gray-500">
                                                            {t('common.createdAt', 'Created')}: {formatDate(device.createdAt, i18n.language)}
                                                        </p>
                                                    </div>

                                                    {agreementId && (
                                                        <Link
                                                            to={`/agreements/${agreementId}/pdf`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="px-3 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors text-sm font-medium"
                                                        >
                                                            {t('individualDashboard.viewAgreement', 'View Agreement')}
                                                        </Link>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
