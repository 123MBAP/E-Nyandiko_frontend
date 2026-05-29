import { useState, useEffect } from 'react';
import * as agreementApi from '../../api/agreementApi';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';
import ErrorAlert from '@/components/ErrorAlert';

export default function ConfirmAgreementPage() {
    const { t, i18n } = useTranslation();
    const [agreements, setAgreements] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [confirmingId, setConfirmingId] = useState(null);

    useEffect(() => {
        fetchAgreements();
    }, []);

    async function fetchAgreements() {
        setLoading(true);
        setError(null);
        try {
            const res = await agreementApi.listBoughtAgreements();
            setAgreements(res.data || []);
        } catch (err) {
            setError(err.message || t('buyerAgreements.loadError', 'Failed to load your agreements'));
        } finally {
            setLoading(false);
        }
    }

    async function handleConfirm(id) {
        setConfirmingId(id);
        setError(null);
        try {
            await agreementApi.confirmAgreement(id);
            setAgreements(prev => prev.map(a => a.id === id ? { ...a, status: 'ACCEPTED' } : a));
        } catch (err) {
            setError(err.message || t('buyerAgreements.confirmError', 'Failed to confirm agreement'));
        } finally {
            setConfirmingId(null);
        }
    }

    async function handleViewDocument(id) {
        try {
            const res = await agreementApi.getAgreementDocumentToken(id);
            if (res.data?.token) {
                const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
                const url = `${API_BASE}/agreements/${id}/document?token=${res.data.token}`;
                window.open(url, '_blank');
            }
        } catch (err) {
            setError(err.message || t('buyerAgreements.openDocError', 'Failed to open document'));
        }
    }

    const parseTerms = (termsString) => {
        if (!termsString) return {};
        try {
            return JSON.parse(termsString);
        } catch {
            return {};
        }
    };

    const getBuyerPerspectiveType = (type) => {
        if (type === 'SELL') return 'BUY';
        if (type === 'BUY') return 'SELL';
        return type || 'BUY';
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="animate-pulse flex flex-col items-center">
                    <div className="h-12 w-12 bg-blue-200 rounded-full mb-4"></div>
                    <div className="h-4 w-32 bg-gray-300 rounded"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                {/* Header */}
                <div className="mb-8 text-center">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4 shadow-sm">
                        <svg className="h-8 w-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900">{t('buyerAgreements.title', 'Your Agreements')}</h1>
                    <p className="mt-2 text-sm text-gray-600">
                        {t('buyerAgreements.subtitle', 'Review and approve your pending device agreements.')}
                    </p>
                </div>

                {error && (
                    <ErrorAlert className="mb-6 shadow-sm" message={error} onRetry={fetchAgreements} />
                )}

                {/* Main List */}
                <div className="space-y-6">
                    {agreements.length === 0 ? (
                        <div className="text-center py-12 bg-white rounded-lg border border-gray-200 shadow-sm">
                            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <h3 className="mt-2 text-sm font-medium text-gray-900">{t('buyerAgreements.noAgreementsTitle', 'No agreements')}</h3>
                            <p className="mt-1 text-sm text-gray-500">{t('buyerAgreements.noAgreementsSubtitle', 'You do not have any agreements yet.')}</p>
                        </div>
                    ) : (
                        agreements.map(agreement => {
                            const terms = parseTerms(agreement.terms);
                            const clientPhotoUrl = terms?.client?.photo?.url;
                            const isPending = agreement.status === 'PENDING';
                            const clientLocation = terms?.client?.location || '-';

                            return (
                                <div key={agreement.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
                                    <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center flex-wrap gap-4">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                                                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                </svg>
                                            </div>
                                            <div>
                                                <h3 className="text-lg font-semibold text-gray-900 leading-tight">
                                                    {agreement.device?.title || agreement.device?.deviceType?.name || t('common.unknownDevice', 'Unknown Device')}
                                                </h3>
                                                <p className="text-sm text-gray-500 font-mono mt-0.5">ID: {agreement.id}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-sm font-medium text-gray-500">
                                                {new Date(agreement.createdAt).toLocaleDateString(i18n.language === 'rw' ? 'rw-RW' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                                            </span>
                                            <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wide
                                                ${isPending ? 'bg-amber-100 text-amber-800 border border-amber-200' : 'bg-green-100 text-green-800 border border-green-200'}`}>
                                                {agreement.status}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
                                        {/* Seller Details */}
                                        <div className="space-y-4">
                                            <div>
                                                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">{t('buyerAgreements.sellerDetails', 'Seller Details')}</h4>
                                                <div className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                                                    <p className="font-medium text-gray-900">{agreement.seller?.user?.fullName || '-'}</p>
                                                    <p className="text-sm text-gray-600 mt-1 flex items-center gap-2">
                                                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                                        {agreement.seller?.user?.email || '-'}
                                                    </p>
                                                </div>
                                            </div>

                                            <div>
                                                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">{t('buyerAgreements.transactionSetup', 'Transaction Setup')}</h4>
                                                <div className="flex flex-col gap-1">
                                                    <p className="text-sm text-gray-600 truncate flex justify-between">
                                                        <span>{t('buyerAgreements.agreedPrice', 'Agreed Price:')}</span>
                                                        <span className="font-semibold text-gray-900">{agreement.price} {agreement.currency}</span>
                                                    </p>
                                                    <p className="text-sm text-gray-600 truncate flex justify-between">
                                                        <span>{t('buyerAgreements.type', 'Type:')}</span>
                                                        <span className="font-semibold text-gray-900">{getBuyerPerspectiveType(terms.transactionType)}</span>
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Client Snapshot */}
                                        <div>
                                            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">{t('buyerAgreements.yourProfile', 'Your Profile on Agreement')}</h4>
                                            <div className="flex items-start gap-4 bg-blue-50/50 rounded-lg p-3 border border-blue-100">
                                                <div className="shrink-0 relative">
                                                    {clientPhotoUrl ? (
                                                        <img src={clientPhotoUrl} alt="Client" className="w-16 h-16 rounded-lg object-cover border-2 border-white shadow-sm" />
                                                    ) : (
                                                        <div className="w-16 h-16 rounded-lg bg-blue-100 flex items-center justify-center border-2 border-white shadow-sm">
                                                            <svg className="w-8 h-8 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                            </svg>
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-base font-semibold text-blue-900 truncate">
                                                        {agreement.buyer?.user?.fullName || '-'}
                                                    </p>
                                                    <div className="mt-1 flex flex-col gap-0.5 text-xs text-blue-700/80">
                                                        <p className="truncate">NID: {agreement.buyer?.user?.nationalId || '-'}</p>
                                                        <p className="truncate line-clamp-1">Loc: {clientLocation}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="text-gray-600 border-gray-300 hover:bg-gray-100 focus:ring-gray-200"
                                            onClick={() => handleViewDocument(agreement.id)}
                                        >
                                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                            </svg>
                                            {t('buyerAgreements.viewPdf', 'View PDF')}
                                        </Button>

                                        {isPending && (
                                            <Button
                                                size="sm"
                                                onClick={() => handleConfirm(agreement.id)}
                                                loading={confirmingId === agreement.id}
                                                className="bg-purple-600 hover:bg-purple-700 text-white shadow-sm focus:ring-purple-500 border-transparent shadow-purple-500/30 font-medium px-5"
                                            >
                                                {t('buyerAgreements.approve', 'Approve')}
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </div>
    );
}