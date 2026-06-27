import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as deviceApi from '../../api/deviceApi';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import ErrorAlert from '@/components/ErrorAlert';
import LoadingLogo from '@/components/LoadingLogo';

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
        PENDING: 'text-yellow-700 bg-yellow-50 border-yellow-200',
        INACTIVE: 'text-red-700 bg-red-50 border-red-200'
    };
    return colors[status] || 'text-gray-700 bg-gray-50 border-gray-200';
}

function getStatusIcon(status) {
    switch (status) {
        case 'ACTIVE':
            return (
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
            );
        case 'SOLD':
            return (
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
            );
        case 'PENDING':
            return (
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            );
        default:
            return null;
    }
}

export default function SellerDevicesPage() {
    const { t, i18n } = useTranslation();
    const { type } = useAuth();
    const [devices, setDevices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [sharedDevices, setSharedDevices] = useState([]);
    const [sharedDevicesError, setSharedDevicesError] = useState(null);
    const [expandedExchangeAccessId, setExpandedExchangeAccessId] = useState(null);
    const [selectedShopDeviceTypeByAccessId, setSelectedShopDeviceTypeByAccessId] = useState({});
    const [selectedShopDeviceIdByAccessId, setSelectedShopDeviceIdByAccessId] = useState({});
    const isShop = type === 'SHOP';

    async function handleEditDevice(device) {
        const nextTitle = window.prompt(
            t('sellerDevices.editTitlePrompt', 'Update device title'),
            device.title || ''
        );

        if (nextTitle === null) return;

        const trimmedTitle = nextTitle.trim();
        if (trimmedTitle.length < 2) {
            setError(t('sellerDevices.titleRequired', 'Title is required.'));
            return;
        }

        try {
            const res = await deviceApi.updateDevice(device.id, { title: trimmedTitle });
            const updated = res.data;
            setDevices((prev) => prev.map((item) => (item.id === device.id ? { ...item, ...updated } : item)));
            setError(null);
        } catch (err) {
            setError(err.message || t('sellerDevices.updateError', 'Failed to update device'));
        }
    }

    async function handleDeleteDevice(device) {
        const confirmed = window.confirm(
            t('sellerDevices.deleteConfirm', 'Delete this device? This action cannot be undone.')
        );
        if (!confirmed) return;

        try {
            await deviceApi.deleteDevice(device.id);
            setDevices((prev) => prev.filter((item) => item.id !== device.id));
            setError(null);
        } catch (err) {
            setError(err.message || t('sellerDevices.deleteError', 'Failed to delete device'));
        }
    }

    useEffect(() => {
        let cancelled = false;

        async function run() {
            setLoading(true);
            setError(null);
            setSharedDevicesError(null);

            if (!isShop) {
                setSharedDevices([]);
            }

            try {
                const requests = [deviceApi.listMyDevices()];

                if (isShop) {
                    requests.push(deviceApi.listSharedExchangeDevices());
                }

                const [devicesResult, sharedResult] = await Promise.allSettled(requests);

                if (cancelled) return;

                if (devicesResult.status === 'fulfilled') {
                    setDevices(devicesResult.value.data || []);
                } else {
                    setError(devicesResult.reason?.message || t('sellerDevices.loadError', 'Failed to load devices'));
                }

                if (isShop) {
                    if (sharedResult.status === 'fulfilled') {
                        setSharedDevices(sharedResult.value.data || []);
                    } else {
                        setSharedDevicesError(sharedResult.reason?.message || t('sellerDevices.sharedLoadError', 'Failed to load granted exchange devices'));
                    }
                }
            } catch (err) {
                if (!cancelled) setError(err.message || t('sellerDevices.loadError', 'Failed to load devices'));
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        run();
        return () => {
            cancelled = true;
        };
    }, [isShop, t]);

    const activeDevices = devices.filter(d => d.status === 'ACTIVE');
    const soldDevices = devices.filter(d => d.status === 'SOLD');
    const firstActiveDeviceId = activeDevices[0]?.id;

    const shopDeviceTypeOptions = activeDevices.reduce((acc, device) => {
        const typeOption = device.deviceType;
        if (!typeOption?.id) return acc;
        if (!acc.some((option) => option.id === typeOption.id)) {
            acc.push(typeOption);
        }
        return acc;
    }, []);

    const [activeTab, setActiveTab] = useState('active');

    const getTransactionType = (agreement) => {
        if (!agreement?.terms) return null;
        try {
            const parsed = typeof agreement.terms === 'string' ? JSON.parse(agreement.terms) : agreement.terms;
            return parsed?.transactionType || null;
        } catch {
            return null;
        }
    };

    const activeFilteredDevices = devices.filter(d => d.status === 'ACTIVE' && d.agreements?.[0]?.status !== 'PENDING');
    const soldFilteredDevices = devices.filter(d => d.status === 'SOLD');
    const pendingFilteredDevices = devices.filter(d => d.status === 'ACTIVE' && d.agreements?.[0]?.status === 'PENDING');
    const boughtFilteredDevices = devices.filter(d => {
        if (d.status !== 'ACTIVE') return false;
        const agreement = d.agreements?.[0];
        if (agreement?.status !== 'ACCEPTED') return false;
        return getTransactionType(agreement) === 'BUY';
    });
    const exchangedFilteredDevices = devices.filter(d => {
        if (d.status !== 'ACTIVE') return false;
        const agreement = d.agreements?.[0];
        if (agreement?.status !== 'ACCEPTED') return false;
        return getTransactionType(agreement) === 'EXCHANGE';
    });

    const tabs = [
        ...(isShop ? [{ id: 'shared', label: t('sellerDevices.tabShared', 'Shared devices'), count: sharedDevices.length }] : []),
        { id: 'active', label: t('sellerDevices.tabActive', 'Active devices'), count: activeFilteredDevices.length },
        { id: 'pending', label: t('sellerDevices.tabPending', 'Waiting approval'), count: pendingFilteredDevices.length },
        { id: 'bought', label: t('sellerDevices.tabBought', 'Bought devices'), count: boughtFilteredDevices.length },
        { id: 'sold', label: t('sellerDevices.tabSold', 'Sold'), count: soldFilteredDevices.length },
        { id: 'exchanged', label: t('sellerDevices.tabExchanged', 'Exchanged'), count: exchangedFilteredDevices.length }
    ];

    const renderEmptyState = (tabId) => {
        let title = t('sellerDevices.noDevicesTitle', 'No devices found');
        let subtitle = '';
        switch (tabId) {
            case 'shared':
                title = t('sellerDevices.noGrantedDevices', 'No shared devices');
                subtitle = t('sellerDevices.noGrantedDevicesSubtitle', 'No individual devices have been granted to your shop for exchange yet.');
                break;
            case 'active':
                title = t('sellerDevices.noActiveDevices', 'No active devices');
                subtitle = t('sellerDevices.noActiveDevicesSubtitle', 'You do not have any active devices listed.');
                break;
            case 'sold':
                title = t('sellerDevices.noSoldDevices', 'No sold devices');
                subtitle = t('sellerDevices.noSoldDevicesSubtitle', 'You have not sold any devices yet.');
                break;
            case 'pending':
                title = t('sellerDevices.noPendingDevices', 'No devices waiting for approval');
                subtitle = t('sellerDevices.noPendingDevicesSubtitle', 'There are no devices currently waiting for buyer approval.');
                break;
            case 'bought':
                title = t('sellerDevices.noBoughtDevices', 'No bought devices');
                subtitle = t('sellerDevices.noBoughtDevicesSubtitle', 'You have not bought any devices yet.');
                break;
            case 'exchanged':
                title = t('sellerDevices.noExchangedDevices', 'No exchanged devices');
                subtitle = t('sellerDevices.noExchangedDevicesSubtitle', 'You have not exchanged any devices yet.');
                break;
        }

        return (
            <div className="bg-white border border-gray-200 p-8 text-center my-4 w-full">
                <div className="flex flex-col items-center">
                    <div className="bg-gray-50 border border-gray-200 p-3 mb-3">
                        <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                    </div>
                    <h3 className="text-sm font-medium text-gray-900 mb-1">{title}</h3>
                    {subtitle && <p className="text-xs text-gray-500 mb-4">{subtitle}</p>}
                    {tabId === 'active' && (
                        <Link
                            to="/seller/devices/new"
                            className="inline-flex items-center px-3 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-none hover:bg-gray-800 transition-colors"
                        >
                            <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
                            </svg>
                            {t('sellerDevices.createNew', 'Create Device')}
                        </Link>
                    )}
                </div>
            </div>
        );
    };

    const renderStandardActiveDeviceCard = (device) => (
        <Link
            key={device.id}
            to={`/seller/devices/${device.id}`}
            className="group block bg-white border border-gray-200 hover:border-gray-300 transition-all duration-150"
        >
            <div className="p-4 flex gap-4 items-start">
                <div className="w-14 h-14 bg-gray-100 border border-gray-200 flex-shrink-0 flex items-center justify-center overflow-hidden">
                    {device.images && device.images.length > 0 ? (
                        <img
                            src={device.images[0].url}
                            alt={device.title}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                    )}
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between mb-1.5 gap-2">
                        <h3 className="text-sm font-semibold text-gray-900 truncate">
                            {device.deviceType?.name || 'Device'}
                        </h3>
                        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium border flex-shrink-0 ${getStatusColor(device.status)}`}>
                            {getStatusIcon(device.status)}
                            {device.status}
                        </span>
                    </div>

                    <p className="text-xs text-gray-600 mb-2 truncate">
                        {device.title || device.id}
                    </p>

                    <div className="space-y-0.5 text-[10px] text-gray-500">
                        {device.price && (
                            <p>
                                <span className="font-medium">{t('sellerDevices.price', 'Price')}:</span> {device.price} {device.currency || 'RWF'}
                            </p>
                        )}
                        {device.createdAt && (
                            <p>
                                <span className="font-medium">{t('sellerDevices.created', 'Created')}:</span> {formatDate(device.createdAt, i18n.language)}
                            </p>
                        )}
                    </div>

                    <div className="mt-3 pt-2 border-t border-gray-100">
                        <span className="inline-flex items-center text-xs text-gray-700 group-hover:text-gray-900">
                            {t('sellerDevices.viewDetails', 'View Details')}
                            <svg className="ml-1 w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
                            </svg>
                        </span>
                    </div>
                </div>
            </div>
        </Link>
    );

    const renderManagedActiveDeviceCard = (device) => (
        <div
            key={device.id}
            className="bg-white border border-gray-200 overflow-hidden"
        >
            <div className="p-4 flex gap-4 items-start border-b border-gray-100">
                <div className="w-14 h-14 bg-gray-100 border border-gray-200 flex-shrink-0 flex items-center justify-center overflow-hidden">
                    {device.images && device.images.length > 0 ? (
                        <img
                            src={device.images[0].url}
                            alt={device.title}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                    )}
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between mb-1.5 gap-2">
                        <h3 className="text-sm font-semibold text-gray-900 truncate">
                            {device.deviceType?.name || 'Device'}
                        </h3>
                        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium border flex-shrink-0 ${getStatusColor(device.status)}`}>
                            {getStatusIcon(device.status)}
                            {device.status}
                        </span>
                    </div>

                    <Link
                        to={`/seller/devices/${device.id}`}
                        className="block text-xs text-gray-600 mb-2 truncate hover:underline"
                    >
                        {device.title || device.id}
                    </Link>

                    <div className="space-y-0.5 text-[10px] text-gray-500">
                        {device.price && (
                            <p>
                                <span className="font-medium">{t('sellerDevices.price', 'Price')}:</span> {device.price} {device.currency || 'RWF'}
                            </p>
                        )}
                        {device.createdAt && (
                            <p>
                                <span className="font-medium">{t('sellerDevices.created', 'Created')}:</span> {formatDate(device.createdAt, i18n.language)}
                            </p>
                        )}
                        {(() => {
                            const agreement = device.agreements?.[0];
                            if (!agreement) return null;
                            const tType = getTransactionType(agreement);
                            let clientName = agreement.buyer?.user?.fullName;
                            if (!clientName && agreement.terms) {
                                try {
                                    const parsed = typeof agreement.terms === 'string' ? JSON.parse(agreement.terms) : agreement.terms;
                                    clientName = parsed?.client?.fullName;
                                } catch (_) {}
                            }
                            if (tType === 'BUY' && clientName) {
                                return (
                                    <p>
                                        <span className="font-medium">{t('sellerDevices.seller', 'Seller')}:</span> {clientName}
                                    </p>
                                );
                            }
                            if (tType === 'EXCHANGE' && clientName) {
                                return (
                                    <p>
                                        <span className="font-medium">{t('sellerDevices.exchangedWith', 'Exchanged with')}:</span> {clientName}
                                    </p>
                                );
                            }
                            return null;
                        })()}
                    </div>
                </div>
            </div>

            <div className="px-4 py-3 bg-gray-50 flex items-center justify-between gap-2">
                <Link
                    to={`/seller/devices/${device.id}`}
                    className="text-xs text-gray-700 hover:text-gray-900"
                >
                    {t('sellerDevices.viewDetails', 'View Details')}
                </Link>

                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleEditDevice(device);
                        }}
                        className="px-2 py-1 text-[10px] font-medium border border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
                    >
                        {t('common.edit', 'Edit')}
                    </button>
                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDeleteDevice(device);
                        }}
                        className="px-2 py-1 text-[10px] font-medium border border-red-200 text-red-700 bg-white hover:bg-red-50"
                    >
                        {t('common.delete', 'Delete')}
                    </button>
                </div>
            </div>
        </div>
    );

    const renderSoldDeviceCard = (device) => (
        <div
            key={device.id}
            className="bg-gray-50 border border-gray-200 overflow-hidden"
        >
            <div className="p-4 flex gap-4 items-start">
                <div className="w-14 h-14 bg-gray-100 border border-gray-200 flex-shrink-0 flex items-center justify-center overflow-hidden">
                    {device.images && device.images.length > 0 ? (
                        <img
                            src={device.images[0].url}
                            alt={device.title}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                    )}
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between mb-1.5 gap-2">
                        <h3 className="text-sm font-semibold text-gray-900 truncate">
                            {device.deviceType?.name || 'Device'}
                        </h3>
                        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium border flex-shrink-0 ${getStatusColor(device.status)}`}>
                            {getStatusIcon(device.status)}
                            {device.status}
                        </span>
                    </div>

                    <p className="text-xs text-gray-600 mb-2 truncate">
                        {device.title || device.id}
                    </p>

                    <div className="space-y-0.5 text-[10px] text-gray-500">
                        {device.price && (
                            <p>
                                <span className="font-medium">{t('sellerDevices.soldFor', 'Sold for')}:</span> {device.price} {device.currency || 'RWF'}
                            </p>
                        )}
                        {device.updatedAt && (
                            <p>
                                <span className="font-medium">{t('sellerDevices.soldOn', 'Sold on')}:</span> {formatDate(device.updatedAt, i18n.language)}
                            </p>
                        )}
                        {(() => {
                            const agreement = device.agreements?.[0];
                            if (!agreement) return null;
                            let clientName = agreement.buyer?.user?.fullName;
                            if (!clientName && agreement.terms) {
                                try {
                                    const parsed = typeof agreement.terms === 'string' ? JSON.parse(agreement.terms) : agreement.terms;
                                    clientName = parsed?.client?.fullName;
                                } catch (_) {}
                            }
                            if (clientName) {
                                return (
                                    <p>
                                        <span className="font-medium">{t('sellerDevices.buyer', 'Buyer')}:</span> {clientName}
                                    </p>
                                );
                            }
                            return null;
                        })()}
                    </div>

                    {device.agreements?.[0]?.id && (
                        <div className="mt-3 pt-2 border-t border-gray-200">
                            <Link
                                to={`/agreements/${device.agreements[0].id}/pdf`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center text-xs text-gray-700 hover:text-gray-900"
                            >
                                {t('sellerDevices.viewAgreement', 'View Agreement')}
                                <svg className="ml-1 w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                </svg>
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );

    const renderStandardOrManagedDeviceCard = (device) => {
        const agreementId = device.agreements?.[0]?.id || null;
        const isBoughtDevice = Boolean(agreementId);
        if (!isBoughtDevice) {
            return renderStandardActiveDeviceCard(device);
        }
        return renderManagedActiveDeviceCard(device);
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                {/* Header Section - Compact */}
                <div className="mb-6">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-semibold text-gray-900">{t('sellerDevices.title', 'My Devices')}</h1>
                            <p className="mt-0.5 text-xs text-gray-500">
                                {t('sellerDevices.subtitle', 'Manage your devices, track listings, and view sold items')}
                            </p>
                        </div>
                        <Link
                            to="/seller/devices/new"
                            className="inline-flex items-center px-3 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-none hover:bg-gray-800 transition-colors"
                        >
                            <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
                            </svg>
                            {t('sellerDevices.createNew', 'Create New Device')}
                        </Link>
                    </div>
                </div>

                {loading && (
                    <div className="mb-5 border border-gray-200 bg-white px-4 py-6">
                        <LoadingLogo label={t('sellerDevices.loading', 'Loading devices...')} />
                    </div>
                )}

                {error && (
                    <ErrorAlert className="mb-5" message={error} />
                )}

                {/* Tabs Navigation */}
                {!loading && !error && (
                    <div className="border-b border-gray-200 mb-6 overflow-x-auto">
                        <nav className="flex items-center space-x-1 min-w-max -mb-px" aria-label="Tabs">
                            {tabs.map((tab, index) => {
                                const isActive = activeTab === tab.id;
                                return (
                                    <div key={tab.id} className="flex items-center">
                                        {index > 0 && <span className="text-gray-300 select-none px-3 font-light">|</span>}
                                        <button
                                            onClick={() => setActiveTab(tab.id)}
                                            className={`
                                                py-3 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-colors flex items-center gap-1.5
                                                ${isActive
                                                    ? 'border-gray-900 text-gray-900 font-semibold'
                                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                                }
                                            `}
                                        >
                                            <span>{tab.label}</span>
                                            <span className={`inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-semibold rounded-full transition-colors ${
                                                isActive ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 border border-gray-200'
                                            }`}>
                                                {tab.count}
                                            </span>
                                        </button>
                                    </div>
                                );
                            })}
                        </nav>
                    </div>
                )}

                {!loading && !error && (
                    <div className="mt-4">
                        {activeTab === 'shared' && isShop && (
                            <div>
                                {sharedDevicesError && (
                                    <ErrorAlert className="mb-4" message={sharedDevicesError} />
                                )}

                                {sharedDevices.length === 0 ? (
                                    renderEmptyState('shared')
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {sharedDevices.map((entry) => {
                                            const isExpanded = expandedExchangeAccessId === entry.accessId;
                                            const selectedTypeId = selectedShopDeviceTypeByAccessId[entry.accessId] || entry.device?.deviceType?.id || shopDeviceTypeOptions[0]?.id || '';
                                            const filteredShopDevices = selectedTypeId
                                                ? activeDevices.filter((device) => device.deviceType?.id === selectedTypeId)
                                                : activeDevices;
                                            const shopDeviceId = selectedShopDeviceIdByAccessId[entry.accessId] || filteredShopDevices[0]?.id || firstActiveDeviceId;

                                            return (
                                                <div key={entry.device?.id || entry.accessId} className="bg-white border border-gray-200 overflow-hidden">
                                                    <div className="p-4 flex gap-3 items-start border-b border-gray-100">
                                                        <div className="w-12 h-12 bg-gray-100 border border-gray-200 flex-shrink-0 flex items-center justify-center overflow-hidden">
                                                            {entry.device?.images && entry.device.images.length > 0 ? (
                                                                <img
                                                                    src={entry.device.images[0].url}
                                                                    alt={entry.device.title}
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            ) : (
                                                                <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                                                </svg>
                                                            )}
                                                        </div>

                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-start justify-between gap-2 mb-1.5">
                                                                <div className="flex-1 min-w-0">
                                                                    <h3 className="text-sm font-semibold text-gray-900 truncate">
                                                                        {entry.device?.title || entry.device?.deviceType?.name || 'Device'}
                                                                    </h3>
                                                                    <p className="text-[10px] text-gray-500 mt-0.5">{entry.device?.deviceType?.name || t('sellerDevices.device', 'Device')}</p>
                                                                </div>
                                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium border border-purple-200 text-purple-700 bg-purple-50 flex-shrink-0">
                                                                    {t('sellerDevices.shared', 'Shared')}
                                                                </span>
                                                            </div>

                                                            <div className="space-y-0.5 text-[10px] text-gray-600">
                                                                <p className="truncate">
                                                                    <span className="font-medium">{t('sellerDevices.owner', 'Owner')}:</span> {entry.device?.owner?.user?.fullName || entry.device?.owner?.businessName || t('sellerDevices.unknownOwner', 'Unknown')}
                                                                </p>
                                                                <p className="truncate">
                                                                    <span className="font-medium">{t('sellerDevices.email', 'Email')}:</span> {entry.device?.owner?.user?.email || t('sellerDevices.noEmail', 'No email provided')}
                                                                </p>
                                                                {entry.sharedAt && (
                                                                    <p>
                                                                        <span className="font-medium">{t('sellerDevices.sharedAt', 'Shared on')}:</span> {formatDate(entry.sharedAt, i18n.language)}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {!isExpanded ? (
                                                        <div className="px-4 pb-4 pt-3">
                                                            <div className="flex gap-2">
                                                                <Link
                                                                    to={`/seller/devices/${entry.device?.id}`}
                                                                    state={{ from: '/seller/devices', initialMode: 'BUY', selectedSharedExchangeDeviceId: entry.device?.id, selectedSharedExchangeDevice: entry.device }}
                                                                    className="flex-1 text-center px-2 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-none hover:bg-gray-800"
                                                                >
                                                                    {t('sellerDevices.buyThisDevice', 'Buy')}
                                                                </Link>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setExpandedExchangeAccessId(entry.accessId)}
                                                                    disabled={activeDevices.length === 0}
                                                                    className={`flex-1 text-center px-2 py-1.5 text-xs font-medium rounded-none ${
                                                                        activeDevices.length === 0
                                                                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed opacity-60 border border-gray-200'
                                                                            : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                                                                    }`}
                                                                >
                                                                    {t('sellerDevices.exchangeWithShopDevice', 'Exchange')}
                                                                </button>
                                                            </div>

                                                            {activeDevices.length === 0 && (
                                                                <p className="text-[10px] text-gray-500 mt-2 text-center">
                                                                    {t('sellerDevices.createShopDeviceForExchange', 'To exchange, create an active shop device first.')}
                                                                </p>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="px-4 pb-4 pt-3 border-t border-gray-100">
                                                            <div className="space-y-3">
                                                                {shopDeviceTypeOptions.length > 0 && (
                                                                    <div>
                                                                        <label className="block text-[10px] font-semibold text-gray-600 mb-2">
                                                                            {t('sellerDevices.step1SelectType', 'Step 1: Select device type')}
                                                                        </label>
                                                                        <div className="flex flex-wrap gap-1.5">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    setSelectedShopDeviceTypeByAccessId((prev) => ({
                                                                                        ...prev,
                                                                                        [entry.accessId]: ''
                                                                                    }));
                                                                                    const matching = activeDevices;
                                                                                    setSelectedShopDeviceIdByAccessId((prev) => ({
                                                                                        ...prev,
                                                                                        [entry.accessId]: matching[0]?.id || ''
                                                                                    }));
                                                                                }}
                                                                                className={`px-2 py-1 text-[10px] font-medium border ${
                                                                                    !selectedTypeId
                                                                                        ? 'border-gray-900 bg-gray-900 text-white'
                                                                                        : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                                                                                }`}
                                                                            >
                                                                                {t('sellerDevices.allTypes', 'All')}
                                                                            </button>
                                                                            {shopDeviceTypeOptions.map((typeOption) => (
                                                                                <button
                                                                                    key={typeOption.id}
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        setSelectedShopDeviceTypeByAccessId((prev) => ({
                                                                                            ...prev,
                                                                                            [entry.accessId]: typeOption.id
                                                                                        }));
                                                                                        const matching = activeDevices.filter((device) => device.deviceType?.id === typeOption.id);
                                                                                        setSelectedShopDeviceIdByAccessId((prev) => ({
                                                                                            ...prev,
                                                                                            [entry.accessId]: matching[0]?.id || ''
                                                                                        }));
                                                                                    }}
                                                                                    className={`px-2 py-1 text-[10px] font-medium border ${
                                                                                        selectedTypeId === typeOption.id
                                                                                            ? 'border-gray-900 bg-gray-900 text-white'
                                                                                            : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                                                                                    }`}
                                                                                >
                                                                                    {typeOption.name}
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                )}

                                                                {filteredShopDevices.length > 0 ? (
                                                                    <>
                                                                        <div>
                                                                            <label className="block text-[10px] font-semibold text-gray-600 mb-2">
                                                                                {t('sellerDevices.step2SelectDevice', 'Step 2: Choose a device')}
                                                                            </label>
                                                                            <div className="space-y-1 max-h-48 overflow-y-auto">
                                                                                {filteredShopDevices.map((device) => (
                                                                                    <button
                                                                                        key={device.id}
                                                                                        type="button"
                                                                                        onClick={() => setSelectedShopDeviceIdByAccessId((prev) => ({
                                                                                            ...prev,
                                                                                            [entry.accessId]: device.id
                                                                                        }))}
                                                                                        className={`w-full p-2 text-left border transition-all ${
                                                                                            shopDeviceId === device.id
                                                                                                ? 'border-gray-900 bg-gray-50'
                                                                                                : 'border-gray-200 hover:border-gray-300'
                                                                                        }`}
                                                                                    >
                                                                                        <div className="flex items-center justify-between">
                                                                                            <div>
                                                                                                <p className="text-xs font-medium text-gray-900">
                                                                                                    {device.title || device.deviceType?.name || device.id}
                                                                                                </p>
                                                                                                <p className="text-[10px] text-gray-500 mt-0.5">
                                                                                                    {device.price} {device.currency || 'RWF'}
                                                                                                </p>
                                                                                            </div>
                                                                                            {shopDeviceId === device.id && (
                                                                                                <svg className="w-3.5 h-3.5 text-gray-900" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                                                                </svg>
                                                                                            )}
                                                                                        </div>
                                                                                    </button>
                                                                                ))}
                                                                            </div>
                                                                        </div>

                                                                        <div className="flex gap-2 pt-2">
                                                                            <Link
                                                                                to={`/seller/devices/${shopDeviceId}`}
                                                                                state={{ from: '/seller/devices', initialMode: 'EXCHANGE', selectedSharedExchangeDeviceId: entry.device?.id, selectedSharedExchangeDevice: entry.device }}
                                                                                className="flex-1 text-center px-2 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-none hover:bg-gray-800"
                                                                            >
                                                                                {t('sellerDevices.proceedWithExchange', 'Proceed')}
                                                                            </Link>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setExpandedExchangeAccessId(null)}
                                                                                className="flex-1 text-center px-2 py-1.5 text-xs font-medium border border-gray-300 text-gray-700 rounded-none hover:bg-gray-50"
                                                                            >
                                                                                {t('sellerDevices.cancel', 'Cancel')}
                                                                            </button>
                                                                        </div>
                                                                    </>
                                                                ) : (
                                                                    <div className="border border-gray-200 bg-gray-50 p-2 text-[10px] text-gray-600 text-center">
                                                                        {t('sellerDevices.noShopDevicesForType', 'No active shop devices match that type.')}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'active' && (
                            <div>
                                {activeFilteredDevices.length === 0 ? (
                                    renderEmptyState('active')
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {activeFilteredDevices.map(renderStandardOrManagedDeviceCard)}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'sold' && (
                            <div>
                                {soldFilteredDevices.length === 0 ? (
                                    renderEmptyState('sold')
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {soldFilteredDevices.map(renderSoldDeviceCard)}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'pending' && (
                            <div>
                                {pendingFilteredDevices.length === 0 ? (
                                    renderEmptyState('pending')
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {pendingFilteredDevices.map(renderStandardOrManagedDeviceCard)}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'bought' && (
                            <div>
                                {boughtFilteredDevices.length === 0 ? (
                                    renderEmptyState('bought')
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {boughtFilteredDevices.map(renderStandardOrManagedDeviceCard)}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'exchanged' && (
                            <div>
                                {exchangedFilteredDevices.length === 0 ? (
                                    renderEmptyState('exchanged')
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {exchangedFilteredDevices.map(renderStandardOrManagedDeviceCard)}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}