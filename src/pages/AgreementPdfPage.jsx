import { useEffect, useRef, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as agreementApi from '../api/agreementApi';
import { formatApiError } from '../utils/formatters';
import { useAuth } from '../hooks/useAuth';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import { Button } from '@/components/ui/button';
import AgreementPrintContent from '@/components/AgreementPrintContent';
import { detectIOS, downloadPdfBlob, openPdfBlob, downloadPdfFromElement, openPdfFromElement } from '@/utils/pdfExport';

// ─── PDF Controls component (Compact) ────────────────────────────────────────

function PdfControls({ agreementId, docToken, printRef }) {
    const [action, setAction] = useState(null);
    const [iosHint, setIosHint] = useState('');
    const [isDesktop, setIsDesktop] = useState(false);
    const isIOS = detectIOS();
    const isMobile = typeof window !== 'undefined'
        ? window.matchMedia('(max-width: 1023px)').matches
        : false;

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const mediaQuery = window.matchMedia('(min-width: 1024px)');
        const update = () => setIsDesktop(mediaQuery.matches);

        update();
        if (typeof mediaQuery.addEventListener === 'function') {
            mediaQuery.addEventListener('change', update);
            return () => mediaQuery.removeEventListener('change', update);
        }

        mediaQuery.addListener(update);
        return () => mediaQuery.removeListener(update);
    }, []);

    const ensureDocToken = async () => {
        if (docToken) return docToken;

        const res = await agreementApi.getAgreementDocumentToken(agreementId);
        return res?.data?.token || '';
    };

    const buildDocumentUrl = async (download = false) => {
        const token = await ensureDocToken();
        const qs = new URLSearchParams();
        if (token) qs.set('token', token);
        if (download) qs.set('download', 'true');
        qs.set('_t', String(Date.now())); // Cache buster
        const query = qs.toString();
        
        const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
        const separator = apiBase.endsWith('/') ? '' : '/';
        const docPath = `agreements/${encodeURIComponent(agreementId)}/document`;
        
        if (apiBase.startsWith('http://') || apiBase.startsWith('https://')) {
            return `${apiBase}${separator}${docPath}${query ? `?${query}` : ''}`;
        }
        
        const prefix = apiBase.startsWith('/') ? apiBase : `/${apiBase}`;
        return `${prefix}${separator}${docPath}${query ? `?${query}` : ''}`;
    };

    const handleAction = async (type) => {
        if (action) return;
        if (!agreementId) return;

        setAction(type);
        setIosHint('');

        try {
            const url = await buildDocumentUrl(type === 'SAVE');
            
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
            const filename = `agreement-${agreementId}.pdf`;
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
                {!isDesktop && (
                    <Button
                        onClick={() => handleAction('OPEN')}
                        disabled={!!action}
                        loading={action === 'OPEN'}
                        loadingText="Opening..."
                        className="rounded-none text-xs py-1.5 px-3"
                    >
                        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-3.5 h-3.5 mr-1.5">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        View PDF
                    </Button>
                )}

                <Button
                    variant="outline"
                    onClick={() => handleAction('SAVE')}
                    disabled={!!action}
                    loading={action === 'SAVE'}
                    loadingText="Saving..."
                    className="rounded-none text-xs py-1.5 px-3"
                >
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-3.5 h-3.5 mr-1.5">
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

// ─── Main Page Component (Compact minimal) ──────────────────────────────────

export default function AgreementPdfPage() {
    const { id } = useParams();
    const { type } = useAuth();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [agreement, setAgreement] = useState(null);
    const [confirming, setConfirming] = useState(false);
    const [docToken, setDocToken] = useState('');

    const printRef = useRef(null);

    const isBuyer = type === 'INDIVIDUAL';
    const isPending = agreement?.status === 'PENDING';

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        setAgreement(null);
        try {
            const res = await agreementApi.getAgreementById(id);
            setAgreement(res?.data ?? res);
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setLoading(false);
        }
    }, [id]);

    async function handleConfirm() {
        if (!agreement) return;
        setConfirming(true);
        setError(null);
        try {
            await agreementApi.confirmAgreement(agreement.id);
            setAgreement(prev => ({ ...prev, status: 'ACCEPTED' }));
        } catch (err) {
            setError(err.message || 'Failed to confirm agreement');
        } finally {
            setConfirming(false);
        }
    }

    useEffect(() => { load(); }, [load]);

    useEffect(() => {
        let cancelled = false;
        async function preloadDocumentToken() {
            if (!agreement?.id) return;
            try {
                const res = await agreementApi.getAgreementDocumentToken(agreement.id);
                const token = res?.data?.token || '';
                if (!cancelled) setDocToken(token);
            } catch {
                if (!cancelled) setDocToken('');
            }
        }
        preloadDocumentToken();
        return () => {
            cancelled = true;
        };
    }, [agreement?.id]);

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                {/* Header Section - Compact */}
                <div className="mb-6">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <div className="bg-gray-100 border border-gray-200 p-1.5">
                                    <svg className="h-4 w-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                </div>
                                <div>
                                    <h1 className="text-2xl font-semibold text-gray-900">Agreement Document</h1>
                                    {agreement?.id && (
                                        <p className="mt-0.5 text-xs text-gray-500">
                                            ID: <code className="bg-gray-50 border border-gray-200 px-1.5 py-0.5 text-[10px]">{agreement.id}</code>
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2 items-center">
                            {isBuyer && isPending && (
                                <Button
                                    onClick={handleConfirm}
                                    loading={confirming}
                                    className="rounded-none text-xs py-1.5 px-3 bg-gray-900 hover:bg-gray-800 text-white"
                                >
                                    Approve Agreement
                                </Button>
                            )}
                            {agreement && <PdfControls agreementId={agreement.id} docToken={docToken} printRef={printRef} />}
                            <Link
                                to="/agreements"
                                className="inline-flex items-center px-3 py-1.5 text-xs font-medium border border-gray-300 bg-white text-gray-700 rounded-none hover:bg-gray-50 transition-colors"
                            >
                                <svg className="h-3.5 w-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                                </svg>
                                Back
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Error Display */}
                {error && (
                    <ErrorAlert className="mb-5" message={error} />
                )}

                {/* Loading State */}
                {loading && (
                    <div className="flex justify-center py-12">
                        <LoadingLogo label="Loading agreement..." />
                    </div>
                )}

                {/* PDF Viewer */}
                {!loading && !error && agreement && (
                    <div className="bg-white border border-gray-200 shadow-sm overflow-hidden">
                        <div className="p-4 overflow-auto">
                            <div className="w-full">
                                <div
                                    ref={printRef}
                                    className="mx-auto w-full max-w-[210mm] bg-white"
                                >
                                    <AgreementPrintContent agreement={agreement} />
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}