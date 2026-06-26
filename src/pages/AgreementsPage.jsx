import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import * as agreementApi from '../api/agreementApi';
import { formatApiError } from '../utils/formatters';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';

function formatDate(value) {
    if (!value) return '-';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function getStatusColor(status) {
    const colors = {
        PENDING: 'text-yellow-700 bg-yellow-50 border-yellow-200',
        ACCEPTED: 'text-green-700 bg-green-50 border-green-200',
        REJECTED: 'text-red-700 bg-red-50 border-red-200',
        COMPLETED: 'text-blue-700 bg-blue-50 border-blue-200',
    };
    return colors[status] || 'text-gray-700 bg-gray-50 border-gray-200';
}

function AgreementCard({ agreement }) {
    const counterparty = agreement._role === 'SELLER' ? agreement.buyer : agreement.seller;
    const counterpartyName = counterparty?.user?.fullName || counterparty?.user?.email || '-';

    return (
        <Link
            to={`/agreements/${agreement.id}/pdf`}
            className="group block bg-white border border-gray-200 hover:border-gray-300 transition-all duration-150"
        >
            <div className="p-4 flex gap-4 items-start">
                {/* Device Image Thumbnail */}
                <div className="w-14 h-14 bg-gray-100 border border-gray-200 flex-shrink-0 flex items-center justify-center overflow-hidden">
                    {agreement.device?.images && agreement.device.images.length > 0 ? (
                        <img
                            src={agreement.device.images[0].url}
                            alt={agreement.device.title || 'Device'}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                    )}
                </div>

                <div className="flex-1 min-w-0">
                    {/* Header with status badge */}
                    <div className="flex items-start justify-between mb-1 gap-2">
                        <h3 className="text-sm font-semibold text-gray-900 truncate">
                            {agreement.device?.title || agreement.device?.deviceType?.name || 'Device Agreement'}
                        </h3>
                        <span className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium border flex-shrink-0 ${getStatusColor(agreement.status)}`}>
                            {agreement.status}
                        </span>
                    </div>

                    {/* Amount */}
                    <div className="mb-2">
                        <span className="text-base font-bold text-gray-900">
                            {agreement.price} {agreement.currency}
                        </span>
                    </div>

                    {/* Details grid */}
                    <div className="grid grid-cols-2 gap-2 text-[10px] text-gray-600">
                        <div>
                            <span className="text-gray-400 block uppercase tracking-wider text-[8px]">Created</span>
                            <span className="font-medium text-gray-700">{formatDate(agreement.createdAt)}</span>
                        </div>
                        {agreement.status === 'ACCEPTED' && agreement.acceptedAt ? (
                            <div>
                                <span className="text-gray-400 block uppercase tracking-wider text-[8px]">Confirmed</span>
                                <span className="font-medium text-gray-700">{formatDate(agreement.acceptedAt)}</span>
                            </div>
                        ) : (
                            <div>
                                <span className="text-gray-400 block uppercase tracking-wider text-[8px]">ID</span>
                                <span className="font-medium text-gray-500 font-mono">{agreement.id.slice(0, 8)}...</span>
                            </div>
                        )}
                        <div className="col-span-2">
                            <span className="text-gray-400 block uppercase tracking-wider text-[8px]">
                                {agreement._role === 'SELLER' ? 'Client' : 'Vendor'}
                            </span>
                            <span className="font-medium text-gray-700 truncate block">{counterpartyName}</span>
                        </div>
                    </div>

                    {/* View link */}
                    <div className="pt-2 mt-2 border-t border-gray-100">
                        <span className="inline-flex items-center text-xs font-medium text-gray-700 group-hover:text-gray-900">
                            View PDF
                            <svg className="ml-1 w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                        </span>
                    </div>
                </div>
            </div>
        </Link>
    );
}

function AgreementSection({ title, agreements }) {
    if (agreements.length === 0) return null;

    return (
        <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
                <span className="text-[10px] text-gray-500 bg-gray-50 px-1.5 py-0.5 border border-gray-200">
                    {agreements.length}
                </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {agreements.map((agreement) => (
                    <AgreementCard key={agreement.id} agreement={agreement} />
                ))}
            </div>
        </div>
    );
}

export default function AgreementsPage() {
    const { type } = useAuth();

    const canSeeSold = type === 'SHOP' || type === 'INDIVIDUAL';
    const canSeeBought = type === 'INDIVIDUAL';

    const [tab, setTab] = useState(canSeeSold ? 'SALES' : 'PURCHASES');

    const [platformSold, setPlatformSold] = useState([]);
    const [platformBought, setPlatformBought] = useState([]);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        let cancelled = false;

        async function load() {
            setLoading(true);
            setError(null);

            try {
                if (canSeeSold) {
                    const res = await agreementApi.listSoldAgreements();
                    if (!cancelled) setPlatformSold(res.data || []);
                }
                if (canSeeBought) {
                    const res = await agreementApi.listBoughtAgreements();
                    if (!cancelled) setPlatformBought(res.data || []);
                }
            } catch (err) {
                if (!cancelled) setError(formatApiError(err));
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        if (canSeeSold || canSeeBought) {
            load();
        }

        return () => {
            cancelled = true;
        };
    }, [canSeeSold, canSeeBought]);

    const { sales, purchases } = useMemo(() => {
        const map = new Map();

        platformSold.forEach(a => {
            const termsStr = a.terms || '{}';
            let tType = 'SELL';
            try { tType = JSON.parse(termsStr).transactionType || 'SELL'; } catch { tType = 'SELL'; }

            let category = 'SALES';
            if (tType === 'BUY') category = 'PURCHASES';

            map.set(a.id, { ...a, _category: category, _role: 'SELLER' });
        });

        platformBought.forEach(a => {
            if (map.has(a.id)) return;
            const termsStr = a.terms || '{}';
            let tType = 'SELL';
            try { tType = JSON.parse(termsStr).transactionType || 'SELL'; } catch { tType = 'SELL'; }

            let category = 'PURCHASES';
            if (tType === 'BUY') category = 'SALES';

            map.set(a.id, { ...a, _category: category, _role: 'BUYER' });
        });

        const allList = Array.from(map.values());

        return {
            sales: allList.filter(a => a._category === 'SALES'),
            purchases: allList.filter(a => a._category === 'PURCHASES')
        };
    }, [platformSold, platformBought]);

    const activeAgreements = tab === 'SALES' ? sales : purchases;

    const grouped = useMemo(() => {
        const pending = activeAgreements.filter((a) => a.status === 'PENDING');
        const confirmed = activeAgreements.filter((a) => a.status === 'ACCEPTED');
        const other = activeAgreements.filter((a) => a.status !== 'PENDING' && a.status !== 'ACCEPTED');
        return { pending, confirmed, other };
    }, [activeAgreements]);

    const emptyRoles = !canSeeSold && !canSeeBought;

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            {/* Page Header - Compact */}
            <div className="mb-6">
                <h1 className="text-2xl font-semibold text-gray-900">Agreements</h1>
                <p className="mt-0.5 text-xs text-gray-500">View and manage all your historical and pending agreements</p>
            </div>

            {emptyRoles && (
                <div className="bg-gray-50 border border-gray-200 p-4">
                    <div className="flex">
                        <div className="flex-shrink-0">
                            <svg className="h-4 w-4 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className="ml-3">
                            <p className="text-xs text-gray-600">
                                No SELLER or BUYER role found for this account.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {!emptyRoles && (
                <>
                    {/* Tabs - Minimal */}
                    <div className="border-b border-gray-200 mb-5">
                        <nav className="-mb-px flex gap-6">
                            <button
                                type="button"
                                onClick={() => setTab('SALES')}
                                className={`
                                    pb-2 px-0 border-b-2 text-xs font-medium transition-colors cursor-pointer
                                    ${tab === 'SALES'
                                        ? 'border-gray-900 text-gray-900'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                    }
                                `}
                            >
                                My Sales
                                {sales.length > 0 && (
                                    <span className="ml-1.5 text-[10px] text-gray-500">
                                        ({sales.length})
                                    </span>
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={() => setTab('PURCHASES')}
                                className={`
                                    pb-2 px-0 border-b-2 text-xs font-medium transition-colors cursor-pointer
                                    ${tab === 'PURCHASES'
                                        ? 'border-gray-900 text-gray-900'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                    }
                                `}
                            >
                                My Purchases
                                {purchases.length > 0 && (
                                    <span className="ml-1.5 text-[10px] text-gray-500">
                                        ({purchases.length})
                                    </span>
                                )}
                            </button>
                        </nav>
                    </div>

                    {/* Error Message */}
                    {error && (
                        <ErrorAlert className="mb-5" message={error} />
                    )}

                    {/* Loading State */}
                    {loading && (
                        <div className="flex justify-center py-12">
                            <LoadingLogo />
                        </div>
                    )}

                    {/* Agreement Lists */}
                    {!loading && !error && (
                        <div>
                            <AgreementSection
                                title="Pending Agreements"
                                agreements={grouped.pending}
                            />
                            <AgreementSection
                                title="Confirmed Agreements"
                                agreements={grouped.confirmed}
                            />
                            {grouped.other.length > 0 && (
                                <AgreementSection
                                    title="Other Agreements"
                                    agreements={grouped.other}
                                />
                            )}

                            {activeAgreements.length === 0 && (
                                <div className="text-center py-12">
                                    <svg className="mx-auto h-10 w-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <h3 className="mt-2 text-sm font-medium text-gray-900">No agreements found</h3>
                                    <p className="mt-1 text-xs text-gray-500">
                                        {tab === 'SALES' ? 'You haven\'t sold any items yet.' : 'You haven\'t purchased any items yet.'}
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}