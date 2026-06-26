import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import { Button } from '@/components/ui/button';
import * as subscriptionApi from '@/api/subscriptionApi';
import { formatApiError } from '@/utils/formatters';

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

function yearOptions() {
    const now = new Date();
    const currentYear = now.getFullYear();
    const start = 2026;
    const years = [];
    for (let y = start; y <= currentYear; y += 1) years.push(y);
    return years;
}

const getMonths = (t) => [
    { value: 1, label: t('admin.months.1', 'January') },
    { value: 2, label: t('admin.months.2', 'February') },
    { value: 3, label: t('admin.months.3', 'March') },
    { value: 4, label: t('admin.months.4', 'April') },
    { value: 5, label: t('admin.months.5', 'May') },
    { value: 6, label: t('admin.months.6', 'June') },
    { value: 7, label: t('admin.months.7', 'July') },
    { value: 8, label: t('admin.months.8', 'August') },
    { value: 9, label: t('admin.months.9', 'September') },
    { value: 10, label: t('admin.months.10', 'October') },
    { value: 11, label: t('admin.months.11', 'November') },
    { value: 12, label: t('admin.months.12', 'December') }
];

export default function SubscriptionReportsPage() {
    const { t, i18n } = useTranslation();
    const now = new Date();
    const [month, setMonth] = useState(now.getMonth() + 1);
    const [year, setYear] = useState(Math.max(2026, now.getFullYear()));

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [report, setReport] = useState(null);

    const [refreshing, setRefreshing] = useState(false);

    const years = useMemo(() => yearOptions(), []);
    const MONTHS = useMemo(() => getMonths(t), [t]);

    async function load({ showSpinner } = { showSpinner: true }) {
        if (showSpinner) setLoading(true);
        else setRefreshing(true);

        setError(null);
        try {
            const res = await subscriptionApi.adminReport({ month, year });
            setReport(res?.data || null);
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            if (showSpinner) setLoading(false);
            else setRefreshing(false);
        }
    }

    useEffect(() => {
        load({ showSpinner: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    async function onApply(e) {
        e.preventDefault();
        await load({ showSpinner: false });
    }

    const rows = report?.rows || [];

    if (loading) {
        return (
            <div className="flex justify-center py-24">
                <LoadingLogo />
            </div>
        );
    }

    return (
        <div className="p-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6">
                <div>
                    <h2 className="text-xl font-semibold text-gray-900">{t('admin.reports.title', 'Reports')}</h2>
                    <p className="text-sm text-gray-500">{t('admin.reports.subtitle', 'Subscription report by month and year')}</p>
                </div>
            </div>

            {error && (
                <ErrorAlert className="mb-6" message={error} onRetry={() => load({ showSpinner: true })} />
            )}

            <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden mb-6">
                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                    <h3 className="text-lg font-semibold text-gray-900">{t('admin.reports.filtersTitle', 'Filters')}</h3>
                </div>
                <div className="p-6">
                    <form className="flex flex-col sm:flex-row gap-3 items-end" onSubmit={onApply}>
                        <div className="w-full sm:w-64">
                            <label className="block text-sm font-medium text-gray-700 mb-1">{t('admin.reports.month', 'Month')}</label>
                            <select
                                value={month}
                                onChange={(e) => setMonth(Number(e.target.value))}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors bg-white"
                            >
                                {MONTHS.map((m) => (
                                    <option key={m.value} value={m.value}>{m.label}</option>
                                ))}
                            </select>
                        </div>

                        <div className="w-full sm:w-40">
                            <label className="block text-sm font-medium text-gray-700 mb-1">{t('admin.reports.year', 'Year')}</label>
                            <select
                                value={year}
                                onChange={(e) => setYear(Number(e.target.value))}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors bg-white"
                            >
                                {years.map((y) => (
                                    <option key={y} value={y}>{y}</option>
                                ))}
                            </select>
                        </div>

                        <Button type="submit" loading={refreshing}>
                            {t('admin.reports.apply', 'Apply')}
                        </Button>
                    </form>
                </div>
            </div>

            <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                    <div className="flex items-center justify-between gap-3">
                        <h3 className="text-lg font-semibold text-gray-900">{t('admin.reports.subscriptionsTitle', 'Subscriptions')}</h3>
                        <div className="text-sm text-gray-600">
                            {t('admin.reports.total', 'Total: {{count}}', { count: rows.length })}
                        </div>
                    </div>
                </div>

                {rows.length === 0 ? (
                    <div className="p-6 text-sm text-gray-500">{t('admin.reports.noSubscriptions', 'No subscriptions in this period.')}</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.reports.seller', 'Seller')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.reports.start', 'Start')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.reports.end', 'End')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.reports.status', 'Status')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('admin.reports.amount', 'Amount')}</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {rows.map((r) => (
                                    <tr key={r.id}>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-medium text-gray-900">{r.seller?.user?.fullName || '-'}</div>
                                            <div className="text-xs text-gray-500">{r.seller?.user?.email || '-'}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{formatDate(r.startAt)}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{formatDate(r.endAt)}</td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                                {r.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                            {r.claim ? `${r.claim.amount} ${r.claim.currency}` : '-'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
