import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import * as deviceTypeApi from '../../api/deviceTypeApi';
import * as deviceApi from '../../api/deviceApi';
import * as subscriptionApi from '../../api/subscriptionApi';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from 'react-i18next';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import { Button } from '@/components/ui/button';
import ImageUploader from '../../components/ImageUploader';

export default function CreateDevicePage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const queryTypeId = useMemo(() => new URLSearchParams(location.search).get('typeId') || '', [location.search]);
    const { user } = useAuth();
    const [types, setTypes] = useState([]);
    const [devices, setDevices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);
    const [submitLoading, setSubmitLoading] = useState(false);

    const [deviceTypeId, setDeviceTypeId] = useState('');
    const [title, setTitle] = useState('');
    const [images, setImages] = useState([]);
    const [imagePreviews, setImagePreviews] = useState([]);
    const [titleError, setTitleError] = useState(null);

    const [subscription, setSubscription] = useState(null);
    const [planSettings, setPlanSettings] = useState(null);

    const selectedType = useMemo(() => types.find((t) => t.id === deviceTypeId) || null, [types, deviceTypeId]);

    const [fieldValues, setFieldValues] = useState({});

    const isIndividual = user?.type === 'INDIVIDUAL';
    const isShop = user?.type === 'SHOP';
    const activeSubscription = subscription?.activeSubscription || null;
    const hasActiveSubscription = Boolean(activeSubscription);
    const subscriptionExpired = activeSubscription && new Date(activeSubscription.endAt) < new Date();

    const devicesPerType = useMemo(() => {
        const counts = {};
        devices.forEach(device => {
            const typeId = device.deviceType?.id;
            if (typeId) {
                counts[typeId] = (counts[typeId] || 0) + 1;
            }
        });
        return counts;
    }, [devices]);

    const activeDevicesPerType = useMemo(() => {
        const counts = {};
        devices.forEach(device => {
            if (device.status === 'ACTIVE') {
                const typeId = device.deviceType?.id;
                if (typeId) {
                    counts[typeId] = (counts[typeId] || 0) + 1;
                }
            }
        });
        return counts;
    }, [devices]);

    const limitReached = useMemo(() => {
        if (!isIndividual || !selectedType) return false;
        const currentActiveCount = activeDevicesPerType[selectedType.id] || 0;
        return currentActiveCount >= 2;
    }, [isIndividual, selectedType, activeDevicesPerType]);

    const paymentAmount = useMemo(() => {
        if (!isIndividual || !selectedType || !planSettings) return 0;
        
        const currentActiveCount = activeDevicesPerType[selectedType.id] || 0;
        if (currentActiveCount < 2) {
            return planSettings.registerDeviceFee || 0;
        }
        return 0;
    }, [isIndividual, selectedType, activeDevicesPerType, planSettings]);

    const canCreateDevice = useMemo(() => {
        if (isIndividual) {
            return true;
        }
        if (isShop) {
            return hasActiveSubscription && !subscriptionExpired;
        }
        return false;
    }, [isIndividual, isShop, hasActiveSubscription, subscriptionExpired]);

    const restrictionMessage = useMemo(() => {
        if (isShop && !hasActiveSubscription) {
            return 'subscriptionRequired';
        }
        if (isShop && subscriptionExpired) {
            return 'subscriptionExpired';
        }
        return null;
    }, [isShop, hasActiveSubscription, subscriptionExpired]);

    useEffect(() => {
        async function load() {
            setLoading(true);
            setError(null);
            try {
                const promises = [
                    deviceTypeApi.listDeviceTypes(),
                    deviceApi.listMyDevices({ limit: 1000 })
                ];

                if (isShop) {
                    promises.push(subscriptionApi.getMySubscription());
                }

                if (isIndividual) {
                    promises.push(subscriptionApi.getSubscriptionSettings());
                }

                const results = await Promise.all(promises);
                
                const allTypes = results[0].data || [];
                setTypes(allTypes);
                setDevices(results[1].data || []);
                
                if (isShop && results[2]) {
                    setSubscription(results[2].data || null);
                }
                
                if (isIndividual && (isShop ? results[3] : results[2])) {
                    setPlanSettings((isShop ? results[3] : results[2]).data || null);
                }

                if (queryTypeId && allTypes.some((t) => t.id === queryTypeId)) {
                    setDeviceTypeId(queryTypeId);
                } else if (allTypes.length > 0) {
                    setDeviceTypeId(allTypes[0].id);
                }
            } catch (err) {
                setError(err.message || 'Failed to load data');
            } finally {
                setLoading(false);
            }
        }

        load();
    }, [isIndividual, isShop]);

    useEffect(() => {
        setFieldValues({});
    }, [deviceTypeId]);

    function setField(key, value) {
        setFieldValues((prev) => ({ ...prev, [key]: value }));
    }

    async function onSubmit(e) {
        e.preventDefault();
        setError(null);
        setSuccess(null);
        setTitleError(null);
        setSubmitLoading(true);

        const normalizedTitle = title.trim();
        if (normalizedTitle.length < 2) {
            setTitleError(t('createDevice.titleRequired', 'Title is required.'));
            setSubmitLoading(false);
            return;
        }

        try {
            if (isShop && !canCreateDevice) {
                if (!hasActiveSubscription) {
                    throw new Error(t('createDevice.subscriptionRequired', 'You need an active subscription to create devices.'));
                }
                if (subscriptionExpired) {
                    throw new Error(t('createDevice.subscriptionExpired', 'Your subscription has expired.'));
                }
            }

            if (isIndividual && paymentAmount > 0) {
                const currentActiveCount = activeDevicesPerType[selectedType.id] || 0;
                const isFirstDevice = currentActiveCount === 0;
                const deviceNumText = isFirstDevice ? 'first' : 'second';
                const feeAmount = planSettings.registerDeviceFee || 0;
                
                const confirmMessage = t('createDevice.paymentConfirm', 
                    `Creating this ${deviceNumText} device will cost ${feeAmount} ${planSettings.currency || 'RWF'} (registration fee). Proceed?`
                );
                
                if (!window.confirm(confirmMessage)) {
                    setSubmitLoading(false);
                    return;
                }
            }

            const payloadFields = {};
            for (const f of selectedType?.fields || []) {
                const v = fieldValues[f.key];
                if (v !== undefined && v !== '') payloadFields[f.key] = v;
            }

            await deviceApi.createDevice({
                deviceTypeId,
                title: normalizedTitle,
                fields: payloadFields,
                images
            });

            setSuccess(t('createDevice.success', 'Device created successfully!'));
            setTitle('');
            setImages([]);
            setImagePreviews([]);
            setFieldValues({});
            setTitleError(null);

            navigate('/seller/devices');
        } catch (err) {
            setError(err.message || t('createDevice.createError', 'Failed to create device'));
        } finally {
            setSubmitLoading(false);
        }
    }

    const inputClass = "w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500";
    const selectClass = "w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 bg-white";

    if (loading) return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <LoadingLogo />
        </div>
    );

    if (!types.length) return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <div className="text-center">
                <div className="border border-yellow-200 bg-yellow-50 p-5 max-w-md">
                    <svg className="h-10 w-10 text-yellow-600 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <h3 className="text-sm font-semibold text-yellow-800 mb-1">{t('createDevice.noTypesTitle', 'No Device Types Available')}</h3>
                    <p className="text-xs text-yellow-700">
                        {t('createDevice.noTypesDesc', 'Please contact an administrator to create device types.')}
                    </p>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                {/* Header - Compact */}
                <div className="mb-5">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="inline-flex items-center text-xs font-medium text-gray-500 hover:text-gray-700 mb-3"
                    >
                        <svg className="mr-1 h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        {t('common.back', 'Back')}
                    </button>
                    <div className="flex items-center gap-2">
                        <div className="bg-gray-100 border border-gray-200 p-1.5">
                            <svg className="h-4 w-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold text-gray-900">{t('createDevice.title', 'Create New Device')}</h1>
                            <p className="mt-0.5 text-xs text-gray-500">
                                {t('createDevice.subtitle', 'List a new device for sale on the marketplace')}
                            </p>
                        </div>
                    </div>
                </div>

                {error && (
                    <ErrorAlert className="mb-5" message={error} />
                )}

                {/* Subscription restriction banners - Minimal */}
                {isShop && restrictionMessage === 'subscriptionRequired' && (
                    <div className="mb-5 border border-yellow-200 bg-yellow-50 p-3">
                        <div className="flex items-start gap-2">
                            <svg className="h-4 w-4 text-yellow-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            <div className="flex-1">
                                <p className="text-xs font-semibold text-yellow-800">{t('createDevice.subscriptionRequiredTitle', 'Subscription Required')}</p>
                                <p className="text-[10px] text-yellow-700 mt-0.5">
                                    {t('createDevice.subscriptionRequiredDesc', 'You need an active subscription to create devices.')}
                                    <button
                                        type="button"
                                        onClick={() => navigate('/seller/subscription')}
                                        className="ml-1 underline font-medium hover:text-yellow-900"
                                    >
                                        {t('createDevice.subscribeNow', 'Subscribe Now')}
                                    </button>
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {isShop && restrictionMessage === 'subscriptionExpired' && (
                    <div className="mb-5 border border-red-200 bg-red-50 p-3">
                        <div className="flex items-start gap-2">
                            <svg className="h-4 w-4 text-red-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            <div className="flex-1">
                                <p className="text-xs font-semibold text-red-800">{t('createDevice.subscriptionExpiredTitle', 'Subscription Expired')}</p>
                                <p className="text-[10px] text-red-700 mt-0.5">
                                    {t('createDevice.subscriptionExpiredDesc', 'Your subscription has expired.')}
                                    <button
                                        type="button"
                                        onClick={() => navigate('/seller/subscription')}
                                        className="ml-1 underline font-medium hover:text-red-900"
                                    >
                                        {t('createDevice.renewNow', 'Renew Now')}
                                    </button>
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Limit reached banner */}
                {isIndividual && limitReached && (
                    <div className="mb-5 border border-red-200 bg-red-50 p-3">
                        <div className="flex items-start gap-2">
                            <svg className="h-4 w-4 text-red-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                            </svg>
                            <div className="flex-1">
                                <p className="text-xs font-semibold text-red-800">Limit Reached</p>
                                <p className="text-[10px] text-red-700 mt-0.5">
                                    Individual accounts can register a maximum of 2 active devices per device type. Please shift to use the SHOP account or wait the reset.
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Payment info banner - Minimal */}
                {isIndividual && !limitReached && paymentAmount > 0 && (
                    <div className="mb-5 border border-blue-200 bg-blue-50 p-3">
                        <div className="flex items-start gap-2">
                            <svg className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                            </svg>
                            <div className="flex-1">
                                <p className="text-xs font-semibold text-blue-800">{t('createDevice.paymentRequired', 'Payment Required')}</p>
                                <p className="text-[10px] text-blue-700 mt-0.5">
                                    {(() => {
                                        const currentActiveCount = activeDevicesPerType[selectedType?.id] || 0;
                                        const isFirstDevice = currentActiveCount === 0;
                                        return isFirstDevice 
                                            ? t('createDevice.firstDeviceFee', `First ${selectedType?.name || 'device'} - Registration: ${paymentAmount} ${planSettings?.currency || 'RWF'}`)
                                            : t('createDevice.secondDeviceFee', `Second ${selectedType?.name || 'device'} - Registration: ${paymentAmount} ${planSettings?.currency || 'RWF'}`);
                                    })()}
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Success Message */}
                {success && (
                    <div className="mb-5 border border-green-200 bg-green-50 p-3">
                        <div className="flex items-start gap-2">
                            <svg className="h-4 w-4 text-green-600 shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                            <p className="text-xs text-green-700">{success}</p>
                        </div>
                    </div>
                )}

                {/* Main Form Card */}
                {!canCreateDevice ? (
                    <div className="bg-white border border-gray-200 shadow-sm overflow-hidden">
                        <div className="p-6 text-center">
                            <svg className="h-10 w-10 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5-4a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                            <h3 className="text-sm font-semibold text-gray-900 mb-1">
                                {isShop ? t('createDevice.subscriptionRequiredTitle', 'Subscription Required') : t('createDevice.accessDenied', 'Access Denied')}
                            </h3>
                            <p className="text-xs text-gray-500 mb-4">
                                {isShop 
                                    ? t('createDevice.shopSubscriptionDesc', 'Shops need an active subscription to create devices.')
                                    : t('createDevice.unknownUserType', 'Unknown user type.')
                                }
                            </p>
                            {isShop && (
                                <button
                                    type="button"
                                    onClick={() => navigate('/seller/subscription')}
                                    className="inline-flex items-center px-3 py-1.5 text-xs font-medium bg-gray-900 text-white hover:bg-gray-800 transition-colors"
                                >
                                    {t('createDevice.subscribeNow', 'Subscribe Now')}
                                </button>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="bg-white border border-gray-200 shadow-sm overflow-hidden">
                        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                            <h2 className="text-sm font-semibold text-gray-900">{t('createDevice.deviceInfo', 'Device Information')}</h2>
                        </div>
                        <div className="p-4">
                            <form onSubmit={onSubmit} className="space-y-4">
                                {/* Device Type Selection */}
                                <div>
                                    <label htmlFor="deviceType" className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">
                                        {t('createDevice.deviceType', 'Device Type')} <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        id="deviceType"
                                        value={deviceTypeId}
                                        onChange={(e) => setDeviceTypeId(e.target.value)}
                                        className={selectClass}
                                    >
                                        {types.map((t) => (
                                            <option key={t.id} value={t.id}>{t.name}</option>
                                        ))}
                                    </select>
                                    <p className="mt-1 text-[10px] text-gray-400">
                                        {t('createDevice.selectTypeDesc', 'Select the category that best describes your device')}
                                    </p>
                                </div>

                                {!limitReached && (
                                    <>
                                        {/* Title Field */}
                                        <div>
                                            <label htmlFor="title" className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">
                                                {t('createDevice.deviceTitle', 'Title')} <span className="text-red-500">*</span>
                                            </label>
                                            <input
                                                id="title"
                                                type="text"
                                                value={title}
                                                onChange={(e) => {
                                                    setTitle(e.target.value);
                                                    if (titleError) setTitleError(null);
                                                }}
                                                className={`${inputClass} ${titleError ? 'border-red-500' : ''}`}
                                                placeholder={t('createDevice.titlePlaceholder', 'e.g., iPhone 13 Pro Max 256GB')}
                                                required
                                            />
                                            <p className="mt-1 text-[10px] text-gray-400">
                                                {t('createDevice.titleDesc', 'A descriptive title helps buyers find your device')}
                                            </p>
                                            {titleError && (
                                                <p className="mt-1 text-xs text-red-600">{titleError}</p>
                                            )}
                                        </div>

                                        {/* Dynamic Fields Section */}
                                        {selectedType && selectedType.fields && selectedType.fields.length > 0 && (
                                            <div className="border border-gray-200 bg-gray-50 p-3">
                                                <div className="flex items-center gap-1.5 mb-2">
                                                    <svg className="h-3.5 w-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
                                                    </svg>
                                                    <h3 className="text-xs font-semibold text-gray-900">{t('createDevice.deviceSpecs', 'Device Specifications')}</h3>
                                                </div>
                                                <div className="space-y-3">
                                                    {selectedType.fields.map((f) => (
                                                        <div key={f.id}>
                                                            <label htmlFor={`field-${f.key}`} className="block text-[10px] font-medium text-gray-500 mb-0.5">
                                                                {f.label}{f.required ? <span className="text-red-500 ml-0.5">*</span> : <span className="text-gray-400 text-[10px] ml-1">(Optional)</span>}
                                                            </label>
                                                            <input
                                                                id={`field-${f.key}`}
                                                                type="text"
                                                                value={fieldValues[f.key] ?? ''}
                                                                onChange={(e) => setField(f.key, e.target.value)}
                                                                className={inputClass}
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
                                        )}

                                        {/* Image Upload Section */}
                                        <ImageUploader
                                            images={images}
                                            setImages={setImages}
                                            imagePreviews={imagePreviews}
                                            setImagePreviews={setImagePreviews}
                                            maxImages={5}
                                            label="Device Images"
                                            allowCamera={true}
                                            cameraText="Take photo"
                                        />

                                        {/* Submit Button */}
                                        <div className="pt-2">
                                            <Button
                                                type="submit"
                                                fullWidth
                                                loading={submitLoading}
                                                loadingText={t('createDevice.creating', 'Creating...')}
                                                disabled={limitReached}
                                                className="rounded-none text-sm py-1.5 bg-gray-900 hover:bg-gray-800"
                                            >
                                                {t('createDevice.submit', 'Create Device')}
                                            </Button>
                                        </div>
                                    </>
                                )}
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}