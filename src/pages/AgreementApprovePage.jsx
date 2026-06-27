import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import { Button } from '@/components/ui/button';
import * as agreementApi from '@/api/agreementApi';
import { formatApiError } from '@/utils/formatters';
import AgreementPrintContent from '@/components/AgreementPrintContent';
import { detectIOS, downloadPdfBlob, openPdfBlob, downloadPdfFromElement, openPdfFromElement } from '@/utils/pdfExport';
import logo from '@/images/E-Nyandiko.png';

// ─── iOS-safe PDF view/save controls (Compact) ─────────────────────────────────

function ApprovePdfControls({ agreement, approvalToken, printRef }) {
    const [action, setAction] = useState(null);
    const [iosHint, setIosHint] = useState('');
    const isIOS = detectIOS();
    const isMobile = typeof window !== 'undefined'
        ? window.matchMedia('(max-width: 1023px)').matches
        : false;

    const buildDocumentUrl = (download = false) => {
        const qs = new URLSearchParams();
        qs.set('token', String(approvalToken));
        if (download) qs.set('download', 'true');
        const query = qs.toString();
        
        const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
        const separator = apiBase.endsWith('/') ? '' : '/';
        const docPath = `agreements/${encodeURIComponent(agreement.id)}/document`;
        
        if (apiBase.startsWith('http://') || apiBase.startsWith('https://')) {
            return `${apiBase}${separator}${docPath}${query ? `?${query}` : ''}`;
        }
        
        const prefix = apiBase.startsWith('/') ? apiBase : `/${apiBase}`;
        return `${prefix}${separator}${docPath}${query ? `?${query}` : ''}`;
    };

    const handleAction = async (type) => {
        if (action) return;
        if (!agreement?.id) return;
        if (!approvalToken) return;

        setAction(type);
        setIosHint('');

        try {
            const url = buildDocumentUrl(type === 'SAVE');
            
            // Check if server-side PDF generation works
            const response = await fetch(url, { method: 'GET' });
            if (!response.ok) {
                throw new Error(`Server returned status ${response.status}`);
            }
            const contentType = response.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
                throw new Error('Server returned JSON error instead of PDF');
            }

            // If successful, open/save natively (avoiding blob URL blocks and IDM dependencies)
            if (type === 'OPEN') {
                window.open(url, '_blank', 'noopener,noreferrer');
            } else {
                window.location.href = url;
                if (isIOS) {
                    setIosHint('Tap the Share button (□↑) in Safari, then choose "Save to Files" to save the PDF.');
                }
            }
        } catch (err) {
            console.warn('Server-side PDF generation failed, falling back to client-side:', err);
            const filename = `agreement-${agreement.id}.pdf`;
            if (type === 'OPEN') {
                await openPdfFromElement(printRef.current, { filename });
            } else {
                await downloadPdfFromElement(printRef.current, { filename });
            }
        } finally {
            setTimeout(() => setAction(null), 1000);
        }
    };

    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap gap-2">
                <Button
                    variant="outline"
                    onClick={() => handleAction('OPEN')}
                    disabled={!!action}
                    loading={action === 'OPEN'}
                    loadingText="Opening..."
                    className="rounded-none text-xs py-1.5 px-3"
                >
                    <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    View PDF
                </Button>
                <Button
                    variant="outline"
                    onClick={() => handleAction('SAVE')}
                    disabled={!!action}
                    loading={action === 'SAVE'}
                    loadingText="Saving..."
                    className="rounded-none text-xs py-1.5 px-3"
                >
                    <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    {isIOS ? 'Save PDF' : 'Download PDF'}
                </Button>
            </div>
            {iosHint && (
                <p className="text-[10px] text-gray-600 bg-gray-50 border border-gray-200 px-2 py-1.5 max-w-sm">
                    {iosHint}
                </p>
            )}
        </div>
    );
}

// ─── Main Page (Compact with App Header) ─────────────────────────────────────

export default function AgreementApprovePage() {
    const { id } = useParams();
    const [searchParams] = useSearchParams();

    const token = searchParams.get('token') || '';

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [agreement, setAgreement] = useState(null);
    const [confirming, setConfirming] = useState(false);
    const [confirmed, setConfirmed] = useState(false);

    const printRef = useRef(null);

    async function refresh() {
        if (!id || !token) {
            setError('Missing approval token');
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);
        try {
            const res = await agreementApi.publicGetAgreement(id, token);
            setAgreement(res?.data || null);
            setConfirmed((res?.data?.status || '').toUpperCase() === 'ACCEPTED');
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        refresh();
    }, [id, token]);

    async function onApprove() {
        if (!id || !token) return;
        setConfirming(true);
        setError(null);
        try {
            await agreementApi.publicConfirmAgreement(id, token);
            setConfirmed(true);
            await refresh();
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setConfirming(false);
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <LoadingLogo />
            </div>
        );
    }

    let transactionType = null;
    try {
        const parsed = typeof agreement?.terms === 'string' ? JSON.parse(agreement.terms) : agreement?.terms;
        transactionType = parsed?.transactionType || null;
    } catch {
        transactionType = null;
    }

    const isBuy = transactionType === 'BUY';
    const sellerName = isBuy
        ? (agreement?.buyer?.user?.fullName || 'Client')
        : (agreement?.seller?.businessName || agreement?.seller?.user?.fullName || 'Seller');
    const buyerName = isBuy
        ? (agreement?.seller?.businessName || agreement?.seller?.user?.fullName || 'Seller')
        : (agreement?.buyer?.user?.fullName || 'Client');

    return (
        <div className="min-h-screen bg-gray-50">
            {/* App Header - Consistent with Dashboard */}
            <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-14">
                        <Link to="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                            <img className="h-7 w-auto" src={logo} alt="E-Nyandiko" />
                            <span className="text-base font-semibold text-gray-900">E-Nyandiko</span>
                        </Link>
                        
                        <Link 
                            to="/login" 
                            className="inline-flex items-center px-3 py-1.5 text-xs font-medium border border-gray-300 text-gray-700 rounded-none hover:bg-gray-50 transition-colors"
                        >
                            <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                            </svg>
                            Login
                        </Link>
                    </div>
                </div>
            </header>

            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                {/* Page Header - Compact */}
                <div className="mb-5">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <div className="bg-gray-100 border border-gray-200 p-1.5">
                                    <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                </div>
                                <div>
                                    <h1 className="text-xl font-semibold text-gray-900">Agreement Approval</h1>
                                    <p className="text-[10px] text-gray-500 mt-0.5">ID: {id}</p>
                                </div>
                            </div>
                            <p className="text-xs text-gray-500 ml-9">
                                Review the agreement and confirm it below.
                            </p>
                        </div>
                    </div>
                </div>

                {error && (
                    <ErrorAlert className="mb-5" message={error} />
                )}

                {agreement && (
                    <div className="bg-white border border-gray-200 shadow-sm overflow-hidden">
                        {/* Action Bar - Compact */}
                        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div>
                                    <p className="text-xs font-semibold text-gray-900">
                                        {sellerName} <span className="text-gray-400 text-[10px]">→</span> {buyerName}
                                    </p>
                                    <p className="text-[10px] text-gray-500 mt-0.5">
                                        Status: <span className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium border ${confirmed ? 'border-green-200 text-green-700 bg-green-50' : 'border-yellow-200 text-yellow-700 bg-yellow-50'}`}>
                                            {confirmed ? 'APPROVED' : (agreement.status || 'PENDING')}
                                        </span>
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        variant="success"
                                        loading={confirming}
                                        disabled={confirmed}
                                        onClick={onApprove}
                                        className={`rounded-none text-xs py-1.5 px-3 ${confirmed ? 'bg-gray-100 text-gray-500 border-gray-200' : 'bg-gray-900 text-white hover:bg-gray-800'}`}
                                    >
                                        {confirmed ? 'Approved' : 'Approve'}
                                    </Button>
                                    <ApprovePdfControls agreement={agreement} approvalToken={token} printRef={printRef} />
                                </div>
                            </div>
                        </div>
                        
                        {/* PDF Content */}
                        <div className="p-4 overflow-auto">
                            <div
                                ref={printRef}
                                className="mx-auto w-full max-w-[210mm] bg-white"
                            >
                                <AgreementPrintContent agreement={agreement} />
                            </div>
                        </div>
                    </div>
                )}

                {!agreement && !error && (
                    <div className="bg-white border border-gray-200 p-4 text-center">
                        <svg className="h-10 w-10 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <p className="text-xs text-gray-500">Agreement not available.</p>
                    </div>
                )}
            </div>
        </div>
    );
}