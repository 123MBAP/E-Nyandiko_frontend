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
    return d.toLocaleString();
}

/**
 * @param {string} status
 */
function getStatusColor(status) {
    const colors = {
        PENDING: 'bg-yellow-100 text-yellow-800',
        ACCEPTED: 'bg-green-100 text-green-800',
        REJECTED: 'bg-red-100 text-red-800',
        COMPLETED: 'bg-blue-100 text-blue-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
}

function AgreementCard({ agreement }) {
    // Determine the counterparty based on our detected role in this specific agreement
    const counterparty = agreement._role === 'SELLER' ? agreement.buyer : agreement.seller;
    const counterpartyName = counterparty?.user?.fullName || counterparty?.user?.email || '-';

    return (
        <Link
            to={`/agreements/${agreement.id}/pdf`}
            className="group bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-md transition-all duration-200 hover:-translate-y-0.5"
        >
            <div className="p-5">
                {/* Header with status badge */}
                <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900 line-clamp-1">
                            {agreement.device?.title || agreement.device?.deviceType?.name || 'Device Agreement'}
                        </h3>
                    </div>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(agreement.status)}`}>
                        {agreement.status}
                    </span>
                </div>

                {/* Amount */}
                <div className="mb-3">
                    <span className="text-2xl font-bold text-gray-900">
                        {agreement.price} {agreement.currency}
                    </span>
                </div>

                {/* Details grid */}
                <div className="grid grid-cols-2 gap-3 text-sm mb-4">
                    <div>
                        <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Created</p>
                        <p className="text-gray-700">{formatDate(agreement.createdAt)}</p>
                    </div>
                    {agreement.status === 'ACCEPTED' && agreement.acceptedAt && (
                        <div>
                            <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Confirmed</p>
                            <p className="text-gray-700">{formatDate(agreement.acceptedAt)}</p>
                        </div>
                    )}
                    <div>
                        <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">
                            {agreement._role === 'SELLER' ? 'Client' : 'Platform Vendor'}
                        </p>
                        <p className="text-gray-700 truncate">{counterpartyName}</p>
                    </div>
                    <div>
                        <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Agreement ID</p>
                        <code className="text-xs text-gray-500 bg-gray-50 px-1.5 py-0.5 rounded">
                            {agreement.id.slice(0, 8)}...
                        </code>
                    </div>
                </div>

                {/* View link */}
                <div className="pt-3 border-t border-gray-100">
                    <span className="inline-flex items-center text-sm font-medium text-blue-600 group-hover:text-blue-700">
                        View PDF
                        <svg className="ml-1 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                    </span>
                </div>
            </div>
        </Link>
    );
}

function AgreementSection({ title, agreements }) {
    if (agreements.length === 0) return null;

    return (
        <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
                <span className="text-sm text-gray-500 bg-gray-100 px-2.5 py-0.5 rounded-full">
                    {agreements.length} {agreements.length === 1 ? 'item' : 'items'}
                </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {agreements.map((agreement) => (
                    <AgreementCard key={agreement.id} agreement={agreement} />
                ))}
            </div>
        </div>
    );
}

export default function AgreementsPage() {
    const { type } = useAuth();

    // Check baseline types
    const canSeeSold = type === 'SHOP' || type === 'INDIVIDUAL';
    const canSeeBought = type === 'INDIVIDUAL';

    // We will dynamically separate into my Sales vs my Purchases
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

    // Parse backend datasets and sort into logical categories representing the user's perspective
    const { sales, purchases } = useMemo(() => {
        const map = new Map();

        // Items returned because user is the SELLER on the platform
        platformSold.forEach(a => {
            const termsStr = a.terms || '{}';
            let tType = 'SELL';
            try { tType = JSON.parse(termsStr).transactionType || 'SELL'; } catch { tType = 'SELL'; }

            // As a seller, if transactionType is BUY, I am actually receiving/purchasing the item.
            let category = 'SALES';
            if (tType === 'BUY') category = 'PURCHASES';

            map.set(a.id, { ...a, _category: category, _role: 'SELLER' });
        });

        // Items returned because user is the BUYER (client) on the platform
        platformBought.forEach(a => {
            if (map.has(a.id)) return;
            const termsStr = a.terms || '{}';
            let tType = 'SELL';
            try { tType = JSON.parse(termsStr).transactionType || 'SELL'; } catch { tType = 'SELL'; }

            // As a buyer, if the seller is executing a SELL, I am PURCHASING.
            // If the seller is executing a BUY, I am SELLING.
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-0">
            {/* Page Header */}
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">Agreements</h1>
                <p className="mt-2 text-gray-600">View and manage all your historical and pending agreements</p>
            </div>

            {emptyRoles && (
                <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-md">
                    <div className="flex">
                        <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className="ml-3">
                            <p className="text-sm text-yellow-700">
                                No SELLER or BUYER role found for this account.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {!emptyRoles && (
                <>
                    {/* Tabs */}
                    <div className="border-b border-gray-200 mb-6">
                        <nav className="-mb-px flex space-x-8">
                            <button
                                type="button"
                                onClick={() => setTab('SALES')}
                                className={`
                                    pb-4 px-1 border-b-2 font-medium text-sm transition-colors cursor-pointer
                                    ${tab === 'SALES'
                                        ? 'border-blue-500 text-blue-600'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                    }
                                `}
                            >
                                My Sales
                                {sales.length > 0 && (
                                    <span className="ml-2 py-0.5 px-2 rounded-full text-xs bg-gray-100 text-gray-600">
                                        {sales.length}
                                    </span>
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={() => setTab('PURCHASES')}
                                className={`
                                    pb-4 px-1 border-b-2 font-medium text-sm transition-colors cursor-pointer
                                    ${tab === 'PURCHASES'
                                        ? 'border-blue-500 text-blue-600'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                    }
                                `}
                            >
                                My Purchases
                                {purchases.length > 0 && (
                                    <span className="ml-2 py-0.5 px-2 rounded-full text-xs bg-gray-100 text-gray-600">
                                        {purchases.length}
                                    </span>
                                )}
                            </button>
                        </nav>
                    </div>

                    {/* Error Message */}
                    {error && (
                        <ErrorAlert className="mb-6" message={error} />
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
                                    <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <h3 className="mt-2 text-sm font-medium text-gray-900">No agreements found</h3>
                                    <p className="mt-1 text-sm text-gray-500">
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
