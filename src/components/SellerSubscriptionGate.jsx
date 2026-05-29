import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';
import ErrorAlert from '@/components/ErrorAlert';

function formatDate(value, lang = 'en-US') {
    if (!value) return '-';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    const locale = lang === 'rw' ? 'rw-RW' : 'en-US';
    return d.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
}

function normalizeWhatsAppNumber(raw) {
    const value = String(raw || '').trim();
    if (!value) return '';

    // Keep digits only.
    let digits = value.replace(/\D/g, '');

    // Common Rwanda local format: 07XXXXXXXX -> 2507XXXXXXXX
    if (digits.length === 10 && digits.startsWith('07')) {
        digits = `250${digits.slice(1)}`;
    }

    // If user entered +250..., the plus is already stripped above.
    return digits;
}

function buildWhatsAppLink(rawNumber, text) {
    const digits = normalizeWhatsAppNumber(rawNumber);
    if (!digits) return '';
    const query = text ? `?text=${encodeURIComponent(text)}` : '';
    return `https://wa.me/${digits}${query}`;
}

export default function SellerSubscriptionGate({ subscription, onClaim, claimLoading }) {
    const { t, i18n } = useTranslation();
    const [localError, setLocalError] = useState(null);

    const settings = subscription?.settings || null;
    const pendingClaim = subscription?.pendingClaim || null;

    const monthlyFee = settings?.monthlyFee ?? 2000;
    const currency = settings?.currency || 'RWF';
    const paymentNumber = settings?.paymentNumber || '0791689396';
    const whatsappNumber = settings?.whatsappNumber || '';
    const receiverNames = (settings?.receiverNames || '').trim();

    const whatsappLink = useMemo(() => {
        return buildWhatsAppLink(
            whatsappNumber,
            t('components.subscriptionGate.whatsappActive', 'Hello, I have paid my subscription. Please help me activate it.')
        );
    }, [whatsappNumber, t]);

    const infoText = useMemo(() => {
        if (pendingClaim) return `${t('components.subscriptionGate.sentOn', 'Claim sent on')} ${formatDate(pendingClaim.createdAt, i18n.language)}. ${t('components.subscriptionGate.waitingApproval', 'Waiting for admin approval.')}`;
        return t('components.subscriptionGate.defaultInfo', 'After you pay, claim your subscription and contact us on WhatsApp for activation.');
    }, [pendingClaim, t]);

    async function handleClaim() {
        setLocalError(null);
        try {
            await onClaim();
        } catch (err) {
            setLocalError(err?.message || t('components.subscriptionGate.claimError', 'Failed to claim subscription'));
        }
    }

    return (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className="bg-white rounded-lg border border-amber-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-amber-200 bg-amber-50">
                    <h2 className="text-lg font-semibold text-amber-900">{t('components.subscriptionGate.title', 'Subscription required')}</h2>
                    <p className="text-sm text-amber-800 mt-1">
                        {t('components.subscriptionGate.subtitle', 'You need to have an active subscription to use this service.')}
                    </p>
                </div>

                <div className="p-6">
                    {localError && (
                        <ErrorAlert className="mb-5" message={localError} />
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="rounded-lg border border-gray-200 p-4">
                            <p className="text-xs text-gray-500">{t('components.subscriptionGate.monthlyFee', 'Monthly fee')}</p>
                            <p className="text-xl font-bold text-gray-900">{monthlyFee} {currency}</p>
                        </div>
                        <div className="rounded-lg border border-gray-200 p-4">
                            <p className="text-xs text-gray-500">{t('components.subscriptionGate.payTo', 'Pay to number')}</p>
                            <p className="text-xl font-bold text-gray-900">{paymentNumber}</p>
                        </div>
                        <div className="rounded-lg border border-gray-200 p-4">
                            <p className="text-xs text-gray-500">{t('components.subscriptionGate.receiverNames', 'Receiver names')}</p>
                            <p className="text-lg font-semibold text-gray-900">{receiverNames || '-'}</p>
                        </div>
                    </div>

                    <div className="mt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="text-sm text-gray-600">{infoText}</div>

                        <div className="flex flex-col sm:flex-row gap-2">
                            <Button
                                asChild
                                variant="outline"
                                disabled={!whatsappLink}
                            >
                                <a
                                    href={whatsappLink || undefined}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    {t('components.subscriptionGate.contactWhatsapp', 'Contact us on WhatsApp')}
                                </a>
                            </Button>

                            <Button
                                onClick={handleClaim}
                                loading={claimLoading}
                                disabled={Boolean(pendingClaim)}
                            >
                                {t('components.subscriptionGate.claimBtn', 'Claim subscription')}
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
