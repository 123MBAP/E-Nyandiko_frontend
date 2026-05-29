import { useEffect, useRef, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
    Document,
    Page,
    Text,
    View,
    Image,
    StyleSheet
} from '@react-pdf/renderer';
import * as agreementApi from '../api/agreementApi';
import { formatApiError } from '../utils/formatters';
import { useAuth } from '../hooks/useAuth';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import { Button } from '@/components/ui/button';
import enyandikoLogo from '@/images/E-Nyandiko.png';
import AgreementPrintContent from '@/components/AgreementPrintContent';
import { detectIOS } from '@/utils/pdfExport';

// ─── PDF styles (Enhanced for government portal) ────────────────────────────

const styles = StyleSheet.create({
    page: {
        fontFamily: 'Helvetica',
        fontSize: 10,
        padding: 48,
        color: '#1f2937',
        backgroundColor: '#ffffff'
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
        borderBottom: '2pt solid #2563eb',
        paddingBottom: 12
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center'
    },
    brandLogo: {
        width: 44,
        height: 44,
        marginRight: 12
    },
    headerTitles: {
        flexDirection: 'column'
    },
    header: {
        marginBottom: 24,
        borderBottom: '2pt solid #2563eb',
        paddingBottom: 16
    },
    title: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 20,
        color: '#1e3a8a',
        marginBottom: 6
    },
    subtitle: {
        fontSize: 9,
        color: '#6b7280'
    },
    intro: {
        marginTop: 10,
        fontSize: 9,
        color: '#374151',
        lineHeight: 1.35
    },
    section: {
        marginTop: 18,
        marginBottom: 12
    },
    sectionTitle: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 12,
        color: '#1e3a8a',
        borderBottom: '1pt solid #e5e7eb',
        paddingBottom: 6,
        marginBottom: 12,
        marginTop: 4
    },
    row: {
        flexDirection: 'row',
        marginBottom: 6,
        alignItems: 'flex-start'
    },
    label: {
        fontFamily: 'Helvetica-Bold',
        width: 130,
        color: '#4b5563',
        fontSize: 9
    },
    value: {
        flex: 1,
        color: '#1f2937',
        fontSize: 9
    },
    subGroup: {
        marginTop: 10,
        marginBottom: 6,
        fontFamily: 'Helvetica-Bold',
        fontSize: 10,
        color: '#374151'
    },
    badge: {
        backgroundColor: '#eff6ff',
        padding: '4pt 8pt',
        borderRadius: 4,
        marginBottom: 12,
        flexDirection: 'row',
        alignItems: 'center'
    },
    badgeText: {
        fontSize: 8,
        color: '#1e40af',
        fontFamily: 'Helvetica-Bold'
    },
    imageGroup: {
        marginTop: 10
    },
    imageGroupTitle: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 10,
        color: '#374151',
        marginBottom: 6
    },
    imageGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap'
    },
    imageThumb: {
        width: 140,
        height: 105,
        marginRight: 8,
        marginBottom: 8,
        borderRadius: 6
    },
    portraitThumb: {
        width: 110,
        height: 140,
        borderRadius: 6
    },
    footer: {
        position: 'absolute',
        bottom: 32,
        left: 48,
        right: 48,
        borderTop: '1pt solid #e5e7eb',
        paddingTop: 12,
        fontSize: 8,
        color: '#9ca3af',
        textAlign: 'center'
    },
    qrPlaceholder: {
        marginTop: 16,
        alignItems: 'center'
    }
});

// ─── Helper ───────────────────────────────────────────────────────────────────

function safeJsonParse(text) {
    if (!text || typeof text !== 'string') return null;
    try { return JSON.parse(text); } catch { return null; }
}

function KV({ label, value }) {
    return (
        <View style={styles.row}>
            <Text style={styles.label}>{label}:</Text>
            <Text style={styles.value}>{value || '-'}</Text>
        </View>
    );
}

function safeString(value) {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'string') return value;
    try {
        return JSON.stringify(value);
    } catch {
        return String(value);
    }
}

function ImageGrid({ title, urls, variant = 'landscape' }) {
    const list = Array.isArray(urls) ? urls.filter(Boolean) : [];
    if (list.length === 0) return null;

    return (
        <View style={styles.imageGroup}>
            <Text style={styles.imageGroupTitle}>{title}</Text>
            <View style={styles.imageGrid}>
                {list.slice(0, 6).map((url, idx) => (
                    <Image
                        key={`${title}-${idx}`}
                        src={url}
                        style={variant === 'portrait' ? styles.portraitThumb : styles.imageThumb}
                    />
                ))}
            </View>
        </View>
    );
}

// ─── PDF Document component (Enhanced) ───────────────────────────────────────

export function AgreementDocument({ agreement }) {
    const sellerUser = agreement.seller?.user;
    const buyerUser = agreement.buyer?.user;
    const device = agreement.deviceDetails || agreement.device;
    const termsObj = safeJsonParse(agreement.terms);

    const seller = agreement.seller;
    const transactionType = termsObj?.transactionType || '-';
    const docTitle = `Agreement for ${device?.deviceType?.name || 'Device'}${device?.title ? ` — ${device.title}` : ''}`;

    const buyerPhotoUrl = termsObj?.client?.photo?.url || null;
    const exchangeImages = (termsObj?.exchange?.clientPhone?.images || []).map((img) => img?.url).filter(Boolean);
    const deviceImages = (device?.images || []).map((img) => img?.url).filter(Boolean);
    const sellerLogoUrl = seller?.logoUrl || null;

    const createdAt = agreement.createdAt ? new Date(agreement.createdAt).toLocaleString() : '-';
    const acceptedAt = agreement.acceptedAt ? new Date(agreement.acceptedAt).toLocaleString() : '-';

    return (
        <Document title={`Agreement ${agreement.id}`} author="E-Nyandiko">
            <Page size="A4" style={styles.page}>
                {/* Header */}
                <View style={styles.headerRow}>
                    <View style={styles.headerLeft}>
                        <Image src={enyandikoLogo} style={styles.brandLogo} />
                        <View style={styles.headerTitles}>
                            <Text style={styles.title}>{docTitle}</Text>
                            <Text style={styles.subtitle}>Official agreement document • E-Nyandiko</Text>
                            <Text style={styles.subtitle}>Agreement ID: {agreement.id}</Text>
                        </View>
                    </View>
                </View>

                <Text style={styles.intro}>
                    This agreement is made between the Seller and the Buyer named below regarding the device described in this document.
                    Transaction type: {transactionType}.
                </Text>

                {/* Status Badge */}
                <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                        Status: {agreement.status} • Generated on {new Date().toLocaleDateString()}
                    </Text>
                </View>

                {/* Parties Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Parties to the Agreement</Text>
                    <Text style={styles.subGroup}>Seller Information</Text>
                    {sellerLogoUrl && (
                        <ImageGrid title="Seller Logo" urls={[sellerLogoUrl]} variant="portrait" />
                    )}
                    <KV label="Business name" value={seller?.businessName} />
                    <KV label="TIN" value={seller?.tinNumber} />
                    <KV label="Full name" value={sellerUser?.fullName} />
                    <KV label="Email" value={sellerUser?.email} />
                    <KV label="Phone" value={seller?.phone || sellerUser?.phone || '-'} />
                    <KV label="WhatsApp" value={seller?.whatsapp} />
                    <KV label="Location" value={seller?.location} />
                    <KV label="Floor" value={seller?.floor} />

                    <Text style={styles.subGroup}>Buyer Information</Text>
                    <KV label="Full name" value={buyerUser?.fullName} />
                    <KV label="Email" value={buyerUser?.email} />
                    <KV label="National ID" value={buyerUser?.nationalId} />
                    <KV label="Client code" value={buyerUser?.clientCode} />
                    {termsObj?.client?.location && (
                        <KV label="Location" value={termsObj.client.location} />
                    )}

                    {buyerPhotoUrl && (
                        <ImageGrid title="Buyer Photo" urls={[buyerPhotoUrl]} variant="portrait" />
                    )}
                </View>

                {/* Device Details Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Device Information</Text>
                    <KV label="Type" value={device?.deviceType?.name} />
                    <KV label="Title" value={device?.title || 'N/A'} />
                    {device?.fieldValues?.length > 0 && (
                        <>
                            <Text style={styles.subGroup}>Specifications</Text>
                            {device.fieldValues.map((fv, i) => {
                                const key = fv.deviceField?.label || fv.deviceField?.key || 'Field';
                                const val = typeof fv.value === 'object' ? JSON.stringify(fv.value) : String(fv.value ?? '-');
                                return <KV key={i} label={key} value={val} />;
                            })}
                        </>
                    )}

                    <ImageGrid title="Device Photos" urls={deviceImages} />
                </View>

                {/* Agreement Terms Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Agreement Terms</Text>
                    <KV label="Total Amount" value={`${agreement.price} ${agreement.currency}`} />
                    <KV label="Date Created" value={createdAt} />
                    <KV label="Date Confirmed" value={acceptedAt} />
                </View>

                {/* Terms & Conditions Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Terms &amp; Conditions</Text>
                    {termsObj ? (
                        <>
                            <KV label="Transaction Type" value={termsObj.transactionType} />
                            {termsObj.price?.amount && (
                                <KV label="Amount (terms)" value={`${safeString(termsObj.price.amount)} ${safeString(termsObj.price.currency || agreement.currency)}`} />
                            )}
                            {termsObj.warranty && (
                                <>
                                    <KV label="Warranty Period" value={`${termsObj.warranty.months || '-'} months`} />
                                    {termsObj.warranty.details && <KV label="Warranty Details" value={termsObj.warranty.details} />}
                                </>
                            )}
                            {termsObj.conditions && <KV label="Special Conditions" value={String(termsObj.conditions)} />}
                            {termsObj.transactionType === 'BUY' && termsObj.topUpPlan && (
                                <KV label="Payment Plan" value={String(termsObj.topUpPlan)} />
                            )}

                            {termsObj.transactionType === 'EXCHANGE' && termsObj.exchange && (
                                <>
                                    <Text style={styles.subGroup}>Exchange Details</Text>
                                    {termsObj.exchange?.payer && <KV label="Paid by" value={safeString(termsObj.exchange.payer)} />}
                                    {termsObj.exchange?.topUpAmount !== undefined && <KV label="Extra amount" value={safeString(termsObj.exchange.topUpAmount)} />}
                                    {termsObj.exchange?.direction && <KV label="Direction" value={safeString(termsObj.exchange.direction)} />}

                                    {termsObj.exchange?.clientPhone?.fields && typeof termsObj.exchange.clientPhone.fields === 'object' && (
                                        <>
                                            <Text style={styles.subGroup}>Client Trade-In Device</Text>
                                            {Object.entries(termsObj.exchange.clientPhone.fields).map(([k, v]) => (
                                                <KV key={k} label={k} value={safeString(v)} />
                                            ))}
                                        </>
                                    )}

                                    <ImageGrid title="Trade-In Device Photos" urls={exchangeImages} />
                                </>
                            )}
                        </>
                    ) : (
                        <Text style={styles.value}>{String(agreement.terms || 'No additional terms specified')}</Text>
                    )}
                </View>

                {/* Footer */}
                <Text style={styles.footer}>
                    This is a legally binding agreement between the parties identified above.
                    Generated by E-Nyandiko on {new Date().toLocaleDateString()}
                </Text>
            </Page>
        </Document>
    );
}

// ─── PDF Controls component ───────────────────────────────────────────────────

function PdfControls({ agreementId, docToken }) {
    const [action, setAction] = useState(null);
    const [iosHint, setIosHint] = useState('');
    const isIOS = detectIOS();

    const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

    const handleAction = (type) => {
        if (action) return;
        if (!agreementId) return;
        if (!docToken) {
            setIosHint('Preparing PDF… please try again in a moment.');
            return;
        }

        setAction(type);
        setIosHint('');

        try {
            const qs = new URLSearchParams();
            qs.set('token', docToken);
            if (type === 'SAVE') qs.set('download', '1');

            const url = `${API_BASE}/agreements/${encodeURIComponent(agreementId)}/document?${qs.toString()}`;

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
            <div className="pdf-controls flex flex-wrap gap-3">
                <Button
                    onClick={() => handleAction('OPEN')}
                    disabled={!!action}
                    loading={action === 'OPEN'}
                    loadingText="Opening..."
                >
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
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

// ─── Main Page Component ─────────────────────────────────────────────────────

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

    if (loading) {
        return <LoadingLogo fullScreen label="Loading agreement..." />;
    }

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header Section */}
                <div className="mb-8">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-3 mb-2">
                                <div className="bg-blue-100 rounded-lg p-2">
                                    <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                </div>
                                <div>
                                    <h1 className="text-3xl font-bold text-gray-900">Agreement Document</h1>
                                    {agreement?.id && (
                                        <p className="mt-1 text-sm text-gray-500">
                                            Agreement ID: <code className="bg-gray-100 px-2 py-0.5 rounded">{agreement.id}</code>
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-3 items-center">
                            {isBuyer && isPending && (
                                <Button
                                    onClick={handleConfirm}
                                    loading={confirming}
                                    className="bg-purple-600 hover:bg-purple-700 text-white shadow-sm focus:ring-purple-500 border-transparent shadow-purple-500/30 font-medium"
                                >
                                    Approve Agreement
                                </Button>
                            )}
                            {agreement && <PdfControls agreementId={agreement.id} docToken={docToken} />}
                            <Link
                                to="/agreements"
                                className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                            >
                                <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                                </svg>
                                Back
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Error Display */}
                {error && (
                    <ErrorAlert className="mb-6" message={error} />
                )}

                {/* PDF Viewer or Mobile Info */}
                {!loading && !error && agreement && (
                    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                        <div className="p-4 sm:p-6 overflow-auto">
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