import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import * as subscriptionApi from '@/api/subscriptionApi';
import { formatApiError } from '@/utils/formatters';

export default function PlansPage() {
    const { t } = useTranslation();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [settings, setSettings] = useState(null);
    const [monthlyFee, setMonthlyFee] = useState('');
    const [registerDeviceFee, setRegisterDeviceFee] = useState('');
    const [stolenDeviceFee, setStolenDeviceFee] = useState('');
    const [extraDeviceFee, setExtraDeviceFee] = useState('');
    const [paymentNumber, setPaymentNumber] = useState('');
    const [whatsappNumber, setWhatsappNumber] = useState('');
    const [receiverNames, setReceiverNames] = useState('');
    const [currency, setCurrency] = useState('RWF');
    const [saving, setSaving] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    useEffect(() => {
        async function fetchSettings() {
            setLoading(true);
            setError(null);
            try {
                const res = await subscriptionApi.getSubscriptionSettings();
                const s = res?.data || {};
                setSettings(s);
                setMonthlyFee(String(s?.monthlyFee ?? ''));
                setRegisterDeviceFee(String(s?.registerDeviceFee ?? ''));
                setStolenDeviceFee(String(s?.stolenDeviceFee ?? ''));
                setExtraDeviceFee(String(s?.extraDeviceFee ?? ''));
                setPaymentNumber(String(s?.paymentNumber ?? ''));
                setWhatsappNumber(String(s?.whatsappNumber ?? ''));
                setReceiverNames(String(s?.receiverNames ?? ''));
                setCurrency(s?.currency || 'RWF');
                setIsEditing(false);
            } catch (err) {
                setError(formatApiError(err));
            } finally {
                setLoading(false);
            }
        }

        fetchSettings();
    }, []);

    const currencyLabel = useMemo(() => currency || 'RWF', [currency]);

    async function onSaveSettings(e) {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            const payload = {
                monthlyFee: Number(monthlyFee),
                registerDeviceFee: Number(registerDeviceFee),
                stolenDeviceFee: Number(stolenDeviceFee),
                extraDeviceFee: Number(extraDeviceFee),
                currency: currencyLabel,
                paymentNumber: paymentNumber.trim(),
                whatsappNumber: whatsappNumber.trim(),
                receiverNames: receiverNames.trim()
            };

            const res = await subscriptionApi.updateSubscriptionSettings(payload);
            setSettings(res?.data || null);
            setIsEditing(false);
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setSaving(false);
        }
    }

    if (loading) {
        return (
            <div className="flex justify-center py-12">
                <LoadingLogo />
            </div>
        );
    }

    return (
        <div className="p-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6">
                <div>
                    <h2 className="text-xl font-semibold text-gray-900">{t('admin.plans.title', 'Plans & Pricing')}</h2>
                    <p className="text-sm text-gray-500">{t('admin.plans.subtitle', 'Configure device registration, stolen reporting, extra device fees, and shop subscription pricing.')}</p>
                </div>
                <button
                    type="button"
                    onClick={() => setIsEditing((prev) => !prev)}
                    className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
                >
                    {isEditing ? t('admin.plans.cancelEdit', 'Cancel') : t('admin.plans.editSettings', 'Edit Settings')}
                </button>
            </div>

            {error && <ErrorAlert className="mb-6" message={error} />}

            <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                    <h3 className="text-lg font-semibold text-gray-900">{t('admin.plans.settingsTitle', 'Plan Settings')}</h3>
                </div>
                <div className="p-6">
                    <form className="grid grid-cols-1 gap-4 md:grid-cols-2" onSubmit={onSaveSettings}>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{t('admin.plans.shopMonthlyFee', 'Shop Monthly Subscription Fee')}</label>
                            <input
                                type="number"
                                min={0}
                                value={monthlyFee}
                                onChange={(e) => setMonthlyFee(e.target.value)}
                                disabled={!isEditing}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{t('admin.plans.registerDeviceFee', 'Individual Device Registration Fee')}</label>
                            <input
                                type="number"
                                min={0}
                                value={registerDeviceFee}
                                onChange={(e) => setRegisterDeviceFee(e.target.value)}
                                disabled={!isEditing}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{t('admin.plans.extraDeviceFee', 'Extra Device Fee for Individual')}</label>
                            <input
                                type="number"
                                min={0}
                                value={extraDeviceFee}
                                onChange={(e) => setExtraDeviceFee(e.target.value)}
                                disabled={!isEditing}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{t('admin.plans.stolenDeviceFee', 'Stolen Device Reporting Fee')}</label>
                            <input
                                type="number"
                                min={0}
                                value={stolenDeviceFee}
                                onChange={(e) => setStolenDeviceFee(e.target.value)}
                                disabled={!isEditing}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{t('admin.plans.currency', 'Currency')}</label>
                            <select
                                value={currency}
                                onChange={(e) => setCurrency(e.target.value)}
                                disabled={!isEditing}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                            >
                                <option value="RWF">RWF</option>
                                <option value="USD">USD</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{t('admin.plans.paymentNumber', 'Payment Number')}</label>
                            <input
                                type="text"
                                value={paymentNumber}
                                onChange={(e) => setPaymentNumber(e.target.value)}
                                disabled={!isEditing}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{t('admin.plans.whatsappNumber', 'WhatsApp Number')}</label>
                            <input
                                type="text"
                                value={whatsappNumber}
                                onChange={(e) => setWhatsappNumber(e.target.value)}
                                disabled={!isEditing}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-1">{t('admin.plans.receiverNames', 'Receiver Names')}</label>
                            <input
                                type="text"
                                value={receiverNames}
                                onChange={(e) => setReceiverNames(e.target.value)}
                                disabled={!isEditing}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                            <p className="mt-1 text-xs text-gray-500">{t('admin.plans.receiverNamesDesc', 'Names that appear during payment confirmation.')}</p>
                        </div>

                        {isEditing && (
                            <div className="md:col-span-2 flex justify-end">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="inline-flex items-center px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-medium hover:bg-green-700 transition-colors disabled:opacity-60"
                                >
                                    {saving ? t('common.saving', 'Saving...') : t('admin.plans.saveSettings', 'Save Settings')}
                                </button>
                            </div>
                        )}
                    </form>
                </div>
            </div>
        </div>
    );
}
