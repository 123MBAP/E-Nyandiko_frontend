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
        ACTIVE: 'text-green-700 bg-green-50 border-green-200',
        SOLD: 'text-gray-700 bg-gray-50 border-gray-200',
        DRAFT: 'text-yellow-700 bg-yellow-50 border-yellow-200'
    };
    return colors[status] || 'text-gray-700 bg-gray-50 border-gray-200';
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

    async function markAsStolenDevice(deviceId) {
        if (!window.confirm('Mark this device as stolen? This action cannot be undone.')) return;

        setActionLoading(`stolen-${deviceId}`);
        try {
            setDevices(prev =>
                prev.map(d => d.id === deviceId ? { ...d, status: 'SOLD' } : d)
            );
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
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                {/* Header Section - Compact */}
                <div className="mb-6">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-semibold text-gray-900">
                                {t('individualDashboard.title', 'My Device')}
                            </h1>
                            <p className="mt-0.5 text-xs text-gray-500">
                                {t('individualDashboard.subtitle', 'Manage your device and create selling agreements')}
                            </p>
                        </div>
                        <div>
                            <Link
                                to={canAddDevice ? '/seller/devices/new' : '#'}
                                onClick={(e) => !canAddDevice && e.preventDefault()}
                                className={`inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-none transition-colors ${canAddDevice
                                        ? 'bg-gray-900 text-white hover:bg-gray-800'
                                        : 'bg-gray-200 text-gray-500 cursor-not-allowed opacity-60'
                                    }`}
                            >
                                <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
                                </svg>
                                {t('individualDashboard.addDevice', 'Add Device')}
                            </Link>
                        </div>
                    </div>
                </div>

                {error && <ErrorAlert className="mb-5" message={error} />}

                {/* Plan Info Card - Minimal */}
                <div className="mb-6">
                    <div className="bg-white border border-gray-200 shadow-sm overflow-hidden">
                        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                            <h2 className="text-sm font-semibold text-gray-900">{t('individualDashboard.planInfoTitle', 'Individual Plan & Fees')}</h2>
                            <p className="text-[10px] text-gray-500 mt-0.5">{t('individualDashboard.planInfoSubtitle', 'See your current device registration and extra-device fees.')}</p>
                        </div>
                        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div className="border border-gray-200 p-3">
                                <p className="text-[10px] text-gray-500 uppercase tracking-wider">{t('individualDashboard.registerDeviceFee', 'Registration fee')}</p>
                                <p className="mt-1 text-lg font-bold text-gray-900">{planLoading ? '...' : `${planSettings?.registerDeviceFee ?? '-'} ${planSettings?.currency || 'RWF'}`}</p>
                            </div>
                            <div className="border border-gray-200 p-3">
                                <p className="text-[10px] text-gray-500 uppercase tracking-wider">{t('individualDashboard.extraDeviceFee', 'Extra device fee')}</p>
                                <p className="mt-1 text-lg font-bold text-gray-900">{planLoading ? '...' : `${planSettings?.extraDeviceFee ?? '-'} ${planSettings?.currency || 'RWF'}`}</p>
                            </div>
                            <div className="border border-gray-200 p-3">
                                <p className="text-[10px] text-gray-500 uppercase tracking-wider">{t('individualDashboard.stolenDeviceFee', 'Stolen reporting fee')}</p>
                                <p className="mt-1 text-lg font-bold text-gray-900">{planLoading ? '...' : `${planSettings?.stolenDeviceFee ?? '-'} ${planSettings?.currency || 'RWF'}`}</p>
                            </div>
                            <div className="border border-gray-200 p-3">
                                <p className="text-[10px] text-gray-500 uppercase tracking-wider">{t('individualDashboard.shopMonthlyFee', 'Shop monthly fee')}</p>
                                <p className="mt-1 text-lg font-bold text-gray-900">{planLoading ? '...' : `${planSettings?.monthlyFee ?? '-'} ${planSettings?.currency || 'RWF'}`}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Tabs - Minimal */}
                <div className="mb-5">
                    <div className="inline-flex border border-gray-200 bg-white p-0.5">
                        <button
                            type="button"
                            onClick={() => setActiveTab('ACTIVE')}
                            className={`px-3 py-1.5 text-xs font-medium transition-colors rounded-none ${activeTab === 'ACTIVE'
                                ? 'bg-gray-900 text-white'
                                : 'text-gray-700 hover:bg-gray-50'
                                }`}
                        >
                            {t('individualDashboard.activeTab', 'Active')} ({activeDevices.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('SOLD')}
                            className={`px-3 py-1.5 text-xs font-medium transition-colors rounded-none ${activeTab === 'SOLD'
                                ? 'bg-gray-900 text-white'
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
                        <div className="bg-white border border-gray-200 overflow-hidden shadow-sm">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                                <h2 className="text-sm font-semibold text-gray-900">
                                    {t('individualDashboard.activeDevices', 'Active Device')}
                                </h2>
                                <p className="text-[10px] text-gray-500 mt-0.5">
                                    {activeDevices.length === 0
                                        ? t('individualDashboard.noActiveDevices', 'You have not registered a device yet.')
                                        : `${activeDevices.length} device available`}
                                </p>
                            </div>

                            {activeDevices.length === 0 ? (
                                <div className="px-4 py-12 text-center">
                                    <svg className="h-10 w-10 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                    </svg>
                                    <p className="text-xs text-gray-500 mb-3">
                                        {t('individualDashboard.noDeviceMsg', 'Start by registering your device')}
                                    </p>
                                    <Link
                                        to="/seller/devices/new"
                                        className="inline-flex items-center px-3 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-none hover:bg-gray-800 transition-colors"
                                    >
                                        {t('individualDashboard.registerDevice', 'Register Device')}
                                    </Link>
                                </div>
                            ) : (
                                <div className="divide-y divide-gray-100">
                                    {activeDevices.map((device) => (
                                        <div key={device.id} className="px-4 py-3 hover:bg-gray-50 transition-colors">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex-1">
                                                    <div className="flex items-center flex-wrap gap-2 mb-1">
                                                        <h3 className="text-sm font-semibold text-gray-900">
                                                            {device.title || `${device.deviceType?.name || 'Device'} #${device.id.slice(0, 8)}`}
                                                        </h3>
                                                        <span className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium border ${getStatusColor(device.status)}`}>
                                                            {device.status}
                                                        </span>
                                                    </div>
                                                    <p className="text-[10px] text-gray-500 mb-0.5">
                                                        {t('individualDashboard.type', 'Type')}: {device.deviceType?.name || 'Unknown'}
                                                    </p>
                                                    <p className="text-[10px] text-gray-400">
                                                        {t('common.createdAt', 'Created')}: {formatDate(device.createdAt, i18n.language)}
                                                    </p>
                                                </div>

                                                <div className="flex gap-1.5">
                                                    <button
                                                        onClick={() => handleCreateOffer(device.id)}
                                                        disabled={actionLoading === `agreement-${device.id}`}
                                                        className="px-2.5 py-1 text-[10px] font-medium border border-gray-300 text-gray-700 rounded-none hover:bg-gray-50 transition-colors disabled:opacity-60"
                                                    >
                                                        {actionLoading === `agreement-${device.id}` ? '...' : t('individualDashboard.createAgreement', 'Create Offer')}
                                                    </button>

                                                    <button
                                                        onClick={() => markAsStolenDevice(device.id)}
                                                        disabled={actionLoading === `stolen-${device.id}`}
                                                        className="px-2.5 py-1 text-[10px] font-medium border border-red-200 text-red-700 rounded-none hover:bg-red-50 transition-colors disabled:opacity-60"
                                                    >
                                                        {actionLoading === `stolen-${device.id}` ? '...' : t('individualDashboard.markStolen', 'Stolen')}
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
                        <div className="bg-white border border-gray-200 overflow-hidden shadow-sm">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                                <h2 className="text-sm font-semibold text-gray-900">
                                    {t('individualDashboard.soldDevices', 'Sold Devices')}
                                </h2>
                                <p className="text-[10px] text-gray-500 mt-0.5">
                                    {soldDevices.length === 0
                                        ? t('individualDashboard.noSoldDevices', 'No sold devices yet.')
                                        : `${soldDevices.length} device(s)`}
                                </p>
                            </div>
                            {soldDevices.length > 0 ? (
                                <div className="divide-y divide-gray-100">
                                    {soldDevices.map((device) => {
                                        const agreementId = device.agreements?.[0]?.id || null;

                                        return (
                                            <div key={device.id} className="px-4 py-3 hover:bg-gray-50 transition-colors">
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex-1">
                                                        <div className="flex items-center flex-wrap gap-2 mb-1">
                                                            <h3 className="text-sm font-semibold text-gray-900">
                                                                {device.title || `${device.deviceType?.name || 'Device'} #${device.id.slice(0, 8)}`}
                                                            </h3>
                                                            <span className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium border ${getStatusColor(device.status)}`}>
                                                                {device.status}
                                                            </span>
                                                        </div>
                                                        <p className="text-[10px] text-gray-500 mb-0.5">
                                                            {t('individualDashboard.type', 'Type')}: {device.deviceType?.name || 'Unknown'}
                                                        </p>
                                                        <p className="text-[10px] text-gray-400">
                                                            {t('common.createdAt', 'Created')}: {formatDate(device.createdAt, i18n.language)}
                                                        </p>
                                                    </div>

                                                    {agreementId && (
                                                        <Link
                                                            to={`/agreements/${agreementId}/pdf`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="px-2.5 py-1 text-[10px] font-medium border border-gray-300 text-gray-700 rounded-none hover:bg-gray-50 transition-colors"
                                                        >
                                                            {t('individualDashboard.viewAgreement', 'View PDF')}
                                                        </Link>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="px-4 py-12 text-center">
                                    <svg className="h-10 w-10 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                    <p className="text-xs text-gray-500">
                                        {t('individualDashboard.noSoldDevices', 'No sold devices yet.')}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}