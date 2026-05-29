import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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

    // Check user type and subscription status
    const isIndividual = user?.type === 'INDIVIDUAL';
    const isShop = user?.type === 'SHOP';
    const activeSubscription = subscription?.activeSubscription || null;
    const hasActiveSubscription = Boolean(activeSubscription);
    const subscriptionExpired = activeSubscription && new Date(activeSubscription.endAt) < new Date();

    // Calculate device count per type for individuals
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

    // Calculate payment amount for individuals
    const paymentAmount = useMemo(() => {
        if (!isIndividual || !selectedType || !planSettings) return 0;
        
        const currentCount = devicesPerType[selectedType.id] || 0;
        if (currentCount === 0) {
            // First device of this type
            return planSettings.registerDeviceFee || 0;
        } else {
            // Additional device of this type
            return planSettings.extraDeviceFee || 0;
        }
    }, [isIndividual, selectedType, devicesPerType, planSettings]);

    // Determine if user can create device
    const canCreateDevice = useMemo(() => {
        if (isIndividual) {
            return true; // Individuals can always create, but pay fees
        }
        if (isShop) {
            return hasActiveSubscription && !subscriptionExpired;
        }
        return false;
    }, [isIndividual, isShop, hasActiveSubscription, subscriptionExpired]);

    // Determine what message to show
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

                // Load subscription data for shops
                if (isShop) {
                    promises.push(subscriptionApi.getMySubscription());
                }

                // Load plan settings for individuals
                if (isIndividual) {
                    promises.push(subscriptionApi.getSubscriptionSettings());
                }

                const results = await Promise.all(promises);
                
                setTypes(results[0].data);
                setDevices(results[1].data || []);
                
                if (isShop && results[2]) {
                    setSubscription(results[2].data || null);
                }
                
                if (isIndividual && (isShop ? results[3] : results[2])) {
                    setPlanSettings((isShop ? results[3] : results[2]).data || null);
                }

                if (results[0].data.length > 0) setDeviceTypeId(results[0].data[0].id);
            } catch (err) {
                setError(err.message || 'Failed to load data');
            } finally {
                setLoading(false);
            }
        }

        load();
    }, [isIndividual, isShop]);

    useEffect(() => {
        // reset dynamic fields when type changes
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
            // Check subscription for shops
            if (isShop && !canCreateDevice) {
                if (!hasActiveSubscription) {
                    throw new Error(t('createDevice.subscriptionRequired', 'You need an active subscription to create devices. Please subscribe first.'));
                }
                if (subscriptionExpired) {
                    throw new Error(t('createDevice.subscriptionExpired', 'Your subscription has expired. Please renew your subscription.'));
                }
            }

            // Show payment confirmation for individuals
            if (isIndividual && paymentAmount > 0) {
                const currentCount = devicesPerType[selectedType.id] || 0;
                const isFirstDevice = currentCount === 0;
                const feeType = isFirstDevice ? 'registration' : 'extra device';
                const feeAmount = isFirstDevice ? planSettings.registerDeviceFee : planSettings.extraDeviceFee;
                
                const confirmMessage = t('createDevice.paymentConfirm', 
                    `Creating this device will cost ${feeAmount} ${planSettings.currency || 'RWF'} (${feeType} fee). Do you want to proceed?`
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

    if (loading) return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <LoadingLogo fullScreen />
        </div>
    );

    if (!types.length) return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <div className="text-center">
                <div className="bg-yellow-50 rounded-lg p-6 max-w-md">
                    <svg className="h-12 w-12 text-yellow-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <h3 className="text-lg font-medium text-yellow-800 mb-2">{t('createDevice.noTypesTitle', 'No Device Types Available')}</h3>
                    <p className="text-sm text-yellow-700">
                        {t('createDevice.noTypesDesc', 'Please contact an administrator to create device types before listing devices.')}
                    </p>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="mb-8">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="mb-4 inline-flex items-center text-sm font-medium text-gray-500 hover:text-gray-700 transition-colors"
                    >
                        <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        {t('common.back', 'Back')}
                    </button>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="bg-blue-100 rounded-lg p-2">
                            <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-gray-900">{t('createDevice.title', 'Create New Device')}</h1>
                            <p className="mt-1 text-sm text-gray-500">
                                {t('createDevice.subtitle', 'List a new device for sale on the marketplace')}
                            </p>
                        </div>
                    </div>
                </div>

                {error && (
                    <ErrorAlert className="mb-6" message={error} />
                )}

                {/* Subscription restriction for shops */}
                {isShop && restrictionMessage === 'subscriptionRequired' && (
                    <div className="mb-6 bg-orange-50 border-l-4 border-orange-400 p-4 rounded-md">
                        <div className="flex items-start">
                            <div className="shrink-0">
                                <svg className="h-5 w-5 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                            </div>
                            <div className="ml-3">
                                <p className="text-sm font-medium text-orange-800">{t('createDevice.subscriptionRequiredTitle', 'Subscription Required')}</p>
                                <p className="text-sm text-orange-700 mt-1">
                                    {t('createDevice.subscriptionRequiredDesc', 'You need an active subscription to create devices.')}
                                    <button
                                        type="button"
                                        onClick={() => navigate('/seller/subscription')}
                                        className="ml-2 underline font-medium hover:text-orange-900"
                                    >
                                        {t('createDevice.subscribeNow', 'Subscribe Now')}
                                    </button>
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {isShop && restrictionMessage === 'subscriptionExpired' && (
                    <div className="mb-6 bg-red-50 border-l-4 border-red-400 p-4 rounded-md">
                        <div className="flex items-start">
                            <div className="shrink-0">
                                <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                            </div>
                            <div className="ml-3">
                                <p className="text-sm font-medium text-red-800">{t('createDevice.subscriptionExpiredTitle', 'Subscription Expired')}</p>
                                <p className="text-sm text-red-700 mt-1">
                                    {t('createDevice.subscriptionExpiredDesc', 'Your subscription has expired. Please renew to create devices.')}
                                    <button
                                        type="button"
                                        onClick={() => navigate('/seller/subscription')}
                                        className="ml-2 underline font-medium hover:text-red-900"
                                    >
                                        {t('createDevice.renewNow', 'Renew Now')}
                                    </button>
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Payment info for individuals */}
                {isIndividual && paymentAmount > 0 && (
                    <div className="mb-6 bg-blue-50 border-l-4 border-blue-400 p-4 rounded-md">
                        <div className="flex items-start">
                            <div className="shrink-0">
                                <svg className="h-5 w-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                                </svg>
                            </div>
                            <div className="ml-3">
                                <p className="text-sm font-medium text-blue-800">{t('createDevice.paymentRequired', 'Payment Required')}</p>
                                <p className="text-sm text-blue-700 mt-1">
                                    {(() => {
                                        const currentCount = devicesPerType[selectedType?.id] || 0;
                                        const isFirstDevice = currentCount === 0;
                                        return isFirstDevice 
                                            ? t('createDevice.firstDeviceFee', `This is your first ${selectedType?.name || 'device'} - registration fee: ${paymentAmount} ${planSettings.currency || 'RWF'}`)
                                            : t('createDevice.extraDeviceFee', `Additional ${selectedType?.name || 'device'} - extra device fee: ${paymentAmount} ${planSettings.currency || 'RWF'}`);
                                    })()}
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {success && (
                    <div className="mb-6 bg-green-50 border-l-4 border-green-400 p-4 rounded-md">
                        <div className="flex">
                            <div className="shrink-0">
                                <svg className="h-5 w-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                </svg>
                            </div>
                            <div className="ml-3">
                                <p className="text-sm text-green-700">{success}</p>
                            </div>
                        </div>
                    </div>
                )}

                {!canCreateDevice ? (
                    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                        <div className="px-6 py-8 text-center">
                            <svg className="h-12 w-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5-4a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                            <h3 className="text-lg font-medium text-gray-900 mb-2">
                                {isShop ? t('createDevice.subscriptionRequiredTitle', 'Subscription Required') : t('createDevice.accessDenied', 'Access Denied')}
                            </h3>
                            <p className="text-gray-600 mb-6">
                                {isShop 
                                    ? t('createDevice.shopSubscriptionDesc', 'Shops need an active subscription to create devices.')
                                    : t('createDevice.unknownUserType', 'Unknown user type.')
                                }
                            </p>
                            {isShop && (
                                <button
                                    type="button"
                                    onClick={() => navigate('/seller/subscription')}
                                    className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
                                >
                                    {t('createDevice.subscribeNow', 'Subscribe Now')}
                                </button>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                            <h2 className="text-lg font-semibold text-gray-900">{t('createDevice.deviceInfo', 'Device Information')}</h2>
                        </div>
                        <div className="p-6">
                            <form onSubmit={onSubmit} className="space-y-6">
                                {/* Device Type Selection */}
                                <div>
                                    <label htmlFor="deviceType" className="block text-sm font-medium text-gray-700 mb-1">
                                        {t('createDevice.deviceType', 'Device Type')} <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        id="deviceType"
                                        value={deviceTypeId}
                                        onChange={(e) => setDeviceTypeId(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors bg-white"
                                    >
                                        {types.map((t) => (
                                            <option key={t.id} value={t.id}>{t.name}</option>
                                        ))}
                                    </select>
                                    <p className="mt-1 text-xs text-gray-500">
                                        {t('createDevice.selectTypeDesc', 'Select the category that best describes your device')}
                                    </p>
                                </div>

                                {/* Title Field */}
                                <div>
                                    <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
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
                                        className={`w-full px-3 py-2 rounded-lg transition-colors ${titleError ? 'border border-red-500 focus:ring-1 focus:ring-red-300 focus:border-red-500' : 'border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent'}`}
                                        placeholder={t('createDevice.titlePlaceholder', 'e.g., iPhone 13 Pro Max 256GB - Space Gray')}
                                        required
                                    />
                                    <p className="mt-1 text-xs text-gray-500">
                                        {t('createDevice.titleDesc', 'A descriptive title helps buyers find your device')}
                                    </p>
                                    {titleError && (
                                        <p className="mt-2 text-sm text-red-600">{titleError}</p>
                                    )}
                                </div>

                                {/* Dynamic Fields Section */}
                                {selectedType && selectedType.fields && selectedType.fields.length > 0 && (
                                    <div className="bg-gray-50 rounded-lg border border-gray-200 p-5">
                                        <div className="flex items-center gap-2 mb-4">
                                            <svg className="h-5 w-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                            </svg>
                                            <h3 className="text-md font-semibold text-gray-900">{t('createDevice.deviceSpecs', 'Device Specifications')}</h3>
                                        </div>
                                        <div className="space-y-4">
                                            {selectedType.fields.map((f) => (
                                                <div key={f.id}>
                                                    <label htmlFor={`field-${f.key}`} className="block text-sm font-medium text-gray-700 mb-1">
                                                        {f.label}{f.required ? <span className="text-red-500 ml-1">*</span> : <span className="text-gray-400 text-xs ml-1">({t('common.optional', 'Optional')})</span>}
                                                    </label>
                                                    <input
                                                        id={`field-${f.key}`}
                                                        type="text"
                                                        value={fieldValues[f.key] ?? ''}
                                                        onChange={(e) => setField(f.key, e.target.value)}
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                                                        placeholder={f.key.replace(/_/g, ' ')}
                                                        required={Boolean(f.required)}
                                                    />
                                                    {f.dataType === 'ENUM' && f.options && f.options.length > 0 && (
                                                        <p className="mt-1 text-xs text-gray-500">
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
                                    cameraText="Take a photo"
                                />

                                {/* Submit Button */}
                                <div className="pt-4">
                                    <Button
                                        type="submit"
                                        fullWidth
                                        loading={submitLoading}
                                        loadingText={t('createDevice.creating', 'Creating...')}
                                    >
                                        {t('createDevice.submit', 'Create Device')}
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}