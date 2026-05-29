import { useEffect, useState } from 'react';

import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import * as deviceApi from '../../api/deviceApi';
import * as agreementApi from '../../api/agreementApi';
import * as sellerApi from '../../api/sellerApi';
import { useTranslation } from 'react-i18next';
import ImageUploader from '../../components/ImageUploader';
import { formatApiError } from '../../utils/formatters';
import { useAuth } from '../../hooks/useAuth';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import MessageAlert from '@/components/MessageAlert';

function formatFieldValue(value) {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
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

function formatLocationParts(data) {
    if (!data) return '';

    const parts = [data.province, data.district, data.sector, data.cell, data.village].filter(Boolean);
    const extras = [
        data.noticeableName ? `Near ${data.noticeableName}` : null,
        data.houseName ? `House: ${data.houseName}` : null,
        data.floor ? `Floor: ${data.floor}` : null
    ].filter(Boolean);

    const base = parts.join(', ');
    const extra = extras.length ? ` (${extras.join(', ')})` : '';
    return (base || extra) ? `${base}${extra}`.trim() : (data.location || '');
}

/* ────────────────────────────────────────────────────────── */
function mapDeviceFieldsToValues(fieldValues = []) {
    return fieldValues.reduce((acc, entry) => {
        const key = entry.deviceField?.key;
        if (!key) return acc;
        acc[key] = entry.value ?? '';
        return acc;
    }, {});
}

function DeviceImageGallery({ images }) {
    const { t } = useTranslation();
    const [lightbox, setLightbox] = useState(null); // url string or null

    if (!images || images.length === 0) return null;

    return (
        <div className="mt-6 pt-6 border-t border-gray-200">
            <h3 className="text-md font-semibold text-gray-900 mb-3">{t('sellerDeviceDetail.photos', 'Photos')}</h3>

            {/* Thumbnails */}
            <div className="flex gap-3 flex-wrap">
                {images.map((img) => (
                    <button
                        key={img.id}
                        type="button"
                        onClick={() => setLightbox(img.url)}
                        className="w-24 h-24 rounded-lg overflow-hidden border border-gray-200 hover:border-blue-400 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <img
                            src={img.url}
                            alt="Device"
                            className="w-full h-full object-cover"
                        />
                    </button>
                ))}
            </div>

            {/* Lightbox */}
            {lightbox && (
                <div
                    className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
                    onClick={() => setLightbox(null)}
                >
                    <div
                        className="relative max-w-3xl w-full"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setLightbox(null)}
                            className="absolute -top-10 right-0 text-white text-sm hover:underline"
                        >
                            ✕ {t('common.close', 'Close')}
                        </button>
                        <img
                            src={lightbox}
                            alt="Device enlarged"
                            className="w-full max-h-[80vh] object-contain rounded-lg"
                        />
                    </div>
                </div>
            )}
        </div>
    );
}


/* ────────────────────────────────────────────────────────── */
/* Main page                                                  */
/* ────────────────────────────────────────────────────────── */
export default function SellerDeviceDetailPage() {
    const { t, i18n } = useTranslation();
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { type } = useAuth();

    const [device, setDevice] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const routeSharedExchangeDeviceId = location.state?.selectedSharedExchangeDeviceId || '';

    // Transaction mode
    const [mode, setMode] = useState(() => location.state?.initialMode || (location.state?.selectedSharedExchangeDeviceId ? 'EXCHANGE' : 'SELL'));

    // Client info
    const [clientFullName, setClientFullName] = useState('');
    const [clientNationalId, setClientNationalId] = useState('');
    const [clientLocation, setClientLocation] = useState('');
    const [clientEmail, setClientEmail] = useState('');
    const [sendAgreementEmail, setSendAgreementEmail] = useState(false);

    const [clientPhoto, setClientPhoto] = useState([]);
    const [clientPhotoPreviews, setClientPhotoPreviews] = useState([]);

    // Client search
    const [clientSearchQuery, setClientSearchQuery] = useState('');
    const [clientSearchResults, setClientSearchResults] = useState([]);
    const [isSearchingClients, setIsSearchingClients] = useState(false);
    const [selectedClient, setSelectedClient] = useState(null);
    const [shopSearchQuery, setShopSearchQuery] = useState('');
    const [shopSearchResults, setShopSearchResults] = useState([]);
    const [isSearchingShops, setIsSearchingShops] = useState(false);
    const [grantAccessLoading, setGrantAccessLoading] = useState(false);
    const [grantAccessSuccess, setGrantAccessSuccess] = useState(null);
    const [revokeAccessLoading, setRevokeAccessLoading] = useState(false);
    const [sharedExchangeDevices, setSharedExchangeDevices] = useState([]);
    const [sharedExchangeDeviceId, setSharedExchangeDeviceId] = useState('');
    const [selectedGrantedDeviceTypeId, setSelectedGrantedDeviceTypeId] = useState('');
    const [sharedExchangeLoading, setSharedExchangeLoading] = useState(false);

    // Pricing
    const [topUpPlan, setTopUpPlan] = useState('');
    const [price, setPrice] = useState('');
    const [currency, setCurrency] = useState('RWF');

    // Warranty
    const [conditions, setConditions] = useState('');
    const [warrantyMonths, setWarrantyMonths] = useState('');
    const [warrantyDetails, setWarrantyDetails] = useState('');

    // Exchange-specific — keyed by deviceField.key, mirrors the seller's device fields
    const [clientPhoneFields, setClientPhoneFields] = useState({});
    const [extraAmount, setExtraAmount] = useState('');
    const [paidBy, setPaidBy] = useState('CLIENT'); // 'CLIENT' | 'SELLER' | 'NONE'
    const [clientImages, setClientImages] = useState([]);
    const [clientImagePreviews, setClientImagePreviews] = useState([]);

    const [submitLoading, setSubmitLoading] = useState(false);
    const [submitSuccess, setSubmitSuccess] = useState(null);
    const [submitWarning, setSubmitWarning] = useState(null);
    const [fieldErrors, setFieldErrors] = useState(null);

    function fieldErrorMsg(keys) {
        if (!fieldErrors) return null;
        for (const k of keys) {
            const v = fieldErrors[k];
            if (v) return Array.isArray(v) ? v.join('; ') : String(v);
        }
        return null;
    }

    function hasFieldError(keys) {
        return Boolean(fieldErrorMsg(keys));
    }

    function isClientProfileValidationError(normalizedErrors, messageText = '') {
        const text = String(messageText || '').toLowerCase();
        const keys = Object.keys(normalizedErrors || {});
        return keys.some((key) => key === '_form' || /^(buyer|client)/i.test(key))
            || text.includes('buyer')
            || text.includes('client');
    }

    function buildClientProfileWarning(normalizedErrors) {
        const detailKeys = ['buyerEmail', 'buyerFullName', 'buyerLocation', 'buyerNationalId', 'client', '_form'];
        const details = detailKeys.flatMap((key) => {
            const value = normalizedErrors?.[key];
            if (!value) return [];
            return Array.isArray(value) ? value : [String(value)];
        }).filter(Boolean);

        return {
            title: t('sellerDeviceDetail.clientProfileIncomplete', 'Client profile incomplete'),
            messages: [
                t('sellerDeviceDetail.clientProfileWarning', 'Please ensure the client profile is fully completed before creating the agreement.'),
                ...details
            ]
        };
    }

    function buildSelectedClientProfileWarning(missingFields) {
        return {
            title: t('sellerDeviceDetail.clientProfileIncomplete', 'Client profile incomplete'),
            messages: [
                t('sellerDeviceDetail.clientProfileMustBeComplete', 'Please ensure the client profile information is fully completed before creating the agreement.'),
                `Missing: ${missingFields.join(', ')}`
            ]
        };
    }

    function getMissingClientProfileFields(client) {
        if (!client) return [];

        const missing = [];
        if (!client.fullName) missing.push('full name');
        if (!client.email) missing.push('email address');
        if (!client.phone) missing.push('phone number');
        if (!client.nationalId) missing.push('national ID');
        if (!client.location) missing.push('location');
        if (!client.photoUrl) missing.push('profile image');
        return missing;
    }

    const selectedClientProfileIssues = getMissingClientProfileFields(selectedClient);

    function normalizeValidationErrors(errors) {
        if (!errors) return null;

        if (Array.isArray(errors)) {
            return { _form: errors };
        }

        if (typeof errors !== 'object') {
            return { _form: [String(errors)] };
        }

        if (errors.fieldErrors || errors.formErrors) {
            const normalized = { ...(errors.fieldErrors || {}) };
            if (errors.formErrors && errors.formErrors.length) {
                normalized._form = errors.formErrors;
            }
            return normalized;
        }

        return Object.entries(errors).reduce((acc, [key, value]) => {
            if (Array.isArray(value)) {
                acc[key] = value;
                return acc;
            }

            if (typeof value === 'string') {
                acc[key] = [value];
                return acc;
            }

            if (value && typeof value === 'object') {
                if (value.fieldErrors || value.formErrors) {
                    const nested = normalizeValidationErrors(value);
                    if (nested) Object.assign(acc, nested);
                    return acc;
                }
                acc[key] = [JSON.stringify(value)];
                return acc;
            }

            acc[key] = [String(value)];
            return acc;
        }, {});
    }

    const [isCanceling, setIsCanceling] = useState(false);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [deleteDeviceLoading, setDeleteDeviceLoading] = useState(false);
    const [editDeviceLoading, setEditDeviceLoading] = useState(false);
    const [editMode, setEditMode] = useState(false);
    const [editForm, setEditForm] = useState({ title: '', price: '', currency: 'RWF', status: '', fieldValues: {} });

    // Seller profile completeness
    const [sellerProfile, setSellerProfile] = useState(null);
    const isIndividual = type === 'INDIVIDUAL';
    const isShop = type === 'SHOP';
    const backPath = location.state?.from || (isIndividual ? '/individual/dashboard' : '/seller/devices');
    const currentExchangeAccess = device?.exchangeAccess?.grantedToSeller || null;
    const isGranted = Boolean(currentExchangeAccess);
    const selectedSharedExchangeEntry = sharedExchangeDevices.find((entry) => entry.device?.id === sharedExchangeDeviceId) || null;
    const selectedSharedExchangeDevice = selectedSharedExchangeEntry?.device || null;

    const pendingAgreement = device?.agreements?.find(a => a.status === 'PENDING');
    const acceptedAgreementId = device?.agreements?.find(a => a.status === 'ACCEPTED')?.id || null;
    const isBoughtDevice = device?.status !== 'SOLD' && Boolean(acceptedAgreementId);
    const isProfileIncomplete = isShop && (
        !sellerProfile?.businessName
        || !sellerProfile?.phone
        || !sellerProfile?.province
        || !sellerProfile?.district
        || !sellerProfile?.sector
        || !sellerProfile?.cell
        || !sellerProfile?.village
    );

    const grantedDeviceTypeOptions = sharedExchangeDevices.reduce((acc, entry) => {
        const typeOption = entry.device?.deviceType;
        if (!typeOption?.id) return acc;
        if (!acc.some((option) => option.id === typeOption.id)) acc.push(typeOption);
        return acc;
    }, []);

    const filteredGrantedExchangeDevices = selectedGrantedDeviceTypeId
        ? sharedExchangeDevices.filter((entry) => entry.device?.deviceType?.id === selectedGrantedDeviceTypeId)
        : sharedExchangeDevices;

    const conditionsPlaceholder = mode === 'EXCHANGE'
        ? t('sellerDeviceDetail.conditionsPlaceholderExchange', 'Example: Client trades in a device in good condition (list any issues). Specify who pays top-up, amount, and any accessories included.')
        : mode === 'BUY'
            ? t('sellerDeviceDetail.conditionsPlaceholderBuy', 'Example: Device must be fully functional. Mention inspection notes, what is included (charger/box), and any special requests or warranty requested.')
            : t('sellerDeviceDetail.conditionsPlaceholderSell', 'Example: Device condition, included accessories, payment terms, warranty provided (if any), and return/exchange policy.');

    const conditionsHelpText = mode === 'EXCHANGE'
        ? t('sellerDeviceDetail.conditionsHelpExchange', 'Write clear trade-in conditions: the client\'s device state, missing parts, and top-up agreement. Be as specific as possible to avoid disputes.')
        : mode === 'BUY'
            ? t('sellerDeviceDetail.conditionsHelpBuy', 'Write what you (the seller) expect when buying: inspection, defects allowed/not allowed, and warranty requested (if any).')
            : t('sellerDeviceDetail.conditionsHelpSell', 'Write what the client is buying: condition, what is included, any known issues, warranty coverage, and return policy.');

    const actionBanner = (() => {
        const clientName = selectedClient?.fullName || clientFullName || t('sellerDeviceDetail.selectedClient', 'the selected client');
        const deviceName = device?.title || device?.deviceType?.name || t('sellerDeviceDetail.device', 'device');

        switch (mode) {
            case 'BUY':
                return {
                    tone: 'blue',
                    title: t('sellerDeviceDetail.buyBannerTitle', { defaultValue: 'Buying flow selected' }),
                    message: t('sellerDeviceDetail.buyBannerMessage', {
                        defaultValue: 'You are going to buy {{deviceName}} from {{clientName}}.',
                        clientName,
                        deviceName
                    })
                };
            case 'EXCHANGE':
                return {
                    tone: 'purple',
                    title: t('sellerDeviceDetail.exchangeBannerTitle', { defaultValue: 'Exchange flow selected' }),
                    message: t('sellerDeviceDetail.exchangeBannerMessage', {
                        defaultValue: 'You are going to exchange {{deviceName}} with {{clientName}}\'s device.',
                        clientName,
                        deviceName
                    })
                };
            case 'SELL':
            default:
                return {
                    tone: 'emerald',
                    title: t('sellerDeviceDetail.sellBannerTitle', { defaultValue: 'Selling flow selected' }),
                    message: t('sellerDeviceDetail.sellBannerMessage', {
                        defaultValue: 'You are going to sell {{deviceName}} to {{clientName}}.',
                        clientName,
                        deviceName
                    })
                };
        }
    })();

    useEffect(() => {
        let cancelled = false;

        async function run() {
            setLoading(true);
            setError(null);
            try {
                const res = await deviceApi.getMyDevice(id);
                if (!cancelled) setDevice(res.data);
            } catch (err) {
                if (!cancelled) setError(formatApiError(err));
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        run();
        return () => {
            cancelled = true;
        };
    }, [id]);

    useEffect(() => {
        if (!isShop) {
            setSellerProfile({});
            return;
        }

        sellerApi.getProfile()
            .then(res => setSellerProfile(res.data))
            .catch(() => setSellerProfile(null));
    }, [isShop]);

    // initialize edit form when device loads
    useEffect(() => {
        if (!device) return;
        const fvMap = {};
        (device.fieldValues || []).forEach((fv) => {
            fvMap[fv.deviceField?.key || fv.id] = fv.value ?? '';
        });
        setEditForm({
            title: device.title || '',
            price: device.price || '',
            currency: device.currency || 'RWF',
            status: device.status || '',
            fieldValues: fvMap
        });
    }, [device]);

    function handleStartEdit() {
        setEditMode(true);
    }

    function handleCancelEdit() {
        // reset form to device state
        if (device) {
            const fvMap = {};
            (device.fieldValues || []).forEach((fv) => {
                fvMap[fv.deviceField?.key || fv.id] = fv.value ?? '';
            });
            setEditForm({
                title: device.title || '',
                price: device.price || '',
                currency: device.currency || 'RWF',
                status: device.status || '',
                fieldValues: fvMap
            });
        }
        setEditMode(false);
        setError(null);
    }

    function setFieldValue(key, value) {
        setEditForm((prev) => ({ ...prev, fieldValues: { ...prev.fieldValues, [key]: value } }));
    }

    async function handleSaveEdit() {
        if (!device) return;
        setEditDeviceLoading(true);
        setError(null);
        try {
            const payload = {
                title: editForm.title,
                price: editForm.price,
                currency: editForm.currency,
                status: editForm.status,
                fieldValues: Object.entries(editForm.fieldValues).map(([key, value]) => ({ key, value }))
            };

            const res = await deviceApi.updateDevice(device.id, payload);
            setDevice(res.data);
            setEditMode(false);
        } catch (err) {
            setError(err.message || t('sellerDevices.updateError', 'Failed to update device'));
        } finally {
            setEditDeviceLoading(false);
        }
    }

    

    async function handleDeleteDeviceDetail() {
        if (!device) return;
        const confirmed = window.confirm(
            t('sellerDevices.deleteConfirm', 'Delete this device? This action cannot be undone.')
        );
        if (!confirmed) return;

        try {
            setDeleteDeviceLoading(true);
            await deviceApi.deleteDevice(device.id);
            // navigate back to devices list after successful deletion
            navigate('/seller/devices');
        } catch (err) {
            setError(err.message || t('sellerDevices.deleteError', 'Failed to delete device'));
        } finally {
            setDeleteDeviceLoading(false);
        }
    }

    useEffect(() => {
        // Require seller to complete their profile before creating agreements.
        if (!isShop) return;
        if (!sellerProfile) return;
        if (device?.status === 'SOLD') return;
        if (pendingAgreement) return;
        if (!isProfileIncomplete) return;

        navigate('/profile', {
            replace: true,
            state: { requiredProfileCompletion: true, from: location.pathname }
        });
    }, [isShop, sellerProfile, device?.status, pendingAgreement, isProfileIncomplete, navigate, location.pathname]);

    useEffect(() => {
        if (!clientSearchQuery || clientSearchQuery.trim().length === 0) {
            setClientSearchResults([]);
            return;
        }

        const delayDebounceFn = setTimeout(async () => {
            setIsSearchingClients(true);
            try {
                const res = await sellerApi.searchClients(clientSearchQuery);
                setClientSearchResults(res.data || []);
            } catch (err) {
                console.error("Failed to search clients", err);
                setClientSearchResults([]);
            } finally {
                setIsSearchingClients(false);
            }
        }, 500);

        return () => clearTimeout(delayDebounceFn);
    }, [clientSearchQuery]);

    useEffect(() => {
        if (!isIndividual || !shopSearchQuery || shopSearchQuery.trim().length === 0) {
            setShopSearchResults([]);
            return;
        }

        const delayDebounceFn = setTimeout(async () => {
            setIsSearchingShops(true);
            try {
                const res = await sellerApi.searchShops(shopSearchQuery);
                setShopSearchResults(res.data || []);
            } catch (err) {
                console.error('Failed to search shops', err);
                setShopSearchResults([]);
            } finally {
                setIsSearchingShops(false);
            }
        }, 500);

        return () => clearTimeout(delayDebounceFn);
    }, [isIndividual, shopSearchQuery]);

    useEffect(() => {
        if (!isShop) return;

        let cancelled = false;

        async function loadSharedDevices() {
            setSharedExchangeLoading(true);
            try {
                const res = await deviceApi.listSharedExchangeDevices();
                if (!cancelled) setSharedExchangeDevices(res.data || []);
            } catch (err) {
                if (!cancelled) {
                    console.error('Failed to load shared exchange devices', err);
                    setSharedExchangeDevices([]);
                }
            } finally {
                if (!cancelled) setSharedExchangeLoading(false);
            }
        }

        loadSharedDevices();
        return () => {
            cancelled = true;
        };
    }, [isShop]);

    useEffect(() => {
        if (!selectedSharedExchangeDevice) return;

        const owner = selectedSharedExchangeDevice.owner || {};
        const ownerLocation = owner.location || formatLocationParts(owner.user) || '';
        setSelectedClient({
            id: owner.user?.id || selectedSharedExchangeDevice.id,
            fullName: owner.user?.fullName || '',
            nationalId: owner.user?.nationalId || '',
            email: owner.user?.email || '',
            location: ownerLocation,
            phone: owner.user?.phone || owner.phone || '',
            photoUrl: owner.user?.photoUrl || owner.photoUrl || null
        });
        setClientFullName(owner.user?.fullName || '');
        setClientNationalId(owner.user?.nationalId || '');
        setClientEmail(owner.user?.email || '');
        setClientLocation(ownerLocation);
        setClientPhoneFields(mapDeviceFieldsToValues(selectedSharedExchangeDevice.fieldValues));
        setClientImages([]);
        setClientImagePreviews([]);
        setClientPhoto([]);
        setClientPhotoPreviews([]);
    }, [selectedSharedExchangeDevice]);

    useEffect(() => {
        setSharedExchangeDeviceId(routeSharedExchangeDeviceId);
    }, [routeSharedExchangeDeviceId, id]);

    function selectClient(client) {
        setSelectedClient(client);
        setClientFullName(client.fullName || '');
        setClientNationalId(client.nationalId || '');
        setClientEmail(client.email || '');
        setClientLocation(client.location || '');
        setSubmitWarning(null);

        setClientPhoto([]);
        setClientPhotoPreviews([]);

        setClientSearchQuery('');
        setClientSearchResults([]);
    }

    async function handleGrantExchangeAccess(shopSellerId) {
        setGrantAccessLoading(true);
        setGrantAccessSuccess(null);
        setError(null);

        try {
            const res = await deviceApi.grantExchangeAccess(id, shopSellerId);
            setDevice((prev) => prev ? { ...prev, exchangeAccess: res.data } : prev);
            setGrantAccessSuccess('Exchange access granted to the selected shop.');
            setShopSearchQuery('');
            setShopSearchResults([]);
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setGrantAccessLoading(false);
        }
    }

    async function handleRevokeExchangeAccess() {
        if (!window.confirm(t('sellerDeviceDetail.confirmCancelGrant', 'Cancel exchange access grant for this device?'))) return;

        setRevokeAccessLoading(true);
        setGrantAccessSuccess(null);
        setError(null);

        try {
            await deviceApi.revokeExchangeAccess(id);
            setDevice((prev) => prev ? { ...prev, exchangeAccess: null } : prev);
            setGrantAccessSuccess(t('sellerDeviceDetail.grantCanceled', 'Exchange access grant cancelled.'));
            setShopSearchQuery('');
            setShopSearchResults([]);
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setRevokeAccessLoading(false);
        }
    }

    function resetForm() {
        setConditions('');
        setPrice('');
        setWarrantyMonths('');
        setWarrantyDetails('');
        setTopUpPlan('');
        setClientPhoneFields({});
        setExtraAmount('');
        setPaidBy('CLIENT');
        setClientImages([]);
        setClientImagePreviews([]);

        setClientPhoto([]);
        setClientPhotoPreviews([]);
        setSelectedClient(null);
        setClientSearchQuery('');
        setClientSearchResults([]);
        setSendAgreementEmail(false);
        setSharedExchangeDeviceId('');
        setFieldErrors(null);
    }

    async function onSubmit(e) {
        e.preventDefault();
        setError(null);
        setSubmitSuccess(null);
        setSubmitWarning(null);
        setFieldErrors(null);

        if (!mode) {
            setError(t('sellerDeviceDetail.modeRequired', 'Please choose Sell (Kugurisha), Buy (Kuguara), or Exchange (Topup)'));
            return;
        }

        if (!selectedClient) {
            setError(t('sellerDeviceDetail.selectClientFirst', 'Search and select a client first.'));
            return;
        }

        if (selectedClientProfileIssues.length > 0) {
            setSubmitWarning(buildSelectedClientProfileWarning(selectedClientProfileIssues));
            setError(null);
            return;
        }

        if (mode === 'BUY' && !topUpPlan.trim()) {
            setError(t('sellerDeviceDetail.topUpPlanRequired', 'Top-up plan is required for Buy (Kuguara)'));
            return;
        }

        if (mode === 'EXCHANGE') {
            if (isShop && !selectedSharedExchangeDevice) {
                setError(t('sellerDeviceDetail.selectSharedExchangeDevice', 'Select the granted customer device to continue with the exchange.'));
                return;
            }

            const deviceFields = device?.fieldValues || [];
            for (const fv of deviceFields) {
                const key = fv.deviceField?.key;
                if (!clientPhoneFields[key] && clientPhoneFields[key] !== 0) {
                    setError(t('sellerDeviceDetail.fillDeviceField', {
                        type: device?.deviceType?.name || t('sellerDeviceDetail.device', 'device'),
                        field: fv.deviceField?.label || key
                    }));
                    return;
                }
            }
            if (paidBy !== 'NONE' && (!extraAmount || isNaN(parseFloat(extraAmount)))) {
                setError(t('sellerDeviceDetail.enterExtraAmount', "Please enter the extra amount to pay"));
                return;
            }
        }

        setSubmitLoading(true);

        try {
            // Build exchange block
            let exchangeBlock = null;
            if (mode === 'EXCHANGE') {
                const diffAmount = paidBy === 'CLIENT' ? parseFloat(extraAmount) || 0 : paidBy === 'SELLER' ? -(parseFloat(extraAmount) || 0) : 0;
                exchangeBlock = {
                    clientPhone: {
                        fields: clientPhoneFields,     // mirrors device field structure
                        ...(selectedSharedExchangeDevice ? {
                            sourceDeviceId: selectedSharedExchangeDevice.id,
                            sourceDeviceTitle: selectedSharedExchangeDevice.title || null,
                            sourceOwnerSellerId: selectedSharedExchangeDevice.owner?.sellerId || null,
                            sourceOwnerName: selectedSharedExchangeDevice.owner?.user?.fullName || null,
                            images: selectedSharedExchangeDevice.images || []
                        } : {}),
                        estimatedValue: 0
                    },
                    sellerPhonePrice: 0,
                    difference: diffAmount,
                    direction: paidBy === 'CLIENT' ? 'UPGRADE' : paidBy === 'SELLER' ? 'DOWNGRADE' : 'EVEN',
                    payer: paidBy,
                    topUpAmount: paidBy === 'NONE' ? 0 : parseFloat(extraAmount) || 0
                };
            }

            const termsObject = {
                transactionType: mode,
                client: {
                    fullName: clientFullName,
                    nationalId: clientNationalId,
                    location: clientLocation,
                    email: clientEmail
                },
                price: {
                    amount: mode === 'EXCHANGE' ? (paidBy === 'NONE' ? 0 : extraAmount) : price,
                    currency
                },
                warranty: {
                    months: warrantyMonths ? Number(warrantyMonths) : null,
                    details: warrantyDetails || null,
                    context: mode === 'BUY' ? 'REQUESTED' : 'PROVIDED'
                },
                conditions,
                topUpPlan: mode === 'BUY' ? topUpPlan : null,
                exchange: exchangeBlock
            };

            const terms = JSON.stringify(termsObject, null, 2);

            const submitPrice = mode === 'EXCHANGE' ? (paidBy === 'NONE' ? 0 : extraAmount) : price;

            if (!clientPhoto[0]) {
                setError(t('sellerDeviceDetail.clientImageRequired', 'Upload the current client image to create the agreement.'));
                return;
            }

            const payload = new FormData();
            payload.append('deviceId', id);
            if (selectedSharedExchangeDevice) payload.append('sharedExchangeDeviceId', selectedSharedExchangeDevice.id);
            payload.append('buyerEmail', clientEmail);
            if (clientNationalId) payload.append('buyerNationalId', clientNationalId);
            payload.append('buyerFullName', clientFullName);
            payload.append('buyerLocation', clientLocation);
            payload.append('price', submitPrice);
            payload.append('currency', currency);
            payload.append('terms', terms);
            payload.append('sendEmail', clientEmail && sendAgreementEmail ? 'true' : 'false');

            if (mode === 'EXCHANGE') {
                clientImages.forEach(file => {
                    payload.append('images', file);
                });
            }

            payload.append('buyerImage', clientPhoto[0]);

            const res = await agreementApi.createAgreement(payload);
            const agreementId = res?.data?.id;
            const emailMsg = clientEmail && sendAgreementEmail ? ` ${t('sellerDeviceDetail.emailSentMsg', { email: clientEmail })}` : '';
            setSubmitSuccess(t('sellerDeviceDetail.successMsg', { id: agreementId, emailMsg }));
            resetForm();
        } catch (err) {
            // Show both a friendly error message and any field-level validation errors
            try {
                if (err && err.errors) {
                    const normalizedErrors = normalizeValidationErrors(err.errors);
                    setFieldErrors(normalizedErrors);

                    if (isClientProfileValidationError(normalizedErrors, err.message)) {
                        setSubmitWarning(buildClientProfileWarning(normalizedErrors));
                        setError(null);
                        return;
                    }
                }
            } catch {
                // ignore
            }
            setError(formatApiError(err));
        } finally {
            setSubmitLoading(false);
        }
    }

    async function handleCancelAgreement() {
        if (!pendingAgreement) return;
        setDeleteLoading(true);
        setError(null);
        try {
            await agreementApi.deleteAgreement(pendingAgreement.id);
            // Refresh device data
            const res = await deviceApi.getMyDevice(id);
            setDevice(res.data);
            setIsCanceling(false);
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setDeleteLoading(false);
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <LoadingLogo fullScreen />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="mb-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-4">
                            <Link
                                to={backPath}
                                className="inline-flex items-center text-gray-600 hover:text-gray-900"
                            >
                                <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                                </svg>
                                {t('sellerDeviceDetail.back', 'Back')}
                            </Link>

                            <h1 className="text-2xl font-bold text-gray-900">
                                {device?.title || device?.deviceType?.name || t('sellerDeviceDetail.deviceDetails', 'Device Details')}
                            </h1>
                        </div>

                        <div className="sm:ml-4">
                            <div className="bg-white rounded-lg border border-gray-200 p-2 flex items-center gap-2">
                                {editMode ? (
                                    <>
                                        <button
                                            type="button"
                                            onClick={handleSaveEdit}
                                            disabled={editDeviceLoading}
                                            className="px-3 py-1.5 rounded-md text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700"
                                        >
                                            {editDeviceLoading ? t('common.loading', 'Saving...') : t('common.save', 'Save')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleCancelEdit}
                                            disabled={editDeviceLoading}
                                            className="px-3 py-1.5 rounded-md text-sm font-medium bg-gray-100 text-gray-700 border border-gray-200 hover:bg-gray-200"
                                        >
                                            {t('common.cancel', 'Cancel')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleDeleteDeviceDetail}
                                            disabled={deleteDeviceLoading}
                                            className="px-3 py-1.5 rounded-md text-sm font-medium bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                                        >
                                            {deleteDeviceLoading ? t('common.loading', 'Loading...') : t('common.delete', 'Delete')}
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button
                                            type="button"
                                            onClick={handleStartEdit}
                                            className="px-3 py-1.5 rounded-md text-sm font-medium bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                                        >
                                            {t('common.edit', 'Edit')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleDeleteDeviceDetail}
                                            disabled={deleteDeviceLoading}
                                            className="px-3 py-1.5 rounded-md text-sm font-medium bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                                        >
                                            {deleteDeviceLoading ? t('common.loading', 'Loading...') : t('common.delete', 'Delete')}
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {error && !device && (
                    <ErrorAlert message={error} />
                )}

                {device && (
                    <>
                        {/* Sold Status Banner */}
                        {device?.status === 'SOLD' && acceptedAgreementId && (
                            <div className="mb-6 bg-blue-50 border-l-4 border-blue-400 p-4 rounded-md">
                                <div className="flex items-center justify-between flex-wrap gap-4">
                                    <div className="flex items-center">
                                        <svg className="h-5 w-5 text-blue-400 mr-2" fill="currentColor" viewBox="0 0 20 20">
                                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                        </svg>
                                        <div>
                                            <p className="text-sm font-medium text-blue-800">{t('sellerDeviceDetail.thisDeviceIsSold', 'This device is SOLD')}</p>
                                            <p className="text-xs text-blue-600">{t('sellerDeviceDetail.viewAcceptedAgreement', 'View the accepted agreement document below.')}</p>
                                        </div>
                                    </div>
                                    <Link
                                        to={`/agreements/${acceptedAgreementId}/pdf`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors"
                                    >
                                        {t('sellerDeviceDetail.viewAgreement', 'View Agreement')}
                                        <svg className="ml-1 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                        </svg>
                                    </Link>
                                </div>
                            </div>
                        )}

                        {/* Pending Agreement Banner */}
                        {pendingAgreement && (
                            <div className="mb-6 bg-orange-50 border-l-4 border-orange-400 p-4 rounded-md">
                                <div className="flex items-center justify-between flex-wrap gap-4">
                                    <div className="flex items-center">
                                        <svg className="h-6 w-6 text-orange-400 mr-3 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                        <div>
                                            <p className="text-sm font-bold text-orange-800 uppercase tracking-tight">{t('sellerDeviceDetail.approvalPending', 'Agreement Approval Pending')}</p>
                                            <p className="text-xs text-orange-700">
                                                {t('sellerDeviceDetail.waitingFor', 'Waiting for')} <span className="font-semibold">{pendingAgreement.buyer?.user?.fullName || t('sellerDeviceDetail.client', 'the client')}</span> {t('sellerDeviceDetail.toApprove', 'to approve this transaction.')}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <Link
                                            to={`/agreements/${pendingAgreement.id}/pdf`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center px-3 py-1.5 bg-white border border-orange-200 text-orange-700 text-sm rounded-md hover:bg-orange-100 transition-colors shadow-sm"
                                        >
                                            {t('sellerDeviceDetail.viewDetails', 'View Details')}
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() => setIsCanceling(true)}
                                            className="inline-flex items-center px-3 py-1.5 bg-orange-600 text-white text-sm rounded-md hover:bg-orange-700 transition-colors shadow-sm font-medium"
                                        >
                                            {t('sellerDeviceDetail.cancelAgreement', 'Cancel Agreement')}
                                        </button>
                                    </div>
                                </div>

                                {/* Deletion Confirmation Card */}
                                {isCanceling && (
                                    <div className="mt-4 p-4 bg-white rounded-lg border border-orange-200 shadow-lg">
                                        <div className="flex gap-4">
                                            <div className="bg-red-100 p-2 rounded-full hidden sm:block">
                                                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                </svg>
                                            </div>
                                            <div className="flex-1">
                                                <h4 className="text-sm font-bold text-gray-900 mb-1">{t('sellerDeviceDetail.warningDeletion', 'Warning: Permanent Deletion')}</h4>
                                                <p className="text-xs text-gray-600 leading-relaxed mb-4">
                                                    {t('sellerDeviceDetail.deletionDesc', 'By canceling this agreement, all associated records, photos, and pending status will be deleted permanently. This will unlock the device for new transactions. This action cannot be undone.')}
                                                </p>
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setIsCanceling(false)}
                                                        className="px-3 py-1.5 text-xs text-gray-600 hover:text-gray-900 font-medium"
                                                        disabled={deleteLoading}
                                                    >
                                                        {t('sellerDeviceDetail.keepAgreement', 'Keep Agreement')}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={handleCancelAgreement}
                                                        className="px-4 py-1.5 bg-red-600 text-white text-xs rounded-md hover:bg-red-700 font-bold shadow-sm flex items-center gap-1"
                                                        disabled={deleteLoading}
                                                    >
                                                        {deleteLoading ? (
                                                            <>
                                                                <svg className="animate-spin h-3 w-3 text-white" fill="none" viewBox="0 0 24 24">
                                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                                </svg>
                                                                {t('sellerDeviceDetail.canceling', 'Canceling...')}
                                                            </>
                                                        ) : t('sellerDeviceDetail.yesDelete', 'Yes, Delete Agreement')}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Device Details Card */}
                        <div className="bg-white rounded-lg border border-gray-200 shadow-sm mb-6 overflow-hidden">
                            <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                                <h2 className="text-lg font-semibold text-gray-900">{t('sellerDeviceDetail.deviceInfo', 'Device Information')}</h2>
                            </div>
                            <div className="p-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500 mb-1">{t('sellerDeviceDetail.type', 'Type')}</label>
                                        <p className="text-gray-900">{device.deviceType?.name || '-'}</p>
                                    </div>

                                    {editMode ? (
                                        <>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-500 mb-1">{t('sellerDeviceDetail.title', 'Title')}</label>
                                                <input
                                                    type="text"
                                                    value={editForm.title}
                                                    onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-500 mb-1">{t('sellerDeviceDetail.price', 'Price')}</label>
                                                <input
                                                    type="number"
                                                    value={editForm.price}
                                                    onChange={(e) => setEditForm(prev => ({ ...prev, price: e.target.value }))}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-500 mb-1">{t('sellerDeviceDetail.currency', 'Currency')}</label>
                                                <select
                                                    value={editForm.currency}
                                                    onChange={(e) => setEditForm(prev => ({ ...prev, currency: e.target.value }))}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                                >
                                                    <option value="RWF">RWF</option>
                                                    <option value="USD">USD</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-500 mb-1">{t('sellerDeviceDetail.status', 'Status')}</label>
                                                <select
                                                    value={editForm.status}
                                                    onChange={(e) => setEditForm(prev => ({ ...prev, status: e.target.value }))}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                                >
                                                    <option value="DRAFT">DRAFT</option>
                                                    <option value="ACTIVE">ACTIVE</option>
                                                    <option value="SOLD">SOLD</option>
                                                </select>
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-500 mb-1">{t('sellerDeviceDetail.title', 'Title')}</label>
                                                <p className="text-gray-900">{device.title || '-'}</p>
                                            </div>
                                            {device.createdAt && (
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-500 mb-1">{t('sellerDeviceDetail.createdDate', 'Created Date')}</label>
                                                    <p className="text-gray-900">{formatDate(device.createdAt, i18n.language)}</p>
                                                </div>
                                            )}
                                            {device.status && (
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-500 mb-1">{t('sellerDeviceDetail.status', 'Status')}</label>
                                                    <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${device.status === 'ACTIVE' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                                                        }`}>
                                                        {device.status}
                                                    </span>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>

                                {/* Device Specifications */}
                                <div className="mt-6 pt-6 border-t border-gray-200">
                                    <h3 className="text-md font-semibold text-gray-900 mb-4">{t('sellerDeviceDetail.deviceSpecs', 'Device Specifications')}</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {(device.fieldValues || []).map((fv) => (
                                            <div key={fv.id} className="border-b border-gray-100 pb-2">
                                                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">
                                                    {fv.deviceField?.label || fv.deviceField?.key}
                                                </label>
                                                {editMode ? (
                                                    <input
                                                        type="text"
                                                        value={editForm.fieldValues[fv.deviceField?.key || fv.id] ?? ''}
                                                        onChange={(e) => setFieldValue(fv.deviceField?.key || fv.id, e.target.value)}
                                                        className="w-full px-2 py-1 border border-gray-300 rounded-md"
                                                    />
                                                ) : (
                                                    <p className="text-gray-900">{formatFieldValue(fv.value)}</p>
                                                )}
                                            </div>
                                        ))}
                                        {(device.fieldValues || []).length === 0 && (
                                            <p className="text-gray-500 text-sm">{t('sellerDeviceDetail.noSpecs', 'No specifications available')}</p>
                                        )}
                                    </div>
                                </div>

                                {/* ── Image Gallery ── */}
                                <DeviceImageGallery images={device.images} t={t} />
                            </div>
                        </div>

                        {/* Create Agreement — incomplete profile warning */}
                        {device?.status !== 'SOLD' && !pendingAgreement && isProfileIncomplete && (
                            <div className="bg-amber-50 border border-amber-300 rounded-lg p-6 shadow-sm">
                                <div className="flex items-start gap-4">
                                    <div className="shrink-0 bg-amber-100 rounded-full p-2">
                                        <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                                        </svg>
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="text-base font-semibold text-amber-800 mb-1">{t('sellerDeviceDetail.completeProfile', 'Complete Your Profile First')}</h3>
                                        <p className="text-sm text-amber-700 mb-4">
                                            {t(
                                                'sellerDeviceDetail.completeProfileDesc',
                                                'You need to complete your seller profile before creating an agreement. Please provide your Business Name, Phone Number, and full Location (Province, District, Sector, Cell, Village).'
                                            )}
                                        </p>
                                        <div className="flex flex-wrap gap-2 mb-5">
                                            {!sellerProfile?.businessName && (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-300">
                                                    ✗ {t('sellerDeviceDetail.businessNameMissing', 'Business Name missing')}
                                                </span>
                                            )}
                                            {!sellerProfile?.phone && (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-300">
                                                    ✗ {t('sellerDeviceDetail.phoneNumberMissing', 'Phone Number missing')}
                                                </span>
                                            )}
                                            {!sellerProfile?.province && (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-300">
                                                    ✗ {t('sellerDeviceDetail.provinceMissing', 'Province missing')}
                                                </span>
                                            )}
                                            {!sellerProfile?.district && (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-300">
                                                    ✗ {t('sellerDeviceDetail.districtMissing', 'District missing')}
                                                </span>
                                            )}
                                            {!sellerProfile?.sector && (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-300">
                                                    ✗ {t('sellerDeviceDetail.sectorMissing', 'Sector missing')}
                                                </span>
                                            )}
                                            {!sellerProfile?.cell && (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-300">
                                                    ✗ {t('sellerDeviceDetail.cellMissing', 'Cell missing')}
                                                </span>
                                            )}
                                            {!sellerProfile?.village && (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-300">
                                                    ✗ {t('sellerDeviceDetail.villageMissing', 'Village missing')}
                                                </span>
                                            )}
                                        </div>
                                        <Link
                                            to="/profile"
                                            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white text-sm font-medium rounded-lg hover:bg-amber-700 transition-colors shadow-sm"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                            </svg>
                                            {t('sellerDeviceDetail.goToProfile', 'Go to Profile Settings')}
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        )}

                        {isIndividual && device?.status !== 'SOLD' && !pendingAgreement && (
                            <div className="mb-6 bg-emerald-50 border border-emerald-200 rounded-lg shadow-sm overflow-visible">
                                <div className="px-6 py-4 border-b border-emerald-200 bg-emerald-100/70">
                                    <h2 className="text-lg font-semibold text-emerald-900">
                                        {t('sellerDeviceDetail.exchangeProvideAccess', 'Exchange & Provide Access')}
                                    </h2>
                                    <p className="text-sm text-emerald-700 mt-1">
                                        {t('sellerDeviceDetail.exchangeProvideAccessDesc', 'Search for the shop you want to exchange with, then grant access so the shop can use this device in an exchange contract.')}
                                    </p>
                                </div>

                                <div className="p-6">
                                    {currentExchangeAccess && (
                                        <div className="mb-4 rounded-lg border border-emerald-200 bg-white p-4">
                                            <p className="text-sm font-medium text-gray-900">
                                                {t('sellerDeviceDetail.currentExchangeShop', 'Current shop with access')}
                                            </p>
                                            <p className="text-sm text-gray-700 mt-1">
                                                {currentExchangeAccess.businessName || currentExchangeAccess.user?.fullName || '-'}
                                            </p>
                                            <p className="text-xs text-gray-500 mt-1">
                                                {currentExchangeAccess.user?.email || currentExchangeAccess.phone || currentExchangeAccess.location || ''}
                                            </p>

                                            <div className="mt-3 flex items-center justify-between gap-3">
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 border border-emerald-200">
                                                    {t('sellerDeviceDetail.alreadyGranted', 'Granted')}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={handleRevokeExchangeAccess}
                                                    disabled={revokeAccessLoading}
                                                    className="px-3 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-60"
                                                >
                                                    {revokeAccessLoading ? t('common.loading', 'Loading...') : t('sellerDeviceDetail.cancelGrant', 'Cancel grant')}
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {grantAccessSuccess && (
                                        <div className="mb-4 bg-green-50 border-l-4 border-green-400 p-4 rounded-md">
                                            <p className="text-sm text-green-700">{grantAccessSuccess}</p>
                                        </div>
                                    )}

                                    {!isGranted ? (
                                        <div className="relative">
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                {t('sellerDeviceDetail.searchShop', 'Search Shop')}
                                            </label>
                                            <div className="relative">
                                                <input
                                                    type="text"
                                                    placeholder={t('sellerDeviceDetail.searchShopPlaceholder', 'Search by shop name, owner name, email, or phone...')}
                                                    value={shopSearchQuery}
                                                    onChange={(e) => setShopSearchQuery(e.target.value)}
                                                    className="w-full px-3 py-2 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent bg-white"
                                                />
                                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                    <svg className="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                                                        <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                                                    </svg>
                                                </div>
                                                {isSearchingShops && (
                                                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                                        <svg className="animate-spin h-5 w-5 text-emerald-500" viewBox="0 0 24 24" fill="none">
                                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                        </svg>
                                                    </div>
                                                )}
                                            </div>

                                            {shopSearchResults.length > 0 && (
                                                <div className="absolute z-50 mt-1 w-full bg-white shadow-lg max-h-72 rounded-md py-1 ring-1 ring-black ring-opacity-5 overflow-auto">
                                                    {shopSearchResults.map((shop) => (
                                                        <div
                                                            key={shop.id}
                                                            className="px-3 py-3 border-b border-gray-100 last:border-0 flex items-center justify-between gap-4"
                                                        >
                                                            <div>
                                                                <p className="text-sm font-medium text-gray-900">
                                                                    {shop.businessName || shop.user?.fullName}
                                                                </p>
                                                                <p className="text-xs text-gray-500 mt-1">
                                                                    {shop.user?.email || shop.phone || shop.location || ''}
                                                                </p>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleGrantExchangeAccess(shop.id)}
                                                                disabled={grantAccessLoading}
                                                                className="shrink-0 px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-60"
                                                            >
                                                                {grantAccessLoading ? t('common.loading', 'Loading...') : t('sellerDeviceDetail.grantAccess', 'Grant Access')}
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <p className="mt-2 text-xs text-emerald-800">
                                            {t('sellerDeviceDetail.grantLocked', 'This device is already granted. Cancel the grant to grant to another shop.')}
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Create Agreement Form */}
                        {device?.status !== 'SOLD' && !pendingAgreement && !isProfileIncomplete && !(isIndividual && isGranted) && (
                            <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                                    <h2 className="text-lg font-semibold text-gray-900">{t('sellerDeviceDetail.createAgreement', 'Create Agreement')}</h2>
                                    <p className="text-sm text-gray-500 mt-1">{t('sellerDeviceDetail.fillDetails', 'Fill in the details to create a new agreement')}</p>
                                </div>

                                <div className="p-6">
                                    <div className={`mb-6 rounded-lg border p-4 ${actionBanner.tone === 'purple'
                                        ? 'border-purple-200 bg-purple-50'
                                        : actionBanner.tone === 'blue'
                                            ? 'border-blue-200 bg-blue-50'
                                            : 'border-emerald-200 bg-emerald-50'
                                        }`}>
                                        <p className={`text-xs font-semibold uppercase tracking-wide mb-1 ${actionBanner.tone === 'purple'
                                            ? 'text-purple-700'
                                            : actionBanner.tone === 'blue'
                                                ? 'text-blue-700'
                                                : 'text-emerald-700'
                                            }`}>
                                            {actionBanner.title}
                                        </p>
                                        <p className="text-sm text-gray-800">
                                            {actionBanner.message}
                                        </p>
                                    </div>

                                    <form onSubmit={onSubmit} className="space-y-5">
                                        {(isShop && mode === 'EXCHANGE') || (isShop && mode === 'BUY' && selectedSharedExchangeDevice) ? (
                                            <div className="bg-purple-50 p-4 rounded-lg border border-purple-200 shadow-sm">
                                                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
                                                    <div>
                                                        <h3 className="text-md font-semibold text-purple-900">
                                                            {mode === 'EXCHANGE'
                                                                ? t('sellerDeviceDetail.selectGrantedDevice', 'Select Granted Customer Device')
                                                                : t('sellerDeviceDetail.selectedSharedDevice', 'Selected Shared Device')}
                                                        </h3>
                                                        <p className="text-xs text-purple-600 mt-1">
                                                            {mode === 'EXCHANGE'
                                                                ? t('sellerDeviceDetail.selectGrantedDeviceDesc', 'Choose the individual device that was shared with your shop for this exchange.')
                                                                : t('sellerDeviceDetail.selectedSharedDeviceDesc', 'The shared customer device will be used to prefill buyer information for this purchase.')}
                                                        </p>
                                                    </div>
                                                    {mode === 'EXCHANGE' && sharedExchangeLoading && (
                                                        <span className="text-xs text-purple-700">
                                                            {t('sellerDeviceDetail.loadingGrantedDevices', 'Loading granted devices...')}
                                                        </span>
                                                    )}
                                                </div>

                                                {mode === 'EXCHANGE' && (
                                                    <>
                                                        {grantedDeviceTypeOptions.length > 0 && (
                                                            <div className="mb-4">
                                                                <label className="block text-sm font-medium text-purple-900 mb-2">
                                                                    {t('sellerDeviceDetail.filterByDeviceType', 'Filter by device type')}
                                                                </label>
                                                                <select
                                                                    value={selectedGrantedDeviceTypeId}
                                                                    onChange={(e) => setSelectedGrantedDeviceTypeId(e.target.value)}
                                                                    className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white"
                                                                >
                                                                    <option value="">{t('sellerDeviceDetail.allDeviceTypes', 'All device types')}</option>
                                                                    {grantedDeviceTypeOptions.map((typeOption) => (
                                                                        <option key={typeOption.id} value={typeOption.id}>
                                                                            {typeOption.name}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                            </div>
                                                        )}

                                                        <select
                                                            value={sharedExchangeDeviceId}
                                                            onChange={(e) => setSharedExchangeDeviceId(e.target.value)}
                                                            className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white"
                                                        >
                                                            <option value="">{t('sellerDeviceDetail.selectGrantedDeviceOption', 'Select a granted device')}</option>
                                                            {filteredGrantedExchangeDevices.map((entry) => (
                                                                <option key={entry.device?.id} value={entry.device?.id}>
                                                                    {(entry.device?.title || entry.device?.deviceType?.name || 'Device')} - {entry.device?.owner?.user?.fullName || entry.device?.owner?.businessName || 'Owner'}
                                                                </option>
                                                            ))}
                                                        </select>

                                                        {!sharedExchangeLoading && sharedExchangeDevices.length === 0 && (
                                                            <p className="text-sm text-purple-700 mt-3">
                                                                {t('sellerDeviceDetail.noGrantedDevices', 'No individual devices have been granted to your shop for exchange yet.')}
                                                            </p>
                                                        )}

                                                        {!sharedExchangeLoading &&
                                                            sharedExchangeDevices.length > 0 &&
                                                            selectedGrantedDeviceTypeId &&
                                                            filteredGrantedExchangeDevices.length === 0 && (
                                                                <p className="text-sm text-purple-700 mt-3">
                                                                    {t('sellerDeviceDetail.noGrantedDevicesForType', 'No granted devices found for the selected type.')}
                                                                </p>
                                                            )}
                                                    </>
                                                )}

                                                {selectedSharedExchangeDevice && (
                                                    <div className="mt-4 rounded-lg bg-white border border-purple-200 p-4">
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                                            <div>
                                                                <p className="font-medium text-gray-900">{t('sellerDeviceDetail.customerOwner', 'Customer')}</p>
                                                                <p className="text-gray-700 mt-1">{selectedSharedExchangeDevice.owner?.user?.fullName || '-'}</p>
                                                                <p className="text-gray-500">{selectedSharedExchangeDevice.owner?.user?.email || '-'}</p>
                                                            </div>
                                                            <div>
                                                                <p className="font-medium text-gray-900">{t('sellerDeviceDetail.customerDevice', 'Granted Device')}</p>
                                                                <p className="text-gray-700 mt-1">{selectedSharedExchangeDevice.title || selectedSharedExchangeDevice.deviceType?.name || '-'}</p>
                                                                <p className="text-gray-500">{selectedSharedExchangeDevice.deviceType?.name || '-'}</p>
                                                            </div>
                                                        </div>

                                                        {(selectedSharedExchangeDevice.fieldValues || []).length > 0 && (
                                                            <div className="mt-4">
                                                                <p className="font-medium text-gray-900 mb-2">{t('sellerDeviceDetail.grantedDeviceSpecs', 'Granted Device Details')}</p>
                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                                    {selectedSharedExchangeDevice.fieldValues.map((entry) => (
                                                                        <div key={entry.id} className="rounded border border-gray-200 p-3 bg-gray-50">
                                                                            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                                                                                {entry.deviceField?.label || entry.deviceField?.key}
                                                                            </p>
                                                                            <p className="text-sm text-gray-900 mt-1">{formatFieldValue(entry.value)}</p>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}

                                                        <DeviceImageGallery images={selectedSharedExchangeDevice.images} />
                                                    </div>
                                                )}

                                            </div>
                                        ) : null}

                                        {/* Client Information */}
                                        <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                                            <div className="flex justify-between items-center mb-4">
                                                <h3 className="text-md font-semibold text-gray-900">{t('sellerDeviceDetail.clientInfo', 'Client Information')}</h3>
                                            </div>

                                        <div className="mb-6 relative">
                                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                                    {t('sellerDeviceDetail.searchClient', 'Search Existing Client')}
                                                </label>
                                                <div className="relative">
                                                    <input
                                                        type="text"
                                                        placeholder="Search by name, ID, or phone..."
                                                        value={clientSearchQuery}
                                                        onChange={(e) => setClientSearchQuery(e.target.value)}
                                                        className="w-full px-3 py-2 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                                                    />
                                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                        <svg className="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                                                            <path fillRule="evenodd" d="M8 4a4 4 0 100 8a4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                                                        </svg>
                                                    </div>
                                                    {isSearchingClients && (
                                                        <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                                            <svg className="animate-spin h-5 w-5 text-blue-500" viewBox="0 0 24 24" fill="none">
                                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                            </svg>
                                                        </div>
                                                    )}
                                                </div>

                                                {clientSearchResults.length > 0 && (
                                                    <div className="absolute z-50 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm">
                                                        {clientSearchResults.map((client) => (
                                                            <div
                                                                key={client.id}
                                                                onClick={() => selectClient(client)}
                                                                className="cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-blue-50 transition-colors border-b border-gray-100 last:border-0"
                                                            >
                                                                <div className="flex items-center">
                                                                    {client.photoUrl ? (
                                                                        <img src={client.photoUrl} alt="" className="h-10 w-10 rounded-full object-cover mr-3 bg-gray-100 border" />
                                                                    ) : (
                                                                        <div className="h-10 w-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold mr-3 border border-blue-200">
                                                                            {client.fullName.charAt(0).toUpperCase()}
                                                                        </div>
                                                                    )}
                                                                    <div className="flex flex-col">
                                                                        <span className="block font-medium text-gray-900">{client.fullName}</span>
                                                                        <span className="block text-xs text-gray-500">
                                                                            {client.nationalId ? `ID: ${client.nationalId}` : client.email}
                                                                        </span>
                                                                        <span className="block text-xs text-gray-500">
                                                                                {client.phone ? `Phone: ${client.phone}` : ''}
                                                                                {client.phone && client.location ? ' • ' : ''}
                                                                                {client.location ? `Location: ${client.location}` : ''}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>

                                            {selectedClient ? (
                                                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
                                                    <div className="flex items-start gap-4">
                                                        <div className="shrink-0">
                                                            {selectedClient.photoUrl ? (
                                                                <img src={selectedClient.photoUrl} alt="" className="h-14 w-14 rounded-full object-cover border border-blue-200 bg-white" />
                                                            ) : (
                                                                <div className="h-14 w-14 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold border border-blue-200">
                                                                    {selectedClient.fullName?.charAt(0)?.toUpperCase() || '?'}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="min-w-0 flex-1 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                                                            <div>
                                                                <p className="text-xs uppercase tracking-wide text-blue-700 font-semibold">{t('sellerDeviceDetail.fullName', 'Full Name')}</p>
                                                                <p className="text-gray-900 font-medium wrap-break-word">{clientFullName || '-'}</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-xs uppercase tracking-wide text-blue-700 font-semibold">{t('sellerDeviceDetail.nationalId', 'National ID')}</p>
                                                                <p className="text-gray-900 wrap-break-word">{clientNationalId || '-'}</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-xs uppercase tracking-wide text-blue-700 font-semibold">{t('sellerDeviceDetail.phoneNumber', 'Phone Number')}</p>
                                                                <p className="text-gray-900 wrap-break-word">{selectedClient.phone || '-'}</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-xs uppercase tracking-wide text-blue-700 font-semibold">{t('sellerDeviceDetail.location', 'Location')}</p>
                                                                <p className="text-gray-900 wrap-break-word">{clientLocation || '-'}</p>
                                                            </div>
                                                            {selectedClient?.phone && selectedClient?.location && (
                                                                <div className="md:col-span-2 rounded-md border border-blue-200 bg-white px-3 py-2 text-xs text-blue-800">
                                                                    {t('sellerDeviceDetail.clientHasFullDetails', 'Registered client phone and location are available for this agreement.')}
                                                                </div>
                                                            )}
                                                            <div>
                                                                <p className="text-xs uppercase tracking-wide text-blue-700 font-semibold">{t('login.emailLabel', 'Email address')}</p>
                                                                <p className="text-gray-900 wrap-break-word">{clientEmail || '-'}</p>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {selectedClientProfileIssues.length > 0 && (
                                                        <MessageAlert
                                                            variant="warning"
                                                            className="mt-4"
                                                            title={t('sellerDeviceDetail.clientProfileIncomplete', 'Client profile incomplete')}
                                                            messages={[
                                                                t('sellerDeviceDetail.clientProfileMustBeComplete', 'Please ensure the client profile information is fully completed before creating the agreement.'),
                                                                `Missing: ${selectedClientProfileIssues.join(', ')}`
                                                            ]}
                                                        />
                                                    )}

                                                    <div className="mt-3">
                                                        <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                                                            <input
                                                                type="checkbox"
                                                                checked={sendAgreementEmail}
                                                                onChange={(e) => setSendAgreementEmail(e.target.checked)}
                                                                disabled={!clientEmail}
                                                            />
                                                            Send approval link to client email (in addition to creating the agreement)
                                                        </label>
                                                        {!clientEmail && (
                                                            <p className="text-xs text-gray-500 mt-1">Add client email to enable sending.</p>
                                                        )}
                                                        {clientEmail && (
                                                            <p className="text-xs text-gray-500 mt-1">
                                                                {t('sellerDeviceDetail.clientEmailHelp', 'Sending email will include an approval link for the client.')}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className={`mt-4 p-2 rounded ${hasFieldError(['buyerImage','buyer_image','images','body']) ? 'border border-red-300 bg-red-50' : ''}`}>
                                                        <ImageUploader
                                                            images={clientPhoto}
                                                            setImages={setClientPhoto}
                                                            imagePreviews={clientPhotoPreviews}
                                                            setImagePreviews={setClientPhotoPreviews}
                                                            maxImages={1}
                                                            multiple={false}
                                                            allowCamera
                                                            capture="user"
                                                            label="Current Client Image"
                                                            uploadText="Upload current client image"
                                                            cameraText="Take photo"
                                                        />
                                                        <p className="text-xs text-gray-500 mt-2">Required. Upload one image of the current client for this agreement.</p>
                                                        {hasFieldError(['buyerImage','buyer_image','images','body']) && (
                                                            <p className="text-sm text-red-600 mt-2">{fieldErrorMsg(['buyerImage','buyer_image','images','body'])}</p>
                                                        )}
                                                    </div>
                                                </div>
                                            ) : (
                                                <p className="text-sm text-gray-500 rounded-lg border border-dashed border-gray-300 bg-white p-4">
                                                    {t('sellerDeviceDetail.searchAndSelectClient', 'Search for a client above. The client details will appear here after selection.')}
                                                </p>
                                            )}
                                        </div>

                                        {mode === 'EXCHANGE' && (
                                            <div className="bg-purple-50 p-4 rounded-lg border border-purple-200 shadow-sm mb-6">
                                                <h3 className="text-md font-semibold text-purple-900 mb-1">
                                                    {t('sellerDeviceDetail.tradeInTitle', { type: device?.deviceType?.name || t('sellerDeviceDetail.device', 'Device') })}
                                                </h3>
                                                <p className="text-xs text-purple-600 mb-3">
                                                    {t('sellerDeviceDetail.tradeInDesc', { type: device?.deviceType?.name || t('sellerDeviceDetail.device', 'device') })}
                                                </p>

                                                {/* Dynamic fields mirroring the device's own fieldValues */}
                                                {!isShop && <>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                                        {(device?.fieldValues || []).map((fv) => {
                                                            const key = fv.deviceField?.key;
                                                            const label = fv.deviceField?.label || key;
                                                            const dataType = fv.deviceField?.dataType;
                                                            const currentVal = clientPhoneFields[key] ?? '';

                                                            const inputClass = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent';

                                                            return (
                                                                <div key={key}>
                                                                    <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">
                                                                        {label} <span className="text-red-500">*</span>
                                                                    </label>
                                                                    {dataType === 'NUMBER' ? (
                                                                        <input
                                                                            type="number"
                                                                            value={currentVal}
                                                                            onChange={(e) => setClientPhoneFields(prev => ({ ...prev, [key]: e.target.value }))}
                                                                            placeholder={`${t('common.enter', 'Enter')} ${label.toLowerCase()}`}
                                                                            className={inputClass}
                                                                        />
                                                                    ) : dataType === 'BOOLEAN' ? (
                                                                        <select
                                                                            value={currentVal}
                                                                            onChange={(e) => setClientPhoneFields(prev => ({ ...prev, [key]: e.target.value }))}
                                                                            className={inputClass}
                                                                        >
                                                                            <option value="">{t('sellerDeviceDetail.select', 'Select…')}</option>
                                                                            <option value="true">{t('sellerDeviceDetail.yes', 'Yes')}</option>
                                                                            <option value="false">{t('sellerDeviceDetail.no', 'No')}</option>
                                                                        </select>
                                                                    ) : dataType === 'ENUM' ? (
                                                                        <select
                                                                            value={currentVal}
                                                                            onChange={(e) => setClientPhoneFields(prev => ({ ...prev, [key]: e.target.value }))}
                                                                            className={inputClass}
                                                                        >
                                                                            <option value="">{t('sellerDeviceDetail.select', 'Select…')}</option>
                                                                            {(fv.deviceField?.options || []).map((opt) => (
                                                                                <option key={opt} value={opt}>{opt}</option>
                                                                            ))}
                                                                        </select>
                                                                    ) : (
                                                                        <input
                                                                            type={dataType === 'DATE' ? 'date' : 'text'}
                                                                            value={currentVal}
                                                                            onChange={(e) => setClientPhoneFields(prev => ({ ...prev, [key]: e.target.value }))}
                                                                            placeholder={`${t('common.enter', 'Enter')} ${label.toLowerCase()}`}
                                                                            className={inputClass}
                                                                        />
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>

                                                    <div className="mb-4">
                                                        <ImageUploader
                                                            images={clientImages}
                                                            setImages={setClientImages}
                                                            imagePreviews={clientImagePreviews}
                                                            setImagePreviews={setClientImagePreviews}
                                                            maxImages={5}
                                                            label={t('sellerDeviceDetail.clientDeviceImages', { type: device?.deviceType?.name || t('sellerDeviceDetail.device', 'Device') })}
                                                        />
                                                    </div>
                                                </>}

                                                {/* Pricing row */}
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                                            {t('sellerDeviceDetail.paidBy', 'Paid By')} <span className="text-red-500">*</span>
                                                        </label>
                                                        <select
                                                            value={paidBy}
                                                            onChange={(e) => setPaidBy(e.target.value)}
                                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white shadow-sm"
                                                        >
                                                            <option value="CLIENT">{t('sellerDeviceDetail.clientPays', 'Client pays')}</option>
                                                            <option value="SELLER">{t('sellerDeviceDetail.sellerPays', 'Seller pays')}</option>
                                                            <option value="NONE">{t('sellerDeviceDetail.evenExchange', 'None (Even Exchange)')}</option>
                                                        </select>
                                                    </div>
                                                    {paidBy !== 'NONE' && (
                                                        <div>
                                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                                {t('sellerDeviceDetail.extraAmount', 'Extra Amount to Pay')} <span className="text-red-500">*</span>
                                                            </label>
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    value={extraAmount}
                                                                    onChange={(e) => setExtraAmount(e.target.value)}
                                                                    placeholder={t('sellerDeviceDetail.extraAmountPlaceholder', 'e.g. 50000')}
                                                                    className={`w-full px-3 py-2 rounded-lg shadow-sm ${hasFieldError(['extraAmount','difference','price']) ? 'border-red-500 focus:ring-1 focus:ring-red-300' : 'border border-gray-300 focus:ring-2 focus:ring-purple-500 focus:border-transparent'}`}
                                                                />
                                                                {hasFieldError(['extraAmount','difference','price']) && (
                                                                    <p className="text-sm text-red-600 mt-2">{fieldErrorMsg(['extraAmount','difference','price'])}</p>
                                                                )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {/* Price and Warranty (non-exchange) */}
                                        {mode !== 'EXCHANGE' && (
                                            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 shadow-sm mb-6">
                                                <h3 className="text-md font-semibold text-gray-900 mb-3">{t('sellerDeviceDetail.pricingWarranty', 'Pricing & Warranty')}</h3>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                                            {mode === 'BUY' ? t('sellerDeviceDetail.buyingPrice', 'Buying Price') : t('sellerDeviceDetail.sellingPrice', 'Selling Price')} <span className="text-red-500">*</span>
                                                        </label>
                                                        <input
                                                            type="number"
                                                            value={price}
                                                            onChange={(e) => setPrice(e.target.value)}
                                                            className={`w-full px-3 py-2 rounded-lg shadow-sm ${hasFieldError(['price','amount']) ? 'border-red-500 focus:ring-1 focus:ring-red-300' : 'border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent'}`}
                                                            required
                                                        />
                                                        {hasFieldError(['price','amount']) && (
                                                            <p className="text-sm text-red-600 mt-2">{fieldErrorMsg(['price','amount'])}</p>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-1">{t('sellerDeviceDetail.currency', 'Currency')}</label>
                                                        <select
                                                            value={currency}
                                                            onChange={(e) => setCurrency(e.target.value)}
                                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm"
                                                        >
                                                            <option value="RWF">RWF</option>
                                                            <option value="USD">USD</option>
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                                            {mode === 'BUY' ? t('sellerDeviceDetail.warrantyRequestedMonths', 'Warranty Requested (months)') : t('sellerDeviceDetail.warrantyProvidedMonths', 'Warranty Provided (months)')}
                                                        </label>
                                                        <input
                                                            type="number"
                                                            value={warrantyMonths}
                                                            onChange={(e) => setWarrantyMonths(e.target.value)}
                                                            placeholder="e.g., 3"
                                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
                                                        />
                                                    </div>
                               
                                                </div>
                                                                     <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                                            {mode === 'BUY' ? t('sellerDeviceDetail.warrantyRequestedDetails', 'Warranty Requested Details') : t('sellerDeviceDetail.warrantyDetails', 'Warranty Details')}
                                                        </label>
                                                        <textarea
                                                            value={warrantyDetails}
                                                            onChange={(e) => setWarrantyDetails(e.target.value)}
                                                            placeholder={t('common.required', 'Required')}
                                                            rows={4}
                                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm resize-y"
                                                            required
                                                        />
                                                    </div>
                                            </div>
                                        )}

                                        {/* Currency selector for Exchange mode */}
                                        {mode === 'EXCHANGE' && (
                                            <div className="flex items-center gap-4 mb-6">
                                                <label className="text-sm font-medium text-gray-700">{t('sellerDeviceDetail.currency', 'Currency')}:</label>
                                                <select
                                                    value={currency}
                                                    onChange={(e) => setCurrency(e.target.value)}
                                                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white shadow-sm"
                                                >
                                                    <option value="RWF">RWF</option>
                                                    <option value="USD">USD</option>
                                                </select>
                                            </div>
                                        )}

                                        {mode === 'EXCHANGE' && (
                                            <div className="bg-purple-50 p-4 rounded-lg border border-purple-200 shadow-sm mb-6">
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-sm font-medium text-purple-900 mb-1">
                                                            {t('sellerDeviceDetail.warrantyProvidedMonths', 'Warranty Provided (months)')}
                                                        </label>
                                                        <input
                                                            type="number"
                                                            value={warrantyMonths}
                                                            onChange={(e) => setWarrantyMonths(e.target.value)}
                                                            placeholder="e.g., 3"
                                                            className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white shadow-sm"
                                                        />
                                                    </div>
                                   
                                                </div>
                                                                 <div>
                                                        <label className="block text-sm font-medium text-purple-900 mb-1">
                                                            {t('sellerDeviceDetail.warrantyDetails', 'Warranty Details')}
                                                        </label>
                                                        <textarea
                                                            value={warrantyDetails}
                                                            onChange={(e) => setWarrantyDetails(e.target.value)}
                                                            placeholder={t('sellerDeviceDetail.warrantyDetailsPlaceholder', 'Add the warranty coverage, conditions, and any exclusions')}
                                                            rows={4}
                                                            className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white shadow-sm resize-y"
                                                        />
                                                    </div>
                                            </div>
                                        )}

                                        {/* Conditions */}
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                {t('sellerDeviceDetail.conditions', 'Conditions')} <span className="text-red-500">*</span>
                                            </label>
                                            <textarea
                                                value={conditions}
                                                onChange={(e) => setConditions(e.target.value)}
                                                rows={4}
                                                placeholder={conditionsPlaceholder}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
                                                required
                                            />
                                            <p className="text-xs text-gray-500 mt-1">{conditionsHelpText}</p>
                                            { (fieldErrors?.conditions || fieldErrors?.terms || fieldErrors?.body) && (
                                                <p className="text-sm text-red-600 mt-2">{Array.isArray(fieldErrors?.conditions) ? fieldErrors.conditions.join('; ') : (fieldErrors?.conditions || fieldErrors?.terms || (Array.isArray(fieldErrors?.body) ? fieldErrors.body.join('; ') : fieldErrors?.body))}</p>
                                            )}
                                        </div>

                                        {/* Top-up Plan (for Buy mode) */}
                                        {mode === 'BUY' && (
                                            <div className="mb-6">
                                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                                    {t('sellerDeviceDetail.topUpPlan', 'Top-up Plan')} <span className="text-red-500">*</span>
                                                </label>
                                                <textarea
                                                    value={topUpPlan}
                                                    onChange={(e) => setTopUpPlan(e.target.value)}
                                                    rows={4}
                                                    placeholder={t('sellerDeviceDetail.topUpPlanPlaceholder', 'Describe installments / top-ups')}
                                                    className={`w-full px-3 py-2 rounded-lg shadow-sm ${hasFieldError(['topUpPlan','topUp']) ? 'border-red-500 focus:ring-1 focus:ring-red-300' : 'border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent'}`}
                                                    required
                                                />
                                                {hasFieldError(['topUpPlan','topUp']) && (
                                                    <p className="text-sm text-red-600 mt-2">{fieldErrorMsg(['topUpPlan','topUp'])}</p>
                                                )}
                                            </div>
                                        )}

                                        {/* Error and Success Messages */}
                                        {error && (
                                            <ErrorAlert message={error} />
                                        )}

                                        {submitWarning && (
                                            <MessageAlert
                                                variant="warning"
                                                className="mb-4"
                                                title={submitWarning.title}
                                                messages={submitWarning.messages}
                                            />
                                        )}

                                        {fieldErrors && (
                                            <MessageAlert
                                                variant="error"
                                                className="mb-4"
                                                title={t('sellerDeviceDetail.fixErrors', 'Please fix the following:')}
                                                messages={fieldErrors}
                                            />
                                        )}

                                        {submitSuccess && (
                                            <MessageAlert
                                                variant="success"
                                                className="mb-4"
                                                message={submitSuccess}
                                            />
                                        )}

                                        

                                        {/* Submit Button */}
                                        <div className="pt-2">
                                            <button
                                                type="submit"
                                                disabled={submitLoading || !mode}
                                                className={`w-full md:w-auto px-8 py-3 rounded-xl font-bold text-white transition-all transform active:scale-95 shadow-md ${submitLoading || !mode
                                                    ? 'bg-gray-400 cursor-not-allowed'
                                                    : mode === 'EXCHANGE'
                                                        ? 'bg-purple-600 hover:bg-purple-700 shadow-purple-200'
                                                        : 'bg-blue-600 hover:bg-blue-700 shadow-blue-200'
                                                    }`}
                                            >
                                                {submitLoading ? (
                                                    <span className="flex items-center justify-center">
                                                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                        </svg>
                                                        {t('sellerDeviceDetail.creating', 'Creating...')}
                                                    </span>
                                                ) : (
                                                    t('sellerDeviceDetail.createAgreement', 'Create Agreement')
                                                )}
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
