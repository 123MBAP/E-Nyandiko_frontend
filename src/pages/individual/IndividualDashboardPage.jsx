import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as deviceApi from '../../api/deviceApi';
import * as subscriptionApi from '../../api/subscriptionApi';
import * as agreementApi from '../../api/agreementApi';
import * as deviceTypeApi from '../../api/deviceTypeApi';
import { useTranslation } from 'react-i18next';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import ImageUploader from '../../components/ImageUploader';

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
    const [boughtAgreements, setBoughtAgreements] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [actionLoading, setActionLoading] = useState(null);
    const [activeTab, setActiveTab] = useState('ACTIVE');
    const [planSettings, setPlanSettings] = useState(null);
    const [planLoading, setPlanLoading] = useState(true);
    const [deviceTypes, setDeviceTypes] = useState([]);
    const [showTypeSelect, setShowTypeSelect] = useState(false);

    // Edit Modal states
    const [editingDevice, setEditingDevice] = useState(null);
    const [editTitle, setEditTitle] = useState('');
    const [editFields, setEditFields] = useState({});
    const [editImages, setEditImages] = useState([]);
    const [editImagePreviews, setEditImagePreviews] = useState([]);
    const [editTitleError, setEditTitleError] = useState(null);
    const [editSubmitLoading, setEditSubmitLoading] = useState(false);
    const [editDetailsLoading, setEditDetailsLoading] = useState(false);
    const [deviceToMarkStolen, setDeviceToMarkStolen] = useState(null);
    const [openActionsId, setOpenActionsId] = useState(null);

    function setEditField(key, value) {
        setEditFields((prev) => ({ ...prev, [key]: value }));
    }

    useEffect(() => {
        async function loadTypes() {
            try {
                const res = await deviceTypeApi.listDeviceTypes();
                setDeviceTypes(res.data || []);
            } catch (err) {
                console.error('Failed to load device types', err);
            }
        }
        loadTypes();
    }, []);

    const loadData = useCallback(async (showLoadingSpinner = true) => {
        if (showLoadingSpinner) setLoading(true);
        setError(null);
        try {
            const [devicesRes, agreementsRes] = await Promise.all([
                deviceApi.listMyDevices({ limit: 100 }),
                agreementApi.listBoughtAgreements({ limit: 100 })
            ]);
            setDevices(devicesRes.data || []);
            setBoughtAgreements(agreementsRes.data || []);
        } catch (err) {
            setError(err.message || 'Failed to load dashboard data');
        } finally {
            if (showLoadingSpinner) setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData(true);
    }, [loadData]);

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

    // Custom Stolen Modal Confirmation will trigger this
    async function performMarkAsStolen(deviceId) {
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

    async function handleConfirmAgreement(agreementId) {
        if (!window.confirm(t('individualDashboard.confirmPrompt', 'Are you sure you want to approve this agreement? This action is permanent.'))) return;
        setActionLoading(`confirm-${agreementId}`);
        setError(null);
        try {
            await agreementApi.confirmAgreement(agreementId);
            await loadData(false);
        } catch (err) {
            setError(err.message || 'Failed to confirm agreement');
        } finally {
            setActionLoading(null);
        }
    }

    async function handleEditDevice(device) {
        setEditingDevice(device);
        setEditTitle(device.title || '');
        setEditDetailsLoading(true);
        setError(null);

        // Pre-fill initial fields if available
        const fieldsObj = {};
        if (device.fieldValues) {
            device.fieldValues.forEach(fv => {
                if (fv.deviceField?.key) {
                    fieldsObj[fv.deviceField.key] = fv.value;
                }
            });
        }
        setEditFields(fieldsObj);
        setEditImages([]);
        if (device.images) {
            setEditImagePreviews(device.images.map(img => img.url));
        } else {
            setEditImagePreviews([]);
        }

        try {
            const res = await deviceApi.getMyDevice(device.id);
            const fullDevice = res.data;
            setEditingDevice(fullDevice);
            setEditTitle(fullDevice.title || '');
            
            // Map the fieldValues array to a key-value object
            const fullFieldsObj = {};
            if (fullDevice.fieldValues) {
                fullDevice.fieldValues.forEach(fv => {
                    if (fv.deviceField?.key) {
                        fullFieldsObj[fv.deviceField.key] = fv.value;
                    }
                });
            }
            setEditFields(fullFieldsObj);
            
            // Images
            if (fullDevice.images) {
                setEditImagePreviews(fullDevice.images.map(img => img.url));
            }
        } catch (err) {
            setError(err.message || t('individualDashboard.updateError', 'Failed to load device details'));
            setEditingDevice(null); // close modal on error
        } finally {
            setEditDetailsLoading(false);
        }
    }

    async function handleUpdateDevice(e) {
        e.preventDefault();
        if (!editingDevice) return;

        setError(null);
        setEditTitleError(null);
        setEditSubmitLoading(true);

        const normalizedTitle = editTitle.trim();
        if (normalizedTitle.length < 2) {
            setEditTitleError(t('createDevice.titleRequired', 'Title is required.'));
            setEditSubmitLoading(false);
            return;
        }

        const activeType = editingDevice.deviceType;
        const payloadFields = {};
        if (activeType && activeType.fields) {
            for (const f of activeType.fields) {
                const v = editFields[f.key];
                if (v !== undefined && v !== '') payloadFields[f.key] = v;
            }
        }

        try {
            const res = await deviceApi.updateDevice(editingDevice.id, {
                title: normalizedTitle,
                fields: payloadFields,
                images: editImages
            });
            const updated = res.data;

            setDevices((prev) =>
                prev.map((item) =>
                    item.id === editingDevice.id ? { ...item, title: normalizedTitle, ...updated } : item
                )
            );

            setEditingDevice(null);
            setError(null);
        } catch (err) {
            setError(err.message || t('individualDashboard.updateError', 'Failed to update device'));
        } finally {
            setEditSubmitLoading(false);
        }
    }

    async function handleDeleteDevice(device) {
        const confirmed = window.confirm(
            t('individualDashboard.deleteConfirm', 'Delete this device? This action cannot be undone.')
        );
        if (!confirmed) return;

        try {
            await deviceApi.deleteDevice(device.id);
            setDevices((prev) => prev.filter((item) => item.id !== device.id));
            setError(null);
        } catch (err) {
            setError(err.message || t('individualDashboard.deleteError', 'Failed to delete device'));
        }
    }

    const getTransactionType = (agreement) => {
        if (!agreement?.terms) return null;
        try {
            const parsed = typeof agreement.terms === 'string' ? JSON.parse(agreement.terms) : agreement.terms;
            return parsed?.transactionType || null;
        } catch {
            return null;
        }
    };

    const pendingBoughtAgreements = boughtAgreements.filter(a => a.status === 'PENDING');
    
    const acceptedBoughtAgreements = boughtAgreements.filter(a => {
        if (a.status !== 'ACCEPTED') return false;
        return getTransactionType(a) !== 'BUY';
    });

    const soldSharedAgreements = boughtAgreements.filter(a => {
        if (a.status !== 'ACCEPTED') return false;
        return getTransactionType(a) === 'BUY';
    });

    const soldOwnedDevices = devices.filter((d) => {
        const hasAcceptedAgreement = Boolean(d.agreements?.length && d.agreements.some(a => a.status === 'ACCEPTED'));
        return d.status === 'SOLD' || hasAcceptedAgreement;
    });

    const activeDevices = devices.filter((d) => !soldOwnedDevices.some((s) => s.id === d.id));

    const soldItems = [
        ...soldOwnedDevices.map(d => {
            const acceptedAgreement = d.agreements?.find(a => a.status === 'ACCEPTED');
            const buyerName = acceptedAgreement?.buyer?.user?.fullName || 'Client';
            return {
                id: d.id,
                title: d.title || `${d.deviceType?.name || 'Device'} #${d.id.slice(0, 8)}`,
                deviceType: d.deviceType,
                status: d.status,
                createdAt: d.createdAt,
                images: d.images,
                agreements: d.agreements,
                buyerName
            };
        }),
        ...soldSharedAgreements.map(a => {
            const buyerName = a.seller?.businessName || a.seller?.user?.fullName || 'Shop';
            return {
                id: a.device?.id || a.id,
                title: a.device?.title || `${a.device?.deviceType?.name || 'Device'} #${(a.device?.id || a.id).slice(0, 8)}`,
                deviceType: a.device?.deviceType,
                status: 'SOLD',
                createdAt: a.device?.createdAt || a.createdAt,
                images: a.device?.images || [],
                agreements: [{ id: a.id }],
                buyerName
            };
        })
    ];

    const canAddDevice = true;

    const tabs = [
        { id: 'ACTIVE', label: t('individualDashboard.activeTab', 'Active'), count: activeDevices.length },
        { id: 'SOLD', label: t('individualDashboard.soldTab', 'Sold'), count: soldItems.length },
        { id: 'INCOMING', label: t('individualDashboard.incomingTab', 'Incoming Offers'), count: pendingBoughtAgreements.length },
        { id: 'PURCHASES', label: t('individualDashboard.purchasesTab', 'My purchases'), count: acceptedBoughtAgreements.length }
    ];

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <LoadingLogo />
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
                        <div className="relative">
                            {!showTypeSelect ? (
                                <button
                                    onClick={() => setShowTypeSelect(true)}
                                    className={`inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-none transition-colors ${canAddDevice
                                            ? 'bg-gray-900 text-white hover:bg-gray-800'
                                            : 'bg-gray-200 text-gray-500 cursor-not-allowed opacity-60'
                                        }`}
                                    disabled={!canAddDevice}
                                >
                                    <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
                                    </svg>
                                    {t('individualDashboard.addDevice', 'Add Device')}
                                </button>
                            ) : (
                                <div className="flex items-center gap-1.5 bg-white border border-gray-200 p-1 shadow-sm">
                                    <select
                                        onChange={(e) => {
                                            const typeId = e.target.value;
                                            if (typeId) {
                                                navigate(`/seller/devices/new?typeId=${typeId}`);
                                                setShowTypeSelect(false);
                                            }
                                        }}
                                        defaultValue=""
                                        className="px-2 py-1 text-xs border border-gray-200 rounded-none focus:outline-none focus:border-gray-500 bg-white"
                                    >
                                        <option value="" disabled>Select device type...</option>
                                        {deviceTypes.filter(t => t.isActive).map(t => (
                                            <option key={t.id} value={t.id}>{t.name}</option>
                                        ))}
                                    </select>
                                    <button
                                        onClick={() => setShowTypeSelect(false)}
                                        className="px-2 py-1 text-xs text-gray-500 hover:text-gray-700 hover:underline"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {error && <ErrorAlert className="mb-5" message={error} />}

                {/* Plan Info Card - Minimal */}
                {/* <div className="mb-6">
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
                </div> */}

                {/* Tabs Navigation */}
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

                {/* Active Devices */}
                {activeTab === 'ACTIVE' && (
                    <div className="mb-8">
                        <div className="bg-white border border-gray-200 overflow-visible shadow-sm">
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
                                                <div className="flex-1 flex gap-3 items-start">
                                                    {/* Device Image Thumbnail */}
                                                    <div className="w-12 h-12 bg-gray-100 border border-gray-200 flex-shrink-0 flex items-center justify-center overflow-hidden">
                                                        {device.images && device.images.length > 0 ? (
                                                            <img
                                                                src={device.images[0].url}
                                                                alt={device.title}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        ) : (
                                                            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                                            </svg>
                                                        )}
                                                    </div>

                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center flex-wrap gap-2 mb-1">
                                                            <h3 className="text-sm font-semibold text-gray-900 truncate">
                                                                {device.title || `${device.deviceType?.name || 'Device'} #${device.id.slice(0, 8)}`}
                                                            </h3>
                                                            <span className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium border ${getStatusColor(device.status)}`}>
                                                                {device.status}
                                                            </span>
                                                            {device.exchangeAccess && (
                                                                <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium border border-purple-200 text-purple-700 bg-purple-50">
                                                                    {t('individualDashboard.accessGranted', 'Access Granted')}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-[10px] text-gray-500 mb-0.5">
                                                            {t('individualDashboard.type', 'Type')}: {device.deviceType?.name || 'Unknown'}
                                                        </p>
                                                        <p className="text-[10px] text-gray-400">
                                                            {t('common.createdAt', 'Created')}: {formatDate(device.createdAt, i18n.language)}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex gap-3 items-center">
                                                    <button
                                                        onClick={() => handleCreateOffer(device.id)}
                                                        disabled={actionLoading === `agreement-${device.id}`}
                                                        className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:via-purple-500 hover:to-pink-500 rounded-none shadow-sm hover:shadow-md transition-all duration-300 transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 flex items-center gap-1.5"
                                                    >
                                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                                                        </svg>
                                                        <span>{actionLoading === `agreement-${device.id}` ? '...' : t('individualDashboard.createAgreement', 'Create Offer')}</span>
                                                    </button>

                                                    <div className="relative">
                                                        <button
                                                            onClick={() => setOpenActionsId(openActionsId === device.id ? null : device.id)}
                                                            className="px-3 py-2 text-xs font-medium border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 transition-all duration-200 flex items-center gap-1.5 shadow-sm hover:shadow-md"
                                                        >
                                                            <span>{t('common.actions', 'Actions')}</span>
                                                            <svg className={`w-3.5 h-3.5 transition-transform duration-200 ${openActionsId === device.id ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                            </svg>
                                                        </button>
                                                        {openActionsId === device.id && (
                                                            <>
                                                                <div className="fixed inset-0 z-10" onClick={() => setOpenActionsId(null)}></div>
                                                                <div className="absolute right-0 mt-1 w-40 bg-white border border-gray-200 shadow-lg py-1 z-20 animate-fade-in divide-y divide-gray-100">
                                                                    {!device.exchangeAccess && (
                                                                        <>
                                                                            <button
                                                                                onClick={() => {
                                                                                    setOpenActionsId(null);
                                                                                    handleEditDevice(device);
                                                                                }}
                                                                                disabled={actionLoading === `edit-${device.id}`}
                                                                                className="w-full text-left px-3 py-2 text-xs text-gray-700 hover:bg-gray-100 transition-colors flex items-center gap-2"
                                                                            >
                                                                                <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                                                                </svg>
                                                                                {t('common.edit', 'Edit')}
                                                                            </button>
                                                                            <button
                                                                                onClick={() => {
                                                                                    setOpenActionsId(null);
                                                                                    handleDeleteDevice(device);
                                                                                }}
                                                                                className="w-full text-left px-3 py-2 text-xs text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
                                                                            >
                                                                                <svg className="w-3.5 h-3.5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                                                </svg>
                                                                                {t('common.delete', 'Delete')}
                                                                            </button>
                                                                        </>
                                                                    )}
                                                                    <button
                                                                        onClick={() => {
                                                                            setOpenActionsId(null);
                                                                            setDeviceToMarkStolen(device);
                                                                        }}
                                                                        disabled={actionLoading === `stolen-${device.id}`}
                                                                        className="w-full text-left px-3 py-2 text-xs text-gray-700 hover:bg-gray-100 transition-colors flex items-center gap-2"
                                                                    >
                                                                        <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                                        </svg>
                                                                        {t('individualDashboard.markStolen', 'Mark Stolen')}
                                                                    </button>
                                                                </div>
                                                            </>
                                                        )}
                                                    </div>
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
                                    {soldItems.length === 0
                                        ? t('individualDashboard.noSoldDevices', 'No sold devices yet.')
                                        : `${soldItems.length} device(s)`}
                                </p>
                            </div>
                            {soldItems.length > 0 ? (
                                <div className="divide-y divide-gray-100">
                                    {soldItems.map((device) => {
                                        const agreementId = device.agreements?.[0]?.id || null;

                                        return (
                                            <div key={device.id} className="px-4 py-3 hover:bg-gray-50 transition-colors">
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex-1 flex gap-3 items-start">
                                                        {/* Device Image Thumbnail */}
                                                        <div className="w-12 h-12 bg-gray-100 border border-gray-200 flex-shrink-0 flex items-center justify-center overflow-hidden">
                                                            {device.images && device.images.length > 0 ? (
                                                                <img
                                                                    src={device.images[0].url}
                                                                    alt={device.title}
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            ) : (
                                                                <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                                                </svg>
                                                            )}
                                                        </div>

                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center flex-wrap gap-2 mb-1">
                                                                <h3 className="text-sm font-semibold text-gray-900 truncate">
                                                                    {device.title || `${device.deviceType?.name || 'Device'} #${device.id.slice(0, 8)}`}
                                                                </h3>
                                                                <span className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium border ${getStatusColor(device.status)}`}>
                                                                    {device.status}
                                                                </span>
                                                            </div>
                                                            <p className="text-[10px] text-gray-500 mb-0.5">
                                                                {t('individualDashboard.type', 'Type')}: {device.deviceType?.name || 'Unknown'}
                                                            </p>
                                                            {device.buyerName && (
                                                                <p className="text-[10px] text-gray-500 mb-0.5">
                                                                    {t('individualDashboard.buyer', 'Buyer')}: {device.buyerName}
                                                                </p>
                                                            )}
                                                            <p className="text-[10px] text-gray-400">
                                                                {t('common.createdAt', 'Created')}: {formatDate(device.createdAt, i18n.language)}
                                                            </p>
                                                        </div>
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

                {/* Incoming Tab */}
                {activeTab === 'INCOMING' && (
                    <div className="bg-white border border-gray-200 overflow-hidden shadow-sm">
                        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                            <h2 className="text-sm font-semibold text-gray-900">
                                {t('individualDashboard.pendingOffers', 'Offers Pending Approval')}
                            </h2>
                            <p className="text-[10px] text-gray-500 mt-0.5">
                                {pendingBoughtAgreements.length === 0
                                    ? t('individualDashboard.noPendingOffers', 'No pending offers requiring your approval.')
                                    : `${pendingBoughtAgreements.length} offer(s) waiting for you`}
                            </p>
                        </div>

                        {pendingBoughtAgreements.length > 0 ? (
                            <div className="divide-y divide-gray-100">
                                {pendingBoughtAgreements.map((agreement) => {
                                    const creatorName = agreement.seller?.businessName || agreement.seller?.user?.fullName || 'Shop';
                                    const tType = getTransactionType(agreement);
                                    let relationLabel = '';
                                    if (tType === 'BUY') {
                                        relationLabel = `${t('individualDashboard.buyer', 'Buyer')}: ${creatorName}`;
                                    } else if (tType === 'EXCHANGE') {
                                        relationLabel = `${t('individualDashboard.exchangePartner', 'Exchange Partner')}: ${creatorName}`;
                                    } else {
                                        relationLabel = `${t('individualDashboard.seller', 'Seller')}: ${creatorName}`;
                                    }
                                    return (
                                        <div key={agreement.id} className="px-4 py-3 hover:bg-gray-50 transition-colors">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex-1 flex gap-3 items-start">
                                                    {/* Device Image Thumbnail */}
                                                    <div className="w-12 h-12 bg-gray-100 border border-gray-200 flex-shrink-0 flex items-center justify-center overflow-hidden">
                                                        {agreement.device?.images && agreement.device.images.length > 0 ? (
                                                            <img
                                                                src={agreement.device.images[0].url}
                                                                alt={agreement.device.title}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        ) : (
                                                            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                                            </svg>
                                                        )}
                                                    </div>

                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center flex-wrap gap-2 mb-1">
                                                            <h3 className="text-sm font-semibold text-gray-900 truncate">
                                                                {agreement.device?.title || `${agreement.device?.deviceType?.name || 'Device'} #${agreement.id.slice(0, 8)}`}
                                                            </h3>
                                                            <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium border border-yellow-200 text-yellow-700 bg-yellow-50">
                                                                {agreement.status}
                                                            </span>
                                                        </div>
                                                        <p className="text-[10px] text-gray-500 mb-0.5">
                                                            {relationLabel}
                                                        </p>
                                                        <p className="text-[10px] text-gray-500 mb-0.5">
                                                            {t('individualDashboard.price', 'Price')}: {agreement.price} {agreement.currency}
                                                        </p>
                                                        <p className="text-[10px] text-gray-400">
                                                            {t('common.createdAt', 'Received')}: {formatDate(agreement.createdAt, i18n.language)}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex gap-1.5">
                                                    <Link
                                                        to={`/agreements/${agreement.id}/pdf`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="px-2.5 py-1 text-[10px] font-medium border border-gray-300 text-gray-700 rounded-none hover:bg-gray-50 transition-colors"
                                                    >
                                                        {t('individualDashboard.viewAgreement', 'View PDF')}
                                                    </Link>
                                                    <button
                                                        onClick={() => handleConfirmAgreement(agreement.id)}
                                                        disabled={actionLoading === `confirm-${agreement.id}`}
                                                        className="px-2.5 py-1 text-[10px] font-medium bg-gray-900 text-white rounded-none hover:bg-gray-800 transition-colors disabled:opacity-60"
                                                    >
                                                        {actionLoading === `confirm-${agreement.id}` ? '...' : t('individualDashboard.approveButton', 'Confirm')}
                                                    </button>
                                                </div>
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
                                    {t('individualDashboard.noPendingOffers', 'No pending offers requiring your approval.')}
                                </p>
                            </div>
                        )}
                    </div>
                )}

                {/* Purchases Tab */}
                {activeTab === 'PURCHASES' && (
                    <div className="bg-white border border-gray-200 overflow-hidden shadow-sm">
                        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                            <h2 className="text-sm font-semibold text-gray-900">
                                {t('individualDashboard.approvedPurchases', 'My Purchases')}
                            </h2>
                            <p className="text-[10px] text-gray-500 mt-0.5">
                                {acceptedBoughtAgreements.length === 0
                                    ? t('individualDashboard.noPurchases', 'No completed purchases.')
                                    : `${acceptedBoughtAgreements.length} device(s) purchased`}
                            </p>
                        </div>

                        {acceptedBoughtAgreements.length > 0 ? (
                            <div className="divide-y divide-gray-100">
                                {acceptedBoughtAgreements.map((agreement) => {
                                    const creatorName = agreement.seller?.businessName || agreement.seller?.user?.fullName || 'Shop';
                                    const tType = getTransactionType(agreement);
                                    let relationLabel = '';
                                    if (tType === 'EXCHANGE') {
                                        relationLabel = `${t('individualDashboard.exchangePartner', 'Exchange Partner')}: ${creatorName}`;
                                    } else {
                                        relationLabel = `${t('individualDashboard.seller', 'Seller')}: ${creatorName}`;
                                    }
                                    return (
                                        <div key={agreement.id} className="px-4 py-3 hover:bg-gray-50 transition-colors">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex-1 flex gap-3 items-start">
                                                    {/* Device Image Thumbnail */}
                                                    <div className="w-12 h-12 bg-gray-100 border border-gray-200 flex-shrink-0 flex items-center justify-center overflow-hidden">
                                                        {agreement.device?.images && agreement.device.images.length > 0 ? (
                                                            <img
                                                                src={agreement.device.images[0].url}
                                                                alt={agreement.device.title}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        ) : (
                                                            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                                            </svg>
                                                        )}
                                                    </div>

                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center flex-wrap gap-2 mb-1">
                                                            <h3 className="text-sm font-semibold text-gray-900 truncate">
                                                                {agreement.device?.title || `${agreement.device?.deviceType?.name || 'Device'} #${agreement.id.slice(0, 8)}`}
                                                            </h3>
                                                            <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium border border-green-200 text-green-700 bg-green-50">
                                                                {agreement.status}
                                                            </span>
                                                        </div>
                                                        <p className="text-[10px] text-gray-500 mb-0.5">
                                                            {relationLabel}
                                                        </p>
                                                        <p className="text-[10px] text-gray-500 mb-0.5">
                                                            {t('individualDashboard.price', 'Price')}: {agreement.price} {agreement.currency}
                                                        </p>
                                                        <p className="text-[10px] text-gray-400">
                                                            {t('common.acceptedAt', 'Accepted')}: {formatDate(agreement.acceptedAt || agreement.updatedAt, i18n.language)}
                                                        </p>
                                                    </div>
                                                </div>

                                                <Link
                                                    to={`/agreements/${agreement.id}/pdf`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="px-2.5 py-1 text-[10px] font-medium border border-gray-300 text-gray-700 rounded-none hover:bg-gray-50 transition-colors"
                                                >
                                                    {t('individualDashboard.viewAgreement', 'View PDF')}
                                                </Link>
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
                                    {t('individualDashboard.noPurchases', 'No completed purchases.')}
                                </p>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Edit Device Modal */}
            {editingDevice && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50 overflow-y-auto animate-fade-in">
                    <div className="bg-white border border-gray-200 shadow-xl max-w-lg w-full overflow-hidden my-8 transform transition-transform duration-300 ease-out scale-100">
                        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
                            <h2 className="text-sm font-semibold text-gray-900">
                                {t('individualDashboard.editDeviceModalTitle', 'Edit Device Information')}
                            </h2>
                            <button
                                onClick={() => setEditingDevice(null)}
                                className="text-gray-500 hover:text-gray-700 font-medium text-xs hover:underline"
                            >
                                Close
                            </button>
                        </div>
                        <div className="p-4 max-h-[75vh] overflow-y-auto relative">
                            {editDetailsLoading && (
                                <div className="absolute inset-0 bg-white bg-opacity-75 z-10 flex items-center justify-center">
                                    <LoadingLogo label="Loading device details..." />
                                </div>
                            )}
                            <form onSubmit={handleUpdateDevice} className="space-y-4">
                                {/* Device Type */}
                                <div>
                                    <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">
                                        {t('createDevice.deviceType', 'Device Type')}
                                    </label>
                                    <input
                                        type="text"
                                        value={editingDevice.deviceType?.name || ''}
                                        disabled
                                        className="w-full px-2.5 py-1.5 text-sm border border-gray-200 bg-gray-50 text-gray-500 rounded-none cursor-not-allowed"
                                    />
                                </div>

                                {/* Title */}
                                <div>
                                    <label htmlFor="edit-title" className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">
                                        {t('createDevice.deviceTitle', 'Title')} <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        id="edit-title"
                                        type="text"
                                        value={editTitle}
                                        onChange={(e) => {
                                            setEditTitle(e.target.value);
                                            if (editTitleError) setEditTitleError(null);
                                        }}
                                        className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500"
                                        placeholder="e.g., iPhone 13 Pro Max 256GB"
                                        required
                                    />
                                    {editTitleError && (
                                        <p className="mt-1 text-xs text-red-600">{editTitleError}</p>
                                    )}
                                </div>

                                {/* Specs fields */}
                                {(() => {
                                    const activeType = editingDevice.deviceType;
                                    if (!activeType || !activeType.fields || activeType.fields.length === 0) return null;
                                    return (
                                        <div className="border border-gray-200 bg-gray-50 p-3">
                                            <div className="flex items-center gap-1.5 mb-2">
                                                <svg className="h-3.5 w-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
                                                </svg>
                                                <h3 className="text-xs font-semibold text-gray-900">{t('createDevice.deviceSpecs', 'Device Specifications')}</h3>
                                            </div>
                                            <div className="space-y-3">
                                                {activeType.fields.map((f) => (
                                                    <div key={f.id}>
                                                        <label htmlFor={`edit-field-${f.key}`} className="block text-[10px] font-medium text-gray-500 mb-0.5">
                                                            {f.label}{f.required ? <span className="text-red-500 ml-0.5">*</span> : <span className="text-gray-400 text-[10px] ml-1">(Optional)</span>}
                                                        </label>
                                                        <input
                                                            id={`edit-field-${f.key}`}
                                                            type="text"
                                                            value={editFields[f.key] ?? ''}
                                                            onChange={(e) => setEditField(f.key, e.target.value)}
                                                            className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 bg-white"
                                                            placeholder={f.key.replace(/_/g, ' ')}
                                                            required={Boolean(f.required)}
                                                        />
                                                        {f.dataType === 'ENUM' && f.options && f.options.length > 0 && (
                                                            <p className="mt-0.5 text-[10px] text-gray-400">
                                                                Options: {f.options.join(', ')}
                                                            </p>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })()}

                                {/* Image Uploader */}
                                <ImageUploader
                                    images={editImages}
                                    setImages={setEditImages}
                                    imagePreviews={editImagePreviews}
                                    setImagePreviews={setEditImagePreviews}
                                    maxImages={5}
                                    label="Device Images"
                                    allowCamera={true}
                                    cameraText="Take photo"
                                />

                                {/* Buttons */}
                                <div className="pt-2 flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setEditingDevice(null)}
                                        className="flex-1 px-4 py-2 border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={editSubmitLoading}
                                        className="flex-1 px-4 py-2 bg-gray-900 text-white text-xs font-medium hover:bg-gray-800 transition-colors disabled:opacity-60"
                                    >
                                        {editSubmitLoading ? 'Saving...' : 'Save Changes'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
            {/* Stolen Device Confirmation Modal */}
            {deviceToMarkStolen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50 overflow-y-auto animate-fade-in">
                    <div className="bg-white border border-gray-200 shadow-xl max-w-md w-full overflow-hidden transform transition-transform duration-300 ease-out scale-100">
                        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
                            <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-1.5 text-red-600">
                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                                <span>Report Device Stolen</span>
                            </h2>
                            <button
                                onClick={() => setDeviceToMarkStolen(null)}
                                className="text-gray-500 hover:text-gray-700 font-medium text-xs hover:underline"
                            >
                                Close
                            </button>
                        </div>
                        <div className="p-4 space-y-3">
                            <p className="text-xs text-gray-700">
                                Are you sure you want to mark <strong className="text-gray-900">{deviceToMarkStolen.title || `${deviceToMarkStolen.deviceType?.name || 'Device'} #${deviceToMarkStolen.id.slice(0, 8)}`}</strong> as stolen?
                            </p>
                            <div className="bg-red-50 border border-red-200 p-3 rounded-none text-xs text-red-800">
                                <strong>Warning:</strong> Marking this device as stolen will restrict it from being sold. This action cannot be undone.
                            </div>
                        </div>
                        <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 flex gap-3">
                            <button
                                onClick={() => setDeviceToMarkStolen(null)}
                                className="flex-1 px-4 py-2 border border-gray-300 text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={async () => {
                                    const devId = deviceToMarkStolen.id;
                                    setDeviceToMarkStolen(null);
                                    await performMarkAsStolen(devId);
                                }}
                                className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-colors"
                            >
                                Mark Stolen
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}