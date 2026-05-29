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
        ACTIVE: 'bg-green-100 text-green-800',
        SOLD: 'bg-gray-100 text-gray-800',
        PENDING: 'bg-yellow-100 text-yellow-800',
        INACTIVE: 'bg-red-100 text-red-800'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
}

function getStatusIcon(status) {
    switch (status) {
        case 'ACTIVE':
            return (
                <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
            );
        case 'SOLD':
            return (
                <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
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

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-0">
                {/* Header Section */}
                <div className="mb-8">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <div>
                            <h1 className="text-3xl font-bold text-gray-900">{t('sellerDevices.title', 'My Devices')}</h1>
                            <p className="mt-1 text-gray-600">
                                {t('sellerDevices.subtitle', 'Manage your devices, track listings, and view sold items')}
                            </p>
                        </div>
                        <Link
                            to="/seller/devices/new"
                            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
                        >
                            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            {t('sellerDevices.createNew', 'Create New Device')}
                        </Link>
                    </div>
                </div>

                {loading && (
                    <div className="mb-6 rounded-lg border border-dashed border-gray-200 bg-white px-4 py-6">
                        <LoadingLogo label={t('sellerDevices.loading', 'Loading devices...')} />
                    </div>
                )}

                {error && (
                    <ErrorAlert className="mb-6" message={error} />
                )}

                {!loading && !error && devices.length === 0 && (
                    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-12 text-center">
                        <div className="flex flex-col items-center">
                            <div className="bg-gray-50 rounded-full p-4 mb-4">
                                <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-medium text-gray-900 mb-1">{t('sellerDevices.noDevicesTitle', 'No devices yet')}</h3>
                            <p className="text-gray-500 mb-4">{t('sellerDevices.noDevicesSubtitle', 'Get started by creating your first device listing')}</p>
                            <Link
                                to="/seller/devices/new"
                                className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                            >
                                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                {t('sellerDevices.createNew', 'Create Device')}
                            </Link>
                        </div>
                    </div>
                )}

                {isShop && (
                    <div className="mb-10">


                        {sharedDevicesError && (
                            <ErrorAlert className="mb-4" message={sharedDevicesError} />
                        )}

                        {!loading && sharedDevices.length === 0 && (
                            <div className="rounded-lg border border-gray-200 bg-white p-6 text-center text-gray-600">
                                {t('sellerDevices.noGrantedDevices', 'No individual devices have been granted to your shop for exchange yet.')}
                            </div>
                        )}

                        {!loading && sharedDevices.length > 0 && (
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h2 className="text-xl font-semibold text-gray-900">{t('sellerDevices.grantedDevices', 'Granted Devices')}</h2>
                                <p className="text-sm text-gray-500">{t('sellerDevices.grantedDevicesDescription', 'Individual devices shared with your shop for exchange transactions.')}</p>
                            </div>
                            <span className="text-sm text-gray-500 bg-gray-100 px-2.5 py-0.5 rounded-full">
                                {sharedDevices.length} {sharedDevices.length === 1 ? t('sellerDevices.item', 'item') : t('sellerDevices.items', 'items')}
                            </span>
                        </div>
                                {sharedDevices.map((entry) => {
                                    const isExpanded = expandedExchangeAccessId === entry.accessId;
                                    const selectedTypeId = selectedShopDeviceTypeByAccessId[entry.accessId] || entry.device?.deviceType?.id || shopDeviceTypeOptions[0]?.id || '';
                                    const filteredShopDevices = selectedTypeId
                                        ? activeDevices.filter((device) => device.deviceType?.id === selectedTypeId)
                                        : activeDevices;
                                    const shopDeviceId = selectedShopDeviceIdByAccessId[entry.accessId] || filteredShopDevices[0]?.id || firstActiveDeviceId;

                                    return (
                                        <div key={entry.device?.id || entry.accessId} className="bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-lg transition-all duration-200">
                                            <div className="p-5">
                                                <div className="flex items-start justify-between mb-3">
                                                    <div className="flex-1">
                                                        <h3 className="text-lg font-semibold text-gray-900">
                                                            {entry.device?.title || entry.device?.deviceType?.name || 'Device'}
                                                        </h3>
                                                        <p className="text-sm text-gray-500 mt-1">{entry.device?.deviceType?.name || t('sellerDevices.device', 'Device')}</p>
                                                    </div>
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                                        {t('sellerDevices.shared', 'Shared')}
                                                    </span>
                                                </div>

                                                <div className="space-y-2 text-sm text-gray-600">
                                                    <p>
                                                        <span className="font-medium">{t('sellerDevices.owner', 'Owner')}:</span> {entry.device?.owner?.user?.fullName || entry.device?.owner?.businessName || t('sellerDevices.unknownOwner', 'Unknown')}
                                                    </p>
                                                    <p>
                                                        <span className="font-medium">{t('sellerDevices.email', 'Email')}:</span> {entry.device?.owner?.user?.email || t('sellerDevices.noEmail', 'No email provided')}
                                                    </p>
                                                    {entry.sharedAt && (
                                                        <p>
                                                            <span className="font-medium">{t('sellerDevices.sharedAt', 'Shared on')}:</span> {formatDate(entry.sharedAt, i18n.language)}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            {!isExpanded ? (
                                                <div className="px-5 pb-5">
                                                    <div className="grid grid-cols-1 gap-3">
                                                        <Link
                                                            to={`/seller/devices/${firstActiveDeviceId}`}
                                                            state={{ from: '/seller/devices', initialMode: 'BUY', selectedSharedExchangeDeviceId: entry.device?.id }}
                                                            className="inline-flex items-center justify-center w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                                                        >
                                                            {t('sellerDevices.buyThisDevice', 'Buy this device')}
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            onClick={() => setExpandedExchangeAccessId(entry.accessId)}
                                                            className="inline-flex items-center justify-center w-full px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                                                        >
                                                            {t('sellerDevices.exchangeWithShopDevice', 'Exchange with a shop device')}
                                                        </button>
                                                    </div>

                                                    {activeDevices.length === 0 && (
                                                        <Link
                                                            to="/seller/devices/new"
                                                            className="inline-flex items-center justify-center w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors mt-3"
                                                        >
                                                            {t('sellerDevices.createShopDevice', 'Create a shop device first')}
                                                        </Link>
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="px-5 pb-5 border-t border-gray-100">
                                                    <div className="mt-4 space-y-4">
                                                        {/* Device Type Filter */}
                                                        {shopDeviceTypeOptions.length > 0 && (
                                                            <div>
                                                                <label className="block text-xs font-semibold text-gray-600 mb-3">
                                                                    {t('sellerDevices.step1SelectType', 'Step 1: Select device type')}
                                                                </label>
                                                                <div className="grid grid-cols-2 gap-2">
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
                                                                        className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors border ${
                                                                            !selectedTypeId
                                                                                ? 'bg-purple-100 text-purple-700 border-purple-300'
                                                                                : 'bg-gray-100 text-gray-700 border-gray-300 hover:bg-gray-200'
                                                                        }`}
                                                                    >
                                                                        {t('sellerDevices.allTypes', 'All Types')}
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
                                                                            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors border ${
                                                                                selectedTypeId === typeOption.id
                                                                                    ? 'bg-purple-100 text-purple-700 border-purple-300'
                                                                                    : 'bg-gray-100 text-gray-700 border-gray-300 hover:bg-gray-200'
                                                                            }`}
                                                                        >
                                                                            {typeOption.name}
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}

                                                        {/* Device Selection Grid */}
                                                        {filteredShopDevices.length > 0 ? (
                                                            <>
                                                                <div>
                                                                    <label className="block text-xs font-semibold text-gray-600 mb-3">
                                                                        {t('sellerDevices.step2SelectDevice', 'Step 2: Choose a device')}
                                                                        <span className="ml-2 text-gray-500">
                                                                            ({filteredShopDevices.length} {filteredShopDevices.length === 1 ? t('sellerDevices.available', 'available') : t('sellerDevices.availablePlural', 'available')})
                                                                        </span>
                                                                    </label>
                                                                    <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto">
                                                                        {filteredShopDevices.map((device) => (
                                                                            <button
                                                                                key={device.id}
                                                                                type="button"
                                                                                onClick={() => setSelectedShopDeviceIdByAccessId((prev) => ({
                                                                                    ...prev,
                                                                                    [entry.accessId]: device.id
                                                                                }))}
                                                                                className={`p-3 rounded-lg text-left transition-all border-2 ${
                                                                                    shopDeviceId === device.id
                                                                                        ? 'bg-purple-50 border-purple-300 shadow-md'
                                                                                        : 'bg-gray-50 border-gray-200 hover:border-purple-200'
                                                                                }`}
                                                                            >
                                                                                <div className="flex items-center justify-between">
                                                                                    <div className="flex-1">
                                                                                        <p className="font-medium text-gray-900">
                                                                                            {device.title || device.deviceType?.name || device.id}
                                                                                        </p>
                                                                                        <p className="text-xs text-gray-500 mt-1">
                                                                                            {t('sellerDevices.price', 'Price')}: {device.price} {device.currency || 'RWF'}
                                                                                        </p>
                                                                                    </div>
                                                                                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                                                                                        shopDeviceId === device.id
                                                                                            ? 'bg-purple-600 border-purple-600'
                                                                                            : 'border-gray-300'
                                                                                    }`}>
                                                                                        {shopDeviceId === device.id && (
                                                                                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                                                            </svg>
                                                                                        )}
                                                                                    </div>
                                                                                </div>
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </div>

                                                                <div className="grid grid-cols-1 gap-3 pt-2">
                                                                    <Link
                                                                        to={`/seller/devices/${shopDeviceId}`}
                                                                        state={{ from: '/seller/devices', initialMode: 'EXCHANGE', selectedSharedExchangeDeviceId: entry.device?.id }}
                                                                        className="inline-flex items-center justify-center w-full px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium"
                                                                    >
                                                                        {t('sellerDevices.proceedWithExchange', 'Proceed with Exchange')}
                                                                    </Link>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setExpandedExchangeAccessId(null)}
                                                                        className="inline-flex items-center justify-center w-full px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                                                                    >
                                                                        {t('sellerDevices.cancel', 'Cancel')}
                                                                    </button>
                                                                </div>
                                            </>
                                                        ) : (
                                                            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
                                                                {t('sellerDevices.noShopDevicesForType', 'No active shop devices match that type. Select another type or create a new device.')}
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

                {!error && devices.length > 0 && (
                    <>
                        {/* Active Devices Section */}
                        {activeDevices.length > 0 && (
                            <div className="mb-10">
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-xl font-semibold text-gray-900">{t('sellerDevices.activeDevices', 'Active Devices')}</h2>
                                    <span className="text-sm text-gray-500 bg-gray-100 px-2.5 py-0.5 rounded-full">
                                        {activeDevices.length} {activeDevices.length === 1 ? t('sellerDevices.item', 'item') : t('sellerDevices.items', 'items')}
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {activeDevices.map((device) => (
                                        (() => {
                                            const agreementId = device.agreements?.[0]?.id || null;
                                            const isBoughtDevice = Boolean(agreementId);

                                            if (!isBoughtDevice) {
                                                return (
                                                    <Link
                                                        key={device.id}
                                                        to={`/seller/devices/${device.id}`}
                                                        className="group bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-lg transition-all duration-200 hover:-translate-y-1"
                                                    >
                                                        <div className="p-5">
                                                            <div className="flex items-start justify-between mb-3">
                                                                <div className="flex-1">
                                                                    <h3 className="text-lg font-semibold text-gray-900">
                                                                        {device.deviceType?.name || 'Device'}
                                                                    </h3>
                                                                </div>
                                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(device.status)}`}>
                                                                    {getStatusIcon(device.status)}
                                                                    {device.status}
                                                                </span>
                                                            </div>

                                                            <p className="text-gray-600 text-sm mb-3">
                                                                {device.title || device.id}
                                                            </p>

                                                            <div className="space-y-1 text-sm">
                                                                {device.price && (
                                                                    <p className="text-gray-500">
                                                                        <span className="font-medium">{t('sellerDevices.price', 'Price')}:</span> {device.price} {device.currency || 'RWF'}
                                                                    </p>
                                                                )}
                                                                {device.createdAt && (
                                                                    <p className="text-gray-500">
                                                                        <span className="font-medium">{t('sellerDevices.created', 'Created')}:</span> {formatDate(device.createdAt, i18n.language)}
                                                                    </p>
                                                                )}
                                                            </div>

                                                            <div className="mt-4 pt-3 border-t border-gray-100">
                                                                <span className="inline-flex items-center text-sm text-blue-600 group-hover:text-blue-700">
                                                                    {t('sellerDevices.viewDetails', 'View Details')}
                                                                    <svg className="ml-1 w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                                                    </svg>
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </Link>
                                                );
                                            }

                                            return (
                                                <div
                                                    key={device.id}
                                                    className="bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-lg transition-all duration-200 hover:-translate-y-1"
                                                >
                                                    <Link
                                                        to={`/seller/devices/${device.id}`}
                                                        className="block group p-5"
                                                    >
                                                        <div className="flex items-start justify-between mb-3">
                                                            <div className="flex-1">
                                                                <h3 className="text-lg font-semibold text-gray-900">
                                                                    {device.deviceType?.name || 'Device'}
                                                                </h3>
                                                            </div>
                                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(device.status)}`}>
                                                                {getStatusIcon(device.status)}
                                                                {device.status}
                                                            </span>
                                                        </div>

                                                        <p className="text-gray-600 text-sm mb-3">
                                                            {device.title || device.id}
                                                        </p>

                                                        <div className="space-y-1 text-sm">
                                                            {device.price && (
                                                                <p className="text-gray-500">
                                                                    <span className="font-medium">{t('sellerDevices.price', 'Price')}:</span> {device.price} {device.currency || 'RWF'}
                                                                </p>
                                                            )}
                                                            {device.createdAt && (
                                                                <p className="text-gray-500">
                                                                    <span className="font-medium">{t('sellerDevices.created', 'Created')}:</span> {formatDate(device.createdAt, i18n.language)}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </Link>

                                                    <div className="px-5 pb-5">
                                                        <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
                                                            <Link
                                                                to={`/seller/devices/${device.id}`}
                                                                className="inline-flex items-center text-sm text-blue-600 hover:text-blue-700"
                                                            >
                                                                {t('sellerDevices.viewDetails', 'View Details')}
                                                                <svg className="ml-1 w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                                                </svg>
                                                            </Link>

                                                            <div className="flex items-center gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.preventDefault();
                                                                        e.stopPropagation();
                                                                        handleEditDevice(device);
                                                                    }}
                                                                    className="px-3 py-1.5 rounded-md text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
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
                                                                    className="px-3 py-1.5 rounded-md text-xs font-medium bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                                                                >
                                                                    {t('common.delete', 'Delete')}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })()
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Sold Devices Section */}
                        {soldDevices.length > 0 && (
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-xl font-semibold text-gray-900">{t('sellerDevices.soldDevices', 'Sold Devices')}</h2>
                                    <span className="text-sm text-gray-500 bg-gray-100 px-2.5 py-0.5 rounded-full">
                                        {soldDevices.length} {soldDevices.length === 1 ? t('sellerDevices.item', 'item') : t('sellerDevices.items', 'items')}
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {soldDevices.map((device) => (
                                        <div
                                            key={device.id}
                                            className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden"
                                        >
                                            <div className="p-5">
                                                <div className="flex items-start justify-between mb-3">
                                                    <div className="flex-1">
                                                        <h3 className="text-lg font-semibold text-gray-900">
                                                            {device.deviceType?.name || 'Device'}
                                                        </h3>
                                                    </div>
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(device.status)}`}>
                                                        {getStatusIcon(device.status)}
                                                        {device.status}
                                                    </span>
                                                </div>

                                                <p className="text-gray-600 text-sm mb-3">
                                                    {device.title || device.id}
                                                </p>

                                                <div className="space-y-1 text-sm">
                                                    {device.price && (
                                                        <p className="text-gray-500">
                                                            <span className="font-medium">{t('sellerDevices.soldFor', 'Sold for')}:</span> {device.price} {device.currency || 'RWF'}
                                                        </p>
                                                    )}
                                                    {device.updatedAt && (
                                                        <p className="text-gray-500">
                                                            <span className="font-medium">{t('sellerDevices.soldOn', 'Sold on')}:</span> {formatDate(device.updatedAt, i18n.language)}
                                                        </p>
                                                    )}
                                                </div>

                                                {device.agreements?.[0]?.id && (
                                                    <div className="mt-4 pt-3 border-t border-gray-200">
                                                        <Link
                                                            to={`/agreements/${device.agreements[0].id}/pdf`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center text-sm text-blue-600 hover:text-blue-700"
                                                        >
                                                            {t('sellerDevices.viewAgreement', 'View Agreement')}
                                                            <svg className="ml-1 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                                            </svg>
                                                        </Link>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}