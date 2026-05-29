import { Fragment, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import { Button } from '@/components/ui/button';
import * as subscriptionApi from '@/api/subscriptionApi';
import { formatApiError } from '@/utils/formatters';

function badgeClass(status) {
    const map = {
        ACTIVE: 'bg-green-100 text-green-800',
        EXPIRED: 'bg-red-100 text-red-800',
        NONE: 'bg-gray-100 text-gray-800',
        CLAIMED: 'bg-yellow-100 text-yellow-800',
        APPROVED: 'bg-green-100 text-green-800',
        REJECTED: 'bg-red-100 text-red-800'
    };
    return map[status] || 'bg-gray-100 text-gray-800';
}

function formatDate(value, lang = 'en-US') {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    const locale = lang === 'rw' ? 'rw-RW' : 'en-US';
    return date.toLocaleDateString(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

export default function SubscribersPage() {
    const { t, i18n } = useTranslation();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [sellers, setSellers] = useState([]);
    const [claims, setClaims] = useState([]);

    const [expandedSellerId, setExpandedSellerId] = useState(null);

    const [actionId, setActionId] = useState(null);
    const [sellerActionId, setSellerActionId] = useState(null);

    async function refresh() {
        setLoading(true);
        setError(null);
        try {
            const [sellersRes, claimsRes] = await Promise.all([
                subscriptionApi.adminListSellers(),
                subscriptionApi.adminListClaims({ status: 'CLAIMED' })
            ]);

            setSellers(sellersRes?.data || []);
            setClaims(claimsRes?.data || []);
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        refresh();
    }, []);

    const pendingCount = claims.length;


    const sellersSorted = useMemo(() => {
        const rows = Array.isArray(sellers) ? [...sellers] : [];
        const score = (s) => (s.status === 'ACTIVE' ? 0 : s.status === 'EXPIRED' ? 1 : 2);
        rows.sort((a, b) => score(a) - score(b));
        return rows;
    }, [sellers]);

    function toggleSeller(sellerId) {
        setExpandedSellerId((current) => (current === sellerId ? null : sellerId));
    }

    async function onDeleteSeller(sellerId, email) {
        const ok = window.confirm(t('admin.subscribers.deleteSellerConfirm', 'Delete this non-verified seller?\n\n{{email}}', { email: email || sellerId }));
        if (!ok) return;

        setSellerActionId(sellerId);
        setError(null);
        try {
            await subscriptionApi.adminDeleteSeller(sellerId);
            await refresh();
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setSellerActionId(null);
        }
    }

    async function onApprove(claimId) {
        setActionId(claimId);
        setError(null);
        try {
            await subscriptionApi.adminApproveClaim(claimId);
            await refresh();
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setActionId(null);
        }
    }

    async function onReject(claimId) {
        setActionId(claimId);
        setError(null);
        try {
            await subscriptionApi.adminRejectClaim(claimId);
            await refresh();
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setActionId(null);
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
                    <h2 className="text-xl font-semibold text-gray-900">{t('admin.subscribers.title', 'Subscribers')}</h2>
                    <p className="text-sm text-gray-500">{t('admin.subscribers.subtitle', 'Manage seller subscriptions and approve claims')}</p>
                </div>
                <div className="text-sm text-gray-600">
                    {t('admin.subscribers.pendingClaimsCount', 'Pending claims: {{count}}', { count: pendingCount })}
                </div>
            </div>

            {error && (
                <ErrorAlert className="mb-6" message={error} onRetry={refresh} />
            )}

            {/* Claims */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden mb-6">
                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                    <h3 className="text-lg font-semibold text-gray-900">{t('admin.subscribers.claimedTitle', 'Claimed subscriptions')}</h3>
                </div>

                {claims.length === 0 ? (
                    <div className="p-6 text-sm text-gray-500">{t('admin.subscribers.noClaims', 'No pending claims.')}</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.subscribers.seller', 'Seller')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.subscribers.amount', 'Amount')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.subscribers.claimedAt', 'Claimed')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.subscribers.status', 'Status')}</th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.subscribers.actions', 'Actions')}</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {claims.map((c) => (
                                    <tr key={c.id}>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-medium text-gray-900">{c.seller?.user?.fullName || '-'}</div>
                                            <div className="text-xs text-gray-500">{c.seller?.user?.email || '-'}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                            {c.amount} {c.currency}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{formatDate(c.createdAt, i18n.language)}</td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${badgeClass(c.status)}`}>
                                                {c.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    variant="success"
                                                    size="sm"
                                                    loading={actionId === c.id}
                                                    onClick={() => onApprove(c.id)}
                                                >
                                                    {t('admin.subscribers.accept', 'Accept')}
                                                </Button>
                                                <Button
                                                    variant="destructive"
                                                    size="sm"
                                                    loading={actionId === c.id}
                                                    onClick={() => onReject(c.id)}
                                                >
                                                    {t('admin.subscribers.reject', 'Reject')}
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Sellers */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                    <h3 className="text-lg font-semibold text-gray-900">{t('admin.subscribers.sellersTitle', 'Sellers')}</h3>
                </div>

                {sellersSorted.length === 0 ? (
                    <div className="p-6 text-sm text-gray-500">{t('admin.subscribers.noSellers', 'No sellers found.')}</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.subscribers.seller', 'Seller')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.subscribers.phone', 'Phone')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.subscribers.location', 'Location')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.subscribers.subscription', 'Subscription')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.subscribers.claim', 'Claim')}</th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.subscribers.details', 'Details')}</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {sellersSorted.map((s) => (
                                    <Fragment key={s.sellerId}>
                                        <tr>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="text-sm font-medium text-gray-900">{s.fullName}</div>
                                                <div className="text-xs text-gray-500">{s.email}</div>
                                                {!s.emailVerified && (
                                                    <div className="mt-1">
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                                                            {t('admin.subscribers.notVerified', 'Not verified')}
                                                        </span>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{s.phone || '-'}</td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{s.location || '-'}</td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${badgeClass(s.status)}`}>
                                                    {s.status}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                                {s.pendingClaim ? (
                                                    <span className="inline-flex items-center gap-2">
                                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${badgeClass('CLAIMED')}`}>CLAIMED</span>
                                                        <span className="text-xs text-gray-500">{formatDate(s.pendingClaim.createdAt, i18n.language)}</span>
                                                    </span>
                                                ) : (
                                                    <span className="text-xs text-gray-400">-</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right">
                                                <div className="flex justify-end gap-3">
                                                    {!s.emailVerified && (
                                                        <Button
                                                            variant="destructive"
                                                            size="sm"
                                                            loading={sellerActionId === s.sellerId}
                                                            onClick={() => onDeleteSeller(s.sellerId, s.email)}
                                                        >
                                                            {t('admin.subscribers.delete', 'Delete')}
                                                        </Button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleSeller(s.sellerId)}
                                                        className="text-sm text-blue-600 hover:text-blue-700"
                                                    >
                                                        {expandedSellerId === s.sellerId ? t('admin.subscribers.hide', 'Hide') : t('admin.subscribers.view', 'View')}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>

                                        {expandedSellerId === s.sellerId && (
                                            <tr>
                                                <td colSpan={6} className="px-6 py-4 bg-gray-50">
                                                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                                                        <div className="bg-white rounded-lg border border-gray-200 p-4">
                                                            <p className="text-xs text-gray-500">{t('admin.subscribers.startDate', 'Start date')}</p>
                                                            <p className="text-sm font-semibold text-gray-900">{formatDate(s.subscription?.startAt, i18n.language)}</p>
                                                        </div>
                                                        <div className="bg-white rounded-lg border border-gray-200 p-4">
                                                            <p className="text-xs text-gray-500">{t('admin.subscribers.endDate', 'End date')}</p>
                                                            <p className="text-sm font-semibold text-gray-900">{formatDate(s.subscription?.endAt, i18n.language)}</p>
                                                        </div>
                                                        <div className="bg-white rounded-lg border border-gray-200 p-4">
                                                            <p className="text-xs text-gray-500">{t('admin.subscribers.status', 'Status')}</p>
                                                            <p className="text-sm font-semibold text-gray-900">{s.subscription?.status || '-'}</p>
                                                        </div>
                                                        <div className="bg-white rounded-lg border border-gray-200 p-4">
                                                            <p className="text-xs text-gray-500">{t('admin.subscribers.amountPaid', 'Amount paid')}</p>
                                                            <p className="text-sm font-semibold text-gray-900">
                                                                {s.subscription?.claim
                                                                    ? `${s.subscription.claim.amount} ${s.subscription.claim.currency}`
                                                                    : '-'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
