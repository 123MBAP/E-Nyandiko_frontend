import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import { Button } from '@/components/ui/button';
import * as agreementApi from '@/api/agreementApi';
import { formatApiError } from '@/utils/formatters';
import AgreementPrintContent from '@/components/AgreementPrintContent';
import { detectIOS } from '@/utils/pdfExport';

// ─── iOS-safe PDF view/save controls ─────────────────────────────────────────

function ApprovePdfControls({ agreement, approvalToken }) {
    const [action, setAction] = useState(null);
    const [iosHint, setIosHint] = useState('');
    const isIOS = detectIOS();

    const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

    const handleAction = (type) => {
        if (action) return;
        if (!agreement?.id) return;
        if (!approvalToken) return;

        setAction(type);
        setIosHint('');

        try {
            const qs = new URLSearchParams();
            qs.set('token', String(approvalToken));
            if (type === 'SAVE') qs.set('download', '1');
            const url = `${API_BASE}/agreements/${encodeURIComponent(agreement.id)}/document?${qs.toString()}`;

            if (isIOS) {
                window.location.href = url;
                if (type === 'SAVE') {
                    setIosHint('Tap the Share button (□↑) in Safari, then choose "Save to Files" to save the PDF.');
                }
            } else {
                if (type === 'OPEN') {
                    window.open(url, '_blank', 'noopener,noreferrer');
                } else {
                    const link = document.createElement('a');
                    link.href = url;
                    link.rel = 'noopener';
                    link.style.display = 'none';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                }
            }
        } catch {
            const msg = 'PDF download failed. Please try again.';
            setIosHint(msg);
            try { alert(msg); } catch { /* ignore */ }
        } finally {
            setTimeout(() => setAction(null), 1000);
        }
    };

    return (
        <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-3">
                <Button
                    variant="outline"
                    onClick={() => handleAction('OPEN')}
                    disabled={!!action}
                    loading={action === 'OPEN'}
                    loadingText="Opening..."
                >
                    <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    View PDF
                </Button>
                <Button
                    variant="outline"
                    onClick={() => handleAction('SAVE')}
                    disabled={!!action}
                    loading={action === 'SAVE'}
                    loadingText="Saving..."
                >
                    <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    {isIOS ? 'Save PDF' : 'Download PDF'}
                </Button>
            </div>
            {iosHint && (
                <p className="text-xs text-blue-600 bg-blue-50 rounded px-3 py-2 max-w-sm">{iosHint}</p>
            )}
        </div>
    );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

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
        // eslint-disable-next-line react-hooks/exhaustive-deps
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
                <LoadingLogo fullScreen />
            </div>
        );
    }

    const sellerName = agreement?.seller?.user?.fullName || 'Seller';
    const buyerName = agreement?.buyer?.user?.fullName || 'Client';

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="mb-6 flex items-start justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Agreement Approval</h1>
                        <p className="text-sm text-gray-600">Review the agreement and confirm it below.</p>
                        <p className="text-xs text-gray-500 mt-1">Agreement ID: {id}</p>
                    </div>
                    <Link to="/login" className="text-sm text-blue-600 hover:text-blue-700">
                        Login
                    </Link>
                </div>

                {error && (
                    <ErrorAlert className="mb-6" message={error} />
                )}

                {agreement && (
                    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden mb-6">
                        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div>
                                    <p className="text-sm font-semibold text-gray-900">{sellerName} → {buyerName}</p>
                                    <p className="text-xs text-gray-500">Status: {agreement.status || '-'}</p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        variant="success"
                                        loading={confirming}
                                        disabled={confirmed}
                                        onClick={onApprove}
                                    >
                                        {confirmed ? 'Approved' : 'Approve'}
                                    </Button>
                                    <ApprovePdfControls agreement={agreement} approvalToken={token} />
                                </div>
                            </div>
                        </div>
                        <div className="p-6">
                            <div className="overflow-auto">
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

                {!agreement && !error && (
                    <div className="text-sm text-gray-600">Agreement not available.</div>
                )}
            </div>
        </div>
    );
}
