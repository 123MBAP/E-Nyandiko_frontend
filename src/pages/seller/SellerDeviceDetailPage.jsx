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

function mapDeviceFieldsToValues(fieldValues = []) {
    return fieldValues.reduce((acc, entry) => {
        const key = entry.deviceField?.key;
        if (!key) return acc;
        acc[key] = entry.value ?? '';
        return acc;
    }, {});
}

function normalizeSearchPartyResult(result, searchTarget) {
    if (searchTarget === 'SHOP') {
        const businessName = result.businessName || result.user?.fullName || '';
        return {
            ...result,
            fullName: businessName,
            businessName,
            email: result.user?.email || result.email || '',
            phone: result.phone || result.user?.phone || '',
            nationalId: result.user?.nationalId || '',
            location: result.location || result.user?.location || '',
            photoUrl: result.photoUrl || result.user?.photoUrl || null,
            searchType: 'SHOP'
        };
    }

    return {
        ...result,
        fullName: result.fullName || result.user?.fullName || '',
        email: result.email || result.user?.email || '',
        phone: result.phone || result.user?.phone || '',
        nationalId: result.nationalId || result.user?.nationalId || '',
        location: result.location || result.user?.location || '',
        photoUrl: result.photoUrl || result.user?.photoUrl || null,
        searchType: 'INDIVIDUAL'
    };
}

function DeviceImageGallery({ images }) {
    const { t } = useTranslation();
    const [lightbox, setLightbox] = useState(null);

    if (!images || images.length === 0) return null;

    return (
        <div className="mt-5 pt-5 border-t border-gray-200">
            <h3 className="text-sm font-semibold text-gray-900 mb-2">{t('sellerDeviceDetail.photos', 'Photos')}</h3>
            <div className="flex gap-2 flex-wrap">
                {images.map((img) => (
                    <button
                        key={img.id}
                        type="button"
                        onClick={() => setLightbox(img.url)}
                        className="w-20 h-20 border border-gray-200 hover:border-gray-400 transition-colors focus:outline-none focus:border-gray-500 overflow-hidden"
                    >
                        <img src={img.url} alt="Device" className="w-full h-full object-cover" />
                    </button>
                ))}
            </div>
            {lightbox && (
                <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
                    <div className="relative max-w-3xl w-full" onClick={(e) => e.stopPropagation()}>
                        <button type="button" onClick={() => setLightbox(null)} className="absolute -top-8 right-0 text-white text-xs hover:underline">
                            ✕ {t('common.close', 'Close')}
                        </button>
                        <img src={lightbox} alt="Device enlarged" className="w-full max-h-[80vh] object-contain" />
                    </div>
                </div>
            )}
        </div>
    );
}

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
    const [mode, _setMode] = useState(() => location.state?.initialMode || (location.state?.selectedSharedExchangeDeviceId ? 'EXCHANGE' : 'SELL'));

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
    const [clientSearchTarget, setClientSearchTarget] = useState('');
    const [selectedClientType, setSelectedClientType] = useState('');
    const [selectedClient, setSelectedClient] = useState(null);
    const [shopSearchQuery, setShopSearchQuery] = useState('');
    const [shopSearchResults, setShopSearchResults] = useState([]);
    const [_isSearchingShops, _setIsSearchingShops] = useState(false);
    const [grantAccessLoading, setGrantAccessLoading] = useState(false);
    const [grantAccessSuccess, setGrantAccessSuccess] = useState(null);
    const [revokeAccessLoading, setRevokeAccessLoading] = useState(false);
    const [sharedExchangeDevices, setSharedExchangeDevices] = useState([]);
    const [sharedExchangeDeviceId, setSharedExchangeDeviceId] = useState('');
    const [selectedGrantedDeviceTypeId, setSelectedGrantedDeviceTypeId] = useState('');
    const [sharedExchangeLoading, setSharedExchangeLoading] = useState(false);

    // Grant access for individuals target type/search states
    const [grantSearchType, setGrantSearchType] = useState('SHOP'); // 'SHOP' | 'INDIVIDUAL'
    const [grantSearchQuery, setGrantSearchQuery] = useState('');
    const [grantSearchResults, setGrantSearchResults] = useState([]);
    const [isSearchingGrant, setIsSearchingGrant] = useState(false);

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

    function _hasFieldError(keys) {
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

    function getMissingClientProfileFields(client, clientType = 'INDIVIDUAL') {
        if (!client) return [];

        const missing = [];
        if (!client.fullName && !client.businessName) missing.push(clientType === 'SHOP' ? 'business name' : 'full name');
        if (!client.email) missing.push('email address');
        if (!client.phone) missing.push('phone number');
        if (!client.location) missing.push('location');
        if (clientType !== 'SHOP' && !client.nationalId) missing.push('national ID');
        if (clientType !== 'SHOP' && !client.photoUrl) missing.push('profile image');
        return missing;
    }

    const selectedClientProfileIssues = getMissingClientProfileFields(selectedClient, selectedClientType);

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
    const _isBoughtDevice = device?.status !== 'SOLD' && Boolean(acceptedAgreementId);
    const ownsDevice = !sellerProfile || (device?.sellerId === sellerProfile.id);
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

    async function handleClientSearch() {
        if (!clientSearchTarget) return;

        const query = clientSearchQuery.trim();
        if (!query) {
            setClientSearchResults([]);
            return;
        }

        setIsSearchingClients(true);
        try {
            const res = clientSearchTarget === 'SHOP'
                ? await sellerApi.searchShops(query)
                : await sellerApi.searchClients(query);
            setClientSearchResults((res.data || []).map((entry) => normalizeSearchPartyResult(entry, clientSearchTarget)));
        } catch (err) {
            console.error('Failed to search clients', err);
            setClientSearchResults([]);
        } finally {
            setIsSearchingClients(false);
        }
    }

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
        if (!isIndividual || !grantSearchQuery || grantSearchQuery.trim().length === 0) {
            setGrantSearchResults([]);
            return;
        }

        const delayDebounceFn = setTimeout(async () => {
            setIsSearchingGrant(true);
            try {
                if (grantSearchType === 'SHOP') {
                    const res = await sellerApi.searchShops(grantSearchQuery);
                    setGrantSearchResults(res.data || []);
                } else {
                    const res = await sellerApi.searchClients(grantSearchQuery);
                    setGrantSearchResults(res.data || []);
                }
            } catch (err) {
                console.error('Failed to search grant targets', err);
                setGrantSearchResults([]);
            } finally {
                setIsSearchingGrant(false);
            }
        }, 500);

        return () => clearTimeout(delayDebounceFn);
    }, [isIndividual, grantSearchQuery, grantSearchType]);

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
        setSelectedClientType('INDIVIDUAL');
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

    function selectClient(client, clientType = client.searchType || 'INDIVIDUAL') {
        setSelectedClient(client);
        setSelectedClientType(clientType);
        setClientFullName(client.fullName || client.businessName || '');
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
            setGrantAccessSuccess('Exchange access granted successfully.');
            setShopSearchQuery('');
            setShopSearchResults([]);
            setGrantSearchQuery('');
            setGrantSearchResults([]);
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
        setSelectedClientType('');
        setClientSearchTarget('');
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
            setError(t('sellerDeviceDetail.topUpPlanRequired', 'Payment methods and other extra information is required for Buy (Kuguara)'));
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


     const inputClass = "w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500";
    const selectClass = "w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 bg-white";

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <LoadingLogo/>
            </div>
        );
    }


    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                {/* Header - Compact */}
                <div className="mb-5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <Link to={backPath} className="inline-flex items-center text-gray-500 hover:text-gray-700 text-xs">
                                <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                                </svg>
                                {t('sellerDeviceDetail.back', 'Back')}
                            </Link>
                            <h1 className="text-xl font-semibold text-gray-900">
                                {device?.title || device?.deviceType?.name || t('sellerDeviceDetail.deviceDetails', 'Device Details')}
                            </h1>
                        </div>

                        {!isIndividual && ownsDevice && (
                            <div className="sm:ml-4">
                                <div className="inline-flex border border-gray-200 bg-white">
                                    {editMode ? (
                                        <>
                                            <button type="button" onClick={handleSaveEdit} disabled={editDeviceLoading} className="px-3 py-1.5 text-xs font-medium bg-gray-900 text-white hover:bg-gray-800">
                                                {editDeviceLoading ? 'Saving...' : t('common.save', 'Save')}
                                            </button>
                                            <button type="button" onClick={handleCancelEdit} disabled={editDeviceLoading} className="px-3 py-1.5 text-xs font-medium border-l border-gray-200 text-gray-700 hover:bg-gray-50">
                                                {t('common.cancel', 'Cancel')}
                                            </button>
                                            <button type="button" onClick={handleDeleteDeviceDetail} disabled={deleteDeviceLoading} className="px-3 py-1.5 text-xs font-medium border-l border-gray-200 text-red-600 hover:bg-red-50">
                                                {deleteDeviceLoading ? 'Loading...' : t('common.delete', 'Delete')}
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <button type="button" onClick={handleStartEdit} className="px-3 py-1.5 text-xs font-medium border-r border-gray-200 text-gray-700 hover:bg-gray-50">
                                                {t('common.edit', 'Edit')}
                                            </button>
                                            <button type="button" onClick={handleDeleteDeviceDetail} disabled={deleteDeviceLoading} className="px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50">
                                                {deleteDeviceLoading ? 'Loading...' : t('common.delete', 'Delete')}
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {error && !device && <ErrorAlert message={error} />}

                {device && (
                    <>
                        {/* Sold Status Banner - Minimal */}
                        {device?.status === 'SOLD' && acceptedAgreementId && (
                            <div className="mb-5 border border-blue-200 bg-blue-50 p-3">
                                <div className="flex items-center justify-between flex-wrap gap-3">
                                    <div className="flex items-center gap-2">
                                        <svg className="h-4 w-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                        </svg>
                                        <div>
                                            <p className="text-xs font-semibold text-blue-800">{t('sellerDeviceDetail.thisDeviceIsSold', 'This device is SOLD')}</p>
                                            <p className="text-[10px] text-blue-600">{t('sellerDeviceDetail.viewAcceptedAgreement', 'View the accepted agreement document below.')}</p>
                                        </div>
                                    </div>
                                    <Link to={`/agreements/${acceptedAgreementId}/pdf`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center px-2.5 py-1 text-xs font-medium border border-blue-300 text-blue-700 bg-white hover:bg-blue-50">
                                        {t('sellerDeviceDetail.viewAgreement', 'View Agreement')}
                                        <svg className="ml-1 w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                        </svg>
                                    </Link>
                                </div>
                            </div>
                        )}

                        {/* Pending Agreement Banner - Minimal */}
                        {pendingAgreement && (
                            <div className="mb-5 border border-yellow-200 bg-yellow-50 p-3">
                                <div className="flex items-center justify-between flex-wrap gap-3">
                                    <div className="flex items-center gap-2">
                                        <svg className="h-4 w-4 text-yellow-600 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                        <div>
                                            <p className="text-xs font-semibold text-yellow-800">{t('sellerDeviceDetail.approvalPending', 'Agreement Approval Pending')}</p>
                                            <p className="text-[10px] text-yellow-700">
                                                {t('sellerDeviceDetail.waitingFor', 'Waiting for')} <span className="font-semibold">{pendingAgreement.buyer?.user?.fullName || 'the client'}</span> to approve.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Link to={`/agreements/${pendingAgreement.id}/pdf`} target="_blank" className="px-2.5 py-1 text-xs font-medium border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">
                                            {t('sellerDeviceDetail.viewDetails', 'View Details')}
                                        </Link>
                                        <button type="button" onClick={() => setIsCanceling(true)} className="px-2.5 py-1 text-xs font-medium bg-yellow-600 text-white hover:bg-yellow-700">
                                            {t('sellerDeviceDetail.cancelAgreement', 'Cancel')}
                                        </button>
                                    </div>
                                </div>

                                {isCanceling && (
                                    <div className="mt-3 pt-3 border-t border-yellow-200">
                                        <div className="flex gap-3">
                                            <div className="bg-red-100 p-1.5"><svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></div>
                                            <div className="flex-1">
                                                <h4 className="text-xs font-bold text-gray-900 mb-0.5">Warning: Permanent Deletion</h4>
                                                <p className="text-[10px] text-gray-600 leading-relaxed mb-3">This action cannot be undone.</p>
                                                <div className="flex justify-end gap-2">
                                                    <button type="button" onClick={() => setIsCanceling(false)} className="px-2 py-1 text-[10px] text-gray-600 hover:text-gray-900">Keep</button>
                                                    <button type="button" onClick={handleCancelAgreement} className="px-2 py-1 text-[10px] font-medium bg-red-600 text-white hover:bg-red-700">
                                                        {deleteLoading ? 'Canceling...' : 'Delete'}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Device Details Card - Compact */}
                        <div className="bg-white border border-gray-200 shadow-sm mb-5 overflow-hidden">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                                <h2 className="text-sm font-semibold text-gray-900">{t('sellerDeviceDetail.deviceInfo', 'Device Information')}</h2>
                            </div>
                            <div className="p-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">{t('sellerDeviceDetail.type', 'Type')}</label>
                                        <p className="text-sm text-gray-900">{device.deviceType?.name || '-'}</p>
                                    </div>
                                    {editMode ? (
                                        <>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 mb-0.5">{t('sellerDeviceDetail.title', 'Title')}</label>
                                                <input type="text" value={editForm.title} onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))} className={inputClass} />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 mb-0.5">{t('sellerDeviceDetail.price', 'Price')}</label>
                                                <input type="number" value={editForm.price} onChange={(e) => setEditForm(prev => ({ ...prev, price: e.target.value }))} className={inputClass} />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 mb-0.5">{t('sellerDeviceDetail.currency', 'Currency')}</label>
                                                <select value={editForm.currency} onChange={(e) => setEditForm(prev => ({ ...prev, currency: e.target.value }))} className={selectClass}>
                                                    <option value="RWF">RWF</option>
                                                    <option value="USD">USD</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 mb-0.5">{t('sellerDeviceDetail.status', 'Status')}</label>
                                                <select value={editForm.status} onChange={(e) => setEditForm(prev => ({ ...prev, status: e.target.value }))} className={selectClass}>
                                                    <option value="DRAFT">DRAFT</option>
                                                    <option value="ACTIVE">ACTIVE</option>
                                                    <option value="SOLD">SOLD</option>
                                                </select>
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">{t('sellerDeviceDetail.title', 'Title')}</label>
                                                <p className="text-sm text-gray-900">{device.title || '-'}</p>
                                            </div>
                                            {device.createdAt && (
                                                <div>
                                                    <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">{t('sellerDeviceDetail.createdDate', 'Created Date')}</label>
                                                    <p className="text-sm text-gray-900">{formatDate(device.createdAt, i18n.language)}</p>
                                                </div>
                                            )}
                                            {device.status && (
                                                <div>
                                                    <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">{t('sellerDeviceDetail.status', 'Status')}</label>
                                                    <span className={`inline-flex px-1.5 py-0.5 text-[10px] font-medium border ${device.status === 'ACTIVE' ? 'border-green-200 text-green-700 bg-green-50' : 'border-gray-200 text-gray-700 bg-gray-50'}`}>
                                                        {device.status}
                                                    </span>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>

                                {/* Device Specifications */}
                                <div className="mt-5 pt-5 border-t border-gray-200">
                                    <h3 className="text-sm font-semibold text-gray-900 mb-3">{t('sellerDeviceDetail.deviceSpecs', 'Device Specifications')}</h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {(device.fieldValues || []).map((fv) => (
                                            <div key={fv.id} className="border-b border-gray-100 pb-2">
                                                <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">
                                                    {fv.deviceField?.label || fv.deviceField?.key}
                                                </label>
                                                {editMode ? (
                                                    <input type="text" value={editForm.fieldValues[fv.deviceField?.key || fv.id] ?? ''} onChange={(e) => setFieldValue(fv.deviceField?.key || fv.id, e.target.value)} className={inputClass} />
                                                ) : (
                                                    <p className="text-sm text-gray-900">{formatFieldValue(fv.value)}</p>
                                                )}
                                            </div>
                                        ))}
                                        {(device.fieldValues || []).length === 0 && <p className="text-xs text-gray-500">{t('sellerDeviceDetail.noSpecs', 'No specifications available')}</p>}
                                    </div>
                                </div>

                                <DeviceImageGallery images={device.images} />
                            </div>
                        </div>

                        {/* Profile Incomplete Warning - Minimal */}
                        {!isIndividual && device?.status !== 'SOLD' && !pendingAgreement && isProfileIncomplete && (
                            <div className="mb-5 border border-yellow-200 bg-yellow-50 p-4">
                                <div className="flex items-start gap-3">
                                    <div className="bg-yellow-100 border border-yellow-200 p-1.5">
                                        <svg className="w-4 h-4 text-yellow-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                                        </svg>
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="text-sm font-semibold text-yellow-800 mb-0.5">{t('sellerDeviceDetail.completeProfile', 'Complete Your Profile First')}</h3>
                                        <p className="text-[10px] text-yellow-700 mb-3">Complete your seller profile before creating an agreement.</p>
                                        <div className="flex flex-wrap gap-1.5 mb-3">
                                            {!sellerProfile?.businessName && <span className="inline-flex px-1.5 py-0.5 text-[10px] font-medium border border-yellow-200 text-yellow-700 bg-yellow-100">Missing Business Name</span>}
                                            {!sellerProfile?.phone && <span className="inline-flex px-1.5 py-0.5 text-[10px] font-medium border border-yellow-200 text-yellow-700 bg-yellow-100">Missing Phone</span>}
                                            {!sellerProfile?.province && <span className="inline-flex px-1.5 py-0.5 text-[10px] font-medium border border-yellow-200 text-yellow-700 bg-yellow-100">Missing Location</span>}
                                        </div>
                                        <Link to="/profile" className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-yellow-700 text-white hover:bg-yellow-800">
                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                            </svg>
                                            {t('sellerDeviceDetail.goToProfile', 'Go to Profile')}
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Exchange Access Section for Individuals - Minimal */}
                        {isIndividual && device?.status !== 'SOLD' && !pendingAgreement && (
                            <div className="mb-5 border border-gray-200 bg-white shadow-sm overflow-hidden">
                                <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                                    <h2 className="text-sm font-semibold text-gray-900">{t('sellerDeviceDetail.exchangeProvideAccess', 'Exchange Access')}</h2>
                                    <p className="text-[10px] text-gray-500 mt-0.5">Grant a shop or individual access to use this device in an exchange.</p>
                                </div>
                                <div className="p-4">
                                    {error && <ErrorAlert message={error} />}
                                    {grantAccessSuccess && <div className="mb-3 p-2 bg-green-50 border border-green-200 text-green-700 text-xs">{grantAccessSuccess}</div>}
                                    
                                    {currentExchangeAccess ? (
                                        <div className="mb-3 border border-gray-200 bg-gray-50 p-3">
                                            <p className="text-xs font-medium text-gray-900">Current recipient with access</p>
                                            <p className="text-xs text-gray-700 mt-0.5">
                                                {currentExchangeAccess.businessName || currentExchangeAccess.user?.fullName || '-'}
                                                <span className="ml-2 text-[10px] text-gray-500">({currentExchangeAccess.user?.type || 'SHOP'})</span>
                                            </p>
                                            <div className="mt-2 flex items-center justify-between gap-2">
                                                <span className="inline-flex px-1.5 py-0.5 text-[10px] font-medium border border-gray-200 text-gray-700 bg-gray-100">Granted</span>
                                                <button type="button" onClick={handleRevokeExchangeAccess} disabled={revokeAccessLoading} className="px-2 py-1 text-[10px] font-medium bg-red-600 text-white hover:bg-red-700">
                                                    {revokeAccessLoading ? 'Revoking...' : 'Revoke Access'}
                                                </button>
                                            </div>
                                        </div>
                                    ) : device.limitStatus?.limitReached ? (
                                        <div className="border border-red-200 bg-red-50 p-4 text-center my-2">
                                            <svg className="h-6 w-6 text-red-600 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                                            </svg>
                                            <p className="text-xs font-semibold text-red-800">Exchange Offer Limit Reached</p>
                                            <p className="text-[10px] text-red-700 mt-1 max-w-md mx-auto leading-relaxed">
                                                You can only create those in that period for the current individual account. Please shift to use the SHOP account or wait the reset.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            {/* Choose Type (Shop or Individual) */}
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-1.5">Grant To Type</label>
                                                <div className="flex gap-4">
                                                    <label className="inline-flex items-center gap-1.5 text-xs text-gray-700 cursor-pointer">
                                                        <input 
                                                            type="radio" 
                                                            name="grantType" 
                                                            value="SHOP" 
                                                            checked={grantSearchType === 'SHOP'} 
                                                            onChange={() => {
                                                                setGrantSearchType('SHOP');
                                                                setGrantSearchQuery('');
                                                                setGrantSearchResults([]);
                                                                setError(null);
                                                                setGrantAccessSuccess(null);
                                                            }} 
                                                        />
                                                        Shop
                                                    </label>
                                                    <label className="inline-flex items-center gap-1.5 text-xs text-gray-700 cursor-pointer">
                                                        <input 
                                                            type="radio" 
                                                            name="grantType" 
                                                            value="INDIVIDUAL" 
                                                            checked={grantSearchType === 'INDIVIDUAL'} 
                                                            onChange={() => {
                                                                setGrantSearchType('INDIVIDUAL');
                                                                setGrantSearchQuery('');
                                                                setGrantSearchResults([]);
                                                                setError(null);
                                                                setGrantAccessSuccess(null);
                                                            }} 
                                                        />
                                                        Individual
                                                    </label>
                                                </div>
                                            </div>

                                            {/* Search input with button */}
                                            <div className="relative">
                                                <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-1">
                                                    {grantSearchType === 'SHOP' ? 'Search Shop' : 'Search Individual'}
                                                </label>
                                                <div className="relative flex gap-2">
                                                    <div className="relative flex-1">
                                                        <input 
                                                            type="text" 
                                                            placeholder={grantSearchType === 'SHOP' ? 'Search by shop name, email, or phone...' : 'Search by name, email, or phone...'} 
                                                            value={grantSearchQuery} 
                                                            onChange={(e) => setGrantSearchQuery(e.target.value)} 
                                                            className={`${inputClass} pl-7`} 
                                                        />
                                                        <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                                                            <svg className="h-3.5 w-3.5 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                                                                <path fillRule="evenodd" d="M8 4a4 4 0 100 8a4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                                                            </svg>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Search Results */}
                                            {isSearchingGrant && <p className="text-xs text-gray-500">Searching...</p>}
                                            {grantSearchResults.length > 0 && (
                                                <div className="border border-gray-200 bg-white max-h-60 overflow-auto divide-y divide-gray-100 shadow-sm">
                                                    {grantSearchResults.map((item) => {
                                                        const name = grantSearchType === 'SHOP' ? (item.businessName || item.user?.fullName) : item.fullName;
                                                        const subtitle = grantSearchType === 'SHOP' ? (item.user?.email || item.phone || '') : (item.email || item.phone || '');
                                                        return (
                                                            <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-gray-50">
                                                                <div>
                                                                    <p className="text-xs font-medium text-gray-900">{name}</p>
                                                                    <p className="text-[10px] text-gray-500">{subtitle}</p>
                                                                </div>
                                                                <button 
                                                                    type="button" 
                                                                    onClick={() => handleGrantExchangeAccess(item.id)} 
                                                                    disabled={grantAccessLoading} 
                                                                    className="px-2.5 py-1 text-[10px] font-medium bg-gray-900 text-white hover:bg-gray-800 disabled:bg-gray-400"
                                                                >
                                                                    {grantAccessLoading ? 'Loading...' : 'Grant Access'}
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                            {!isSearchingGrant && grantSearchQuery.trim() !== '' && grantSearchResults.length === 0 && (
                                                <p className="text-xs text-gray-500 italic">No results found.</p>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Create Agreement Form - Compact */}
                        {!isIndividual && device?.status !== 'SOLD' && !pendingAgreement && !isProfileIncomplete && (
                            <div className="bg-white border border-gray-200 shadow-sm overflow-hidden">
                                <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                                    <h2 className="text-sm font-semibold text-gray-900">{t('sellerDeviceDetail.createAgreement', 'Create Agreement')}</h2>
                                    <p className="text-[10px] text-gray-500 mt-0.5">Fill in the details to create a new agreement</p>
                                </div>

                                <div className="p-4">
                                    {/* Action Banner */}
                                    <div className={`mb-4 border p-3 ${actionBanner.tone === 'purple' ? 'border-purple-200 bg-purple-50' : actionBanner.tone === 'blue' ? 'border-blue-200 bg-blue-50' : 'border-gray-200 bg-gray-50'}`}>
                                        <p className={`text-[10px] font-semibold uppercase tracking-wide mb-0.5 ${actionBanner.tone === 'purple' ? 'text-purple-700' : actionBanner.tone === 'blue' ? 'text-blue-700' : 'text-gray-700'}`}>
                                            {actionBanner.title}
                                        </p>
                                        <p className="text-xs text-gray-800">{actionBanner.message}</p>
                                    </div>

                                    <form onSubmit={onSubmit} className="space-y-4">
                                        {/* Granted/Shared Device Section */}
                                        {(isShop && mode === 'EXCHANGE') || (isShop && mode === 'BUY' && selectedSharedExchangeDevice) ? (
                                            <div className="border border-gray-200 bg-gray-50 p-3">
                                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                                                    <div>
                                                        <h3 className="text-sm font-semibold text-gray-900">
                                                            {mode === 'EXCHANGE' ? 'Select Granted Customer Device' : 'Selected Shared Device'}
                                                        </h3>
                                                        <p className="text-[10px] text-gray-500 mt-0.5">
                                                            {mode === 'EXCHANGE' ? 'Choose the individual device shared with your shop.' : 'The shared device will prefill seller information.'}
                                                        </p>
                                                    </div>
                                                </div>

                                                {mode === 'EXCHANGE' && (
                                                    <>
                                                        {grantedDeviceTypeOptions.length > 0 && (
                                                            <div className="mb-3">
                                                                <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">Filter by type</label>
                                                                <select value={selectedGrantedDeviceTypeId} onChange={(e) => setSelectedGrantedDeviceTypeId(e.target.value)} className={selectClass}>
                                                                    <option value="">All types</option>
                                                                    {grantedDeviceTypeOptions.map((typeOption) => <option key={typeOption.id} value={typeOption.id}>{typeOption.name}</option>)}
                                                                </select>
                                                            </div>
                                                        )}
                                                        <select value={sharedExchangeDeviceId} onChange={(e) => setSharedExchangeDeviceId(e.target.value)} className={`${selectClass} mb-2`}>
                                                            <option value="">Select a granted device</option>
                                                            {filteredGrantedExchangeDevices.map((entry) => (
                                                                <option key={entry.device?.id} value={entry.device?.id}>
                                                                    {(entry.device?.title || entry.device?.deviceType?.name || 'Device')} - {entry.device?.owner?.user?.fullName || entry.device?.owner?.businessName || 'Owner'}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </>
                                                )}

                                                {selectedSharedExchangeDevice && (
                                                     <div className="mt-3 border border-gray-200 bg-white p-3">
                                                         <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-3">
                                                             <div>
                                                                 <p className="font-medium text-gray-900">{mode === 'BUY' ? 'Seller' : 'Customer'}</p>
                                                                 <p className="text-gray-700 mt-0.5">{selectedSharedExchangeDevice.owner?.user?.fullName || '-'}</p>
                                                             </div>
                                                             <div>
                                                                 <p className="font-medium text-gray-900">Granted Device</p>
                                                                 <p className="text-gray-700 mt-0.5">{selectedSharedExchangeDevice.title || selectedSharedExchangeDevice.deviceType?.name || '-'}</p>
                                                             </div>
                                                         </div>
                                                         
                                                         {/* Show Specifications of Selected Shared Device */}
                                                         {selectedSharedExchangeDevice.fieldValues && selectedSharedExchangeDevice.fieldValues.length > 0 && (
                                                             <div className="mt-3 pt-3 border-t border-gray-100">
                                                                 <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                                                                     {t('sellerDeviceDetail.deviceSpecs', 'Device Specifications')}
                                                                 </p>
                                                                 <div className="grid grid-cols-2 gap-2 text-xs">
                                                                     {selectedSharedExchangeDevice.fieldValues.map((fv) => (
                                                                         <div key={fv.id} className="border-b border-gray-50 pb-1">
                                                                             <span className="text-gray-400 block text-[10px]">{fv.deviceField?.label || fv.deviceField?.key}</span>
                                                                             <span className="text-gray-800 font-medium">{formatFieldValue(fv.value)}</span>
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

                                        {/* Client Information Section */}
                                        <div className="border border-gray-200 bg-gray-50 p-3">
                                            <h3 className="text-sm font-semibold text-gray-900 mb-2 font-mono">
                                                {mode === 'BUY' ? 'Seller Information' : mode === 'EXCHANGE' ? 'Customer Information' : 'Buyer Information'}
                                            </h3>
                                            {!selectedSharedExchangeDevice && (
                                                <div className="mb-3 relative">
                                                    <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">
                                                        {mode === 'BUY' ? 'Search Existing Seller' : 'Search Existing Client'}
                                                    </label>
                                                    <select value={clientSearchTarget} onChange={(e) => {
                                                        const nextTarget = e.target.value;
                                                        setClientSearchTarget(nextTarget);
                                                        setSelectedClient(null);
                                                        setSelectedClientType('');
                                                        setClientFullName('');
                                                        setClientNationalId('');
                                                        setClientEmail('');
                                                        setClientLocation('');
                                                        setClientSearchQuery('');
                                                        setClientSearchResults([]);
                                                        setSubmitWarning(null);
                                                        setSendAgreementEmail(false);
                                                        setClientPhoto([]);
                                                        setClientPhotoPreviews([]);
                                                    }} className={`${selectClass} mb-2`}>
                                                        <option value="">Select individual or shop</option>
                                                        <option value="INDIVIDUAL">Individual</option>
                                                        <option value="SHOP">Shop</option>
                                                    </select>
                                                    <div className="relative">
                                                        <input type="text" placeholder={clientSearchTarget ? (clientSearchTarget === 'SHOP' ? 'Search by shop name, email, or phone...' : 'Search by name, ID, or phone...') : 'Select a search type first'} value={clientSearchQuery} onChange={(e) => {
                                                            setClientSearchQuery(e.target.value);
                                                            setClientSearchResults([]);
                                                        }} onKeyDown={(e) => {
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault();
                                                                handleClientSearch();
                                                            }
                                                        }} disabled={!clientSearchTarget} className={`${inputClass} pl-7 pr-10 ${!clientSearchTarget ? 'bg-gray-100 cursor-not-allowed' : ''}`} />
                                                        <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                                                            <svg className="h-3.5 w-3.5 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                                                                <path fillRule="evenodd" d="M8 4a4 4 0 100 8a4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                                                            </svg>
                                                        </div>
                                                        <button type="button" onClick={handleClientSearch} disabled={!clientSearchTarget || !clientSearchQuery.trim() || isSearchingClients} className="absolute inset-y-0 right-0 px-2 flex items-center text-gray-500 hover:text-gray-900 disabled:text-gray-300">
                                                            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                                                <path d="M8.5 4a4.5 4.5 0 103.08 7.79l3.31 3.31a1 1 0 001.42-1.42l-3.31-3.31A4.5 4.5 0 008.5 4zm-2.5 4.5a2.5 2.5 0 115 0 2.5 2.5 0 01-5 0z" />
                                                            </svg>
                                                        </button>
                                                    </div>
                                                    {clientSearchResults.length > 0 && (
                                                        <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 max-h-60 overflow-auto">
                                                            {clientSearchResults.map((client) => (
                                                                <div key={client.id} onClick={() => selectClient(client, client.searchType)} className="cursor-pointer py-2 px-3 hover:bg-gray-50 border-b border-gray-100 last:border-0">
                                                                    <div className="flex items-center gap-2">
                                                                        {client.photoUrl ? <img src={client.photoUrl} alt="" className="h-8 w-8 object-cover border border-gray-200" /> : <div className="h-8 w-8 bg-gray-200 text-gray-700 flex items-center justify-center text-xs font-medium border border-gray-200">{client.fullName.charAt(0).toUpperCase()}</div>}
                                                                        <div>
                                                                            <p className="text-xs font-medium text-gray-900">{client.fullName}</p>
                                                                            <p className="text-[10px] text-gray-500">{client.email}</p>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {selectedClient ? (
                                                <div className="border border-gray-200 bg-white p-3">
                                                    <div className="flex items-start gap-3">
                                                        <div>
                                                            {selectedClient.photoUrl ? <img src={selectedClient.photoUrl} alt="" className="h-10 w-10 object-cover border border-gray-200" /> : <div className="h-10 w-10 bg-gray-200 text-gray-700 flex items-center justify-center text-sm font-medium border border-gray-200">{selectedClient.fullName?.charAt(0)?.toUpperCase() || '?'}</div>}
                                                        </div>
                                                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                                            <div><p className="text-[10px] text-gray-400 uppercase tracking-wider">Full Name</p><p className="text-gray-900 font-medium">{clientFullName || '-'}</p></div>
                                                            <div><p className="text-[10px] text-gray-400 uppercase tracking-wider">Email</p><p className="text-gray-900">{clientEmail || '-'}</p></div>
                                                            <div><p className="text-[10px] text-gray-400 uppercase tracking-wider">Phone</p><p className="text-gray-900">{selectedClient.phone || '-'}</p></div>
                                                            <div><p className="text-[10px] text-gray-400 uppercase tracking-wider">Location</p><p className="text-gray-900">{clientLocation || '-'}</p></div>
                                                        </div>
                                                    </div>

                                                    <div className="mt-3">
                                                        <label className="inline-flex items-center gap-1.5 text-xs text-gray-700">
                                                            <input type="checkbox" checked={sendAgreementEmail} onChange={(e) => setSendAgreementEmail(e.target.checked)} disabled={!clientEmail} className="rounded-none" />
                                                            Send approval link to client email
                                                        </label>
                                                    </div>

                                                    <div className="mt-3 p-2 border border-gray-200">
                                                        <ImageUploader images={clientPhoto} setImages={setClientPhoto} imagePreviews={clientPhotoPreviews} setImagePreviews={setClientPhotoPreviews} maxImages={1} multiple={false} allowCamera capture="user" label="Current Client Image" uploadText="Upload image" cameraText="Take photo" />
                                                        <p className="text-[10px] text-gray-400 mt-1">Required. Upload one image of the current client.</p>
                                                    </div>
                                                </div>
                                            ) : (
                                                <p className="text-xs text-gray-500 border border-dashed border-gray-300 bg-white p-3 text-center">Search for a client above.</p>
                                            )}
                                        </div>

                                        {/* Exchange Trade-In Fields */}
                                        {mode === 'EXCHANGE' && (
                                            <div className="border border-gray-200 bg-gray-50 p-3">
                                                <h3 className="text-sm font-semibold text-gray-900 mb-1">Trade-In Device Details</h3>
                                                <p className="text-[10px] text-gray-500 mb-3">Provide details about the device being traded in.</p>

                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                                                    {(device?.fieldValues || []).map((fv) => {
                                                        const key = fv.deviceField?.key;
                                                        const label = fv.deviceField?.label || key;
                                                        return (
                                                            <div key={key}>
                                                                <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">{label} *</label>
                                                                <input type="text" value={clientPhoneFields[key] ?? ''} onChange={(e) => setClientPhoneFields(prev => ({ ...prev, [key]: e.target.value }))} className={inputClass} />
                                                            </div>
                                                        );
                                                    })}
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div>
                                                        <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">Paid By *</label>
                                                        <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)} className={selectClass}>
                                                            <option value="CLIENT">Client pays</option>
                                                            <option value="SELLER">Seller pays</option>
                                                            <option value="NONE">None Pays</option>
                                                        </select>
                                                    </div>
                                                    {paidBy !== 'NONE' && (
                                                        <div>
                                                            <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">Extra Amount *</label>
                                                            <input type="number" min="0" value={extraAmount} onChange={(e) => setExtraAmount(e.target.value)} className={inputClass} />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {/* Pricing & Warranty (non-exchange) */}
                                        {mode !== 'EXCHANGE' && (
                                            <div className="border border-gray-200 bg-gray-50 p-3">
                                                <h3 className="text-sm font-semibold text-gray-900 mb-2">Pricing & Warranty</h3>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div>
                                                        <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">{mode === 'BUY' ? 'Buying Price' : 'Selling Price'} *</label>
                                                        <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className={inputClass} required />
                                                    </div>
                                                    <div>
                                                        <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">Currency</label>
                                                        <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={selectClass}>
                                                            <option value="RWF">RWF</option>
                                                            <option value="USD">USD</option>
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">{mode === 'BUY' ? 'Warranty Requested (months)' : 'Warranty Provided (months)'}</label>
                                                        <input type="number" value={warrantyMonths} onChange={(e) => setWarrantyMonths(e.target.value)} className={inputClass} />
                                                    </div>
                                                    <div className="sm:col-span-2">
                                                        <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">{mode === 'BUY' ? 'Warranty Requested Details' : 'Warranty Details'}</label>
                                                        <textarea value={warrantyDetails} onChange={(e) => setWarrantyDetails(e.target.value)} rows={3} className={inputClass} required />
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* Exchange Currency & Warranty */}
                                        {mode === 'EXCHANGE' && (
                                            <>
                                                <div className="flex items-center gap-3">
                                                    <label className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">Currency:</label>
                                                    <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={selectClass + " w-24"}>
                                                        <option value="RWF">RWF</option>
                                                        <option value="USD">USD</option>
                                                    </select>
                                                </div>
                                                <div className="border border-gray-200 bg-gray-50 p-3">
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                        <div>
                                                            <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">Warranty Provided (months)</label>
                                                            <input type="number" value={warrantyMonths} onChange={(e) => setWarrantyMonths(e.target.value)} className={inputClass} />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">Warranty Details</label>
                                                            <textarea value={warrantyDetails} onChange={(e) => setWarrantyDetails(e.target.value)} rows={3} className={inputClass} />
                                                        </div>
                                                    </div>
                                                </div>
                                            </>
                                        )}

                                        {/* Conditions */}
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">Conditions *</label>
                                            <textarea value={conditions} onChange={(e) => setConditions(e.target.value)} rows={4} placeholder={conditionsPlaceholder} className={inputClass} required />
                                            <p className="text-[10px] text-gray-400 mt-1">{conditionsHelpText}</p>
                                        </div>

                                        {/* Top-Up Plan */}
                                        {mode === 'BUY' && (
                                             <div>
                                                 <label className="block text-[10px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">Payment methods and other extra information : *</label>
                                                 <textarea value={topUpPlan} onChange={(e) => setTopUpPlan(e.target.value)} rows={4} placeholder="Provide the payment method (cash, momo or bank) or other additional information to provide" className={inputClass} required />
                                                 <p className="text-[10px] text-gray-400 mt-1">Provide the payment method (cash, momo or bank) or other additional information to provide</p>
                                             </div>
                                         )}

                                        {/* Messages */}
                                        {error && <ErrorAlert message={error} />}
                                        {submitWarning && <MessageAlert variant="warning" className="mb-3" title={submitWarning.title} messages={submitWarning.messages} />}
                                        {fieldErrors && <MessageAlert variant="error" className="mb-3" title="Please fix the following:" messages={fieldErrors} />}
                                        {submitSuccess && <MessageAlert variant="success" className="mb-3" message={submitSuccess} />}

                                        {/* Submit Button */}
                                        <div className="pt-2">
                                            <button type="submit" disabled={submitLoading || !mode} className={`px-5 py-2 text-xs font-medium text-white transition-colors ${submitLoading || !mode ? 'bg-gray-300 cursor-not-allowed' : 'bg-gray-900 hover:bg-gray-800'}`}>
                                                {submitLoading ? 'Creating...' : 'Create Agreement'}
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
