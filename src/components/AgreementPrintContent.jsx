import enyandikoLogo from '@/images/E-Nyandiko.png';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

function safeJsonParse(text) {
    if (!text || typeof text !== 'string') return null;
    try { return JSON.parse(text); } catch { return null; }
}

function safeString(value) {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'string') return value;
    try { return JSON.stringify(value); } catch { return String(value); }
}

function Img({ src, alt, className }) {
    if (!src) return null;
    return (
        <img
            src={src}
            alt={alt}
            crossOrigin="anonymous"
            referrerPolicy="no-referrer"
            className={className}
        />
    );
}

/** Numbered section heading */
function Section({ number, title }) {
    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            marginBottom: '14px',
            paddingBottom: '8px',
            borderBottom: '0.5px solid #e0ddd6',
        }}>
            <div style={{
                width: '24px', height: '24px', minWidth: '24px',
                background: '#0f2444', borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '11px', fontWeight: '500', color: '#c9a227',
            }}>{number}</div>
            <div style={{
                fontSize: '11px', fontWeight: '600', color: '#0f2444',
                textTransform: 'uppercase', letterSpacing: '0.08em',
            }}>{title}</div>
        </div>
    );
}

/** Two-column label/value row inside a terms table */
function TermRow({ label, children, highlight }) {
    return (
        <div style={{
            display: 'grid',
            gridTemplateColumns: '160px 1fr',
            gap: '12px',
            padding: '9px 16px',
            borderBottom: '0.5px solid #e0ddd6',
            fontSize: '11px',
            alignItems: 'center',
            background: highlight ? '#fafaf8' : 'transparent',
        }}>
            <div style={{ color: '#666', fontWeight: '400' }}>{label}</div>
            <div style={{ color: '#1a1a1a', fontWeight: '500' }}>{children}</div>
        </div>
    );
}

/** Photo placeholder when no image URL is present */
function PhotoPlaceholder({ label }) {
    return (
        <div style={{
            width: '72px', height: '88px',
            background: '#f0efe9',
            border: '0.5px solid #d8d5cc',
            borderRadius: '4px',
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            gap: '4px', marginTop: '10px',
        }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#999" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
            </svg>
            <span style={{ fontSize: '9px', color: '#999', textAlign: 'center', lineHeight: 1.2 }}>{label}</span>
        </div>
    );
}

function useIsMobilePdfLayout() {
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const mediaQuery = window.matchMedia('(max-width: 767px)');
        const update = () => setIsMobile(mediaQuery.matches);

        update();
        if (typeof mediaQuery.addEventListener === 'function') {
            mediaQuery.addEventListener('change', update);
            return () => mediaQuery.removeEventListener('change', update);
        }

        mediaQuery.addListener(update);
        return () => mediaQuery.removeListener(update);
    }, []);

    return isMobile;
}

export default function AgreementPrintContent({ agreement }) {
    const { t, i18n } = useTranslation();
    const isMobile = useIsMobilePdfLayout();
    if (!agreement) return null;

    const device = agreement.deviceDetails || agreement.device;
    const termsObj = safeJsonParse(agreement.terms);
    const sellerUser = agreement.seller?.user;
    const buyerUser = agreement.buyer?.user;
    const transactionType = termsObj?.transactionType || '-';

    const isBuyTransaction = transactionType === 'BUY';

    const sellerCardTitle = isBuyTransaction
        ? (termsObj?.client?.fullName || buyerUser?.fullName || '-')
        : (agreement.seller?.businessName || '-');

    const sellerCardPhoto = isBuyTransaction
        ? (termsObj?.client?.photo?.url || null)
        : (agreement.seller?.logoUrl || null);

    const sellerCardPhotoPlaceholder = isBuyTransaction
        ? t('pdf.buyerPhoto', 'Buyer photo')
        : t('pdf.sellerLogo', 'Seller logo');

    const sellerCardFields = isBuyTransaction
        ? [
            [t('pdf.fullName', 'Contact'), buyerUser?.fullName],
            [t('pdf.email', 'Email'), buyerUser?.email],
            [t('pdf.nationalId', 'National ID'), buyerUser?.nationalId],
            [t('pdf.clientCode', 'Client code'), buyerUser?.clientCode],
            [t('pdf.location', 'Location'), termsObj?.client?.location],
          ]
        : [
            [t('pdf.tin', 'TIN'), agreement.seller?.tinNumber],
            [t('pdf.fullName', 'Contact'), sellerUser?.fullName],
            [t('pdf.email', 'Email'), sellerUser?.email],
            [t('pdf.phone', 'Phone'), agreement.seller?.phone || sellerUser?.phone],
            [t('pdf.whatsapp', 'WhatsApp'), agreement.seller?.whatsapp],
            [t('pdf.location', 'Location'), agreement.seller?.location],
            [t('pdf.floor', 'Floor'), agreement.seller?.floor],
          ];

    const buyerCardTitle = isBuyTransaction
        ? (agreement.seller?.businessName || sellerUser?.fullName || '-')
        : (buyerUser?.fullName || '-');

    const buyerCardPhoto = isBuyTransaction
        ? (agreement.seller?.logoUrl || null)
        : (termsObj?.client?.photo?.url || null);

    const buyerCardPhotoPlaceholder = isBuyTransaction
        ? t('pdf.sellerLogo', 'Seller logo')
        : t('pdf.buyerPhoto', 'Buyer photo');

    const buyerCardFields = isBuyTransaction
        ? [
            [t('pdf.tin', 'TIN'), agreement.seller?.tinNumber],
            [t('pdf.fullName', 'Contact'), sellerUser?.fullName],
            [t('pdf.email', 'Email'), sellerUser?.email],
            [t('pdf.phone', 'Phone'), agreement.seller?.phone || sellerUser?.phone],
            [t('pdf.whatsapp', 'WhatsApp'), agreement.seller?.whatsapp],
            [t('pdf.location', 'Location'), agreement.seller?.location],
            [t('pdf.floor', 'Floor'), agreement.seller?.floor],
          ]
        : [
            [t('pdf.email', 'Email'), buyerUser?.email],
            [t('pdf.nationalId', 'National ID'), buyerUser?.nationalId],
            [t('pdf.clientCode', 'Client code'), buyerUser?.clientCode],
            [t('pdf.location', 'Location'), termsObj?.client?.location],
          ];

    const sellerSignatureName = isBuyTransaction
        ? (termsObj?.client?.fullName || buyerUser?.fullName || '-')
        : (agreement.seller?.businessName || sellerUser?.fullName || '-');

    const buyerSignatureName = isBuyTransaction
        ? (agreement.seller?.businessName || sellerUser?.fullName || '-')
        : (buyerUser?.fullName || '-');

    const showSellerStamp = !isBuyTransaction;

    const locale = i18n.language === 'rw' ? 'rw-RW' : 'en-US';
    const createdAt = agreement.createdAt ? new Date(agreement.createdAt).toLocaleString(locale) : '-';
    const acceptedAt = agreement.acceptedAt ? new Date(agreement.acceptedAt).toLocaleString(locale) : '-';

    const buyerPhotoUrl = termsObj?.client?.photo?.url || null;
    const exchangeImages = (termsObj?.exchange?.clientPhone?.images || []).map((img) => img?.url).filter(Boolean);
    const deviceImages = (device?.images || []).map((img) => img?.url).filter(Boolean);
    const sellerLogoUrl = agreement.seller?.logoUrl || null;

    const deviceLabel = `${device?.deviceType?.name || t('pdf.type', 'Device')}${device?.title ? ` — ${device.title}` : ''}`;
    const docTitle = `${t('pdf.agreementFor', 'Agreement for')} ${deviceLabel}`;

    const statusColor = agreement.status === 'ACCEPTED' || agreement.status === 'COMPLETED'
        ? { bg: '#eaf3de', border: '#97c459', text: '#3b6d11', dot: '#639922' }
        : { bg: '#faeeda', border: '#efaa27', text: '#854f0b', dot: '#ba7517' };

    return (
        <div style={{ fontFamily: "'DM Sans', 'Segoe UI', sans-serif", background: '#fff', color: '#1a1a1a' }}>

            {/* ── HEADER ── */}
            <div style={{
                background: '#ffffff',
                borderBottom: '0.5px solid #e0ddd6',
                padding: '28px 36px 22px',
                position: 'relative',
            }}>
                {/* Gold accent stripe */}
                <div style={{
                    position: 'absolute', bottom: 0, left: 0, right: 0, height: '3px',
                    background: 'linear-gradient(90deg, #c9a227 0%, #e6c35a 50%, #c9a227 100%)',
                }} />

                {/* Top row: brand + status */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                        <img
                            src={enyandikoLogo}
                            alt="E-Nyandiko"
                            style={{ width: '72px', height: '72px', objectFit: 'contain' }}
                        />
                        <div>
                            <div style={{ fontSize: '18px', fontWeight: '800', color: '#0f2444', letterSpacing: '0.12em', textTransform: 'uppercase', lineHeight: 1.05 }}>
                                E-Nyandiko
                            </div>
                            <div style={{ fontSize: '12px', color: '#374151', marginTop: '3px', fontWeight: '600' }}>
                                {t('pdf.officialDoc', 'Official Agreement Document')}
                            </div>
                        </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                        <div style={{
                            background: 'rgba(201,162,39,0.15)',
                            border: '0.5px solid rgba(201,162,39,0.4)',
                            borderRadius: '4px',
                            padding: '3px 10px',
                            fontSize: '10px', fontWeight: '600',
                            color: '#854f0b', letterSpacing: '0.06em',
                        }}>
                            {transactionType === 'EXCHANGE'
                                ? t('pdf.exchangeAgreement', 'EXCHANGE AGREEMENT')
                                : t('pdf.saleAgreement', 'SALE AGREEMENT')}
                        </div>
                        <div style={{
                            display: 'inline-flex', alignItems: 'center', gap: '5px',
                            background: statusColor.bg,
                            border: `0.5px solid ${statusColor.border}`,
                            borderRadius: '100px',
                            padding: '3px 10px',
                            fontSize: '10px', fontWeight: '500',
                            color: statusColor.text,
                        }}>
                            <span style={{ width: '6px', height: '6px', background: statusColor.dot, borderRadius: '50%', display: 'inline-block' }} />
                            {agreement.status || '-'}
                        </div>
                    </div>
                </div>

                {/* Document title */}
                <div style={{ fontFamily: "'Georgia', 'Times New Roman', serif", fontSize: '22px', fontWeight: '400', color: '#0f2444', lineHeight: 1.25, marginBottom: '4px' }}>
                    {docTitle}
                </div>

                {/* Meta row */}
                <div style={{
                    display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '14px', marginTop: '18px', paddingTop: '16px',
                    borderTop: '0.5px solid #e0ddd6',
                }}>
                    {[
                        { label: t('pdf.agreementId', 'Agreement ID'), value: agreement.id },
                        { label: t('pdf.dateCreated', 'Date Created'), value: createdAt },
                        { label: t('pdf.dateConfirmed', 'Date Confirmed'), value: acceptedAt },
                    ].map(({ label, value }) => (
                        <div key={label}>
                            <div style={{ fontSize: '9px', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '3px' }}>{label}</div>
                            <div style={{ fontSize: '11px', color: '#1a1a1a', fontWeight: '500' }}>{value}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* ── BODY ── */}
            <div style={{ padding: '28px 36px', position: 'relative' }}>

                {/* Watermark */}
                <div style={{
                    position: 'absolute', top: '50%', left: '50%',
                    transform: 'translate(-50%, -50%) rotate(-30deg)',
                    fontFamily: "'Georgia', serif", fontSize: '72px', fontWeight: '700',
                    color: 'rgba(15,36,68,0.04)', pointerEvents: 'none', whiteSpace: 'nowrap', zIndex: 0,
                }}>E-NYANDIKO</div>

                {/* Recital */}
                <div style={{
                    background: '#fafaf8',
                    borderLeft: '3px solid #c9a227',
                    padding: '12px 16px',
                    borderRadius: '0 6px 6px 0',
                    marginBottom: '26px',
                    position: 'relative', zIndex: 1,
                }}>
                    <p style={{ fontFamily: "'Georgia', 'Times New Roman', serif", fontSize: '12px', color: '#444', lineHeight: 1.75, fontStyle: 'italic', margin: 0 }}>
                        {t('pdf.intro', 'This agreement is entered into between the')} <strong style={{ fontStyle: 'normal', color: '#1a1a1a' }}>{t('pdf.seller', 'Seller')}</strong> {t('pdf.and', 'and')} <strong style={{ fontStyle: 'normal', color: '#1a1a1a' }}>{t('pdf.buyer', 'Buyer')}</strong> {t('pdf.introRest', 'identified herein, and constitutes a legally binding contract for the device described below.')}
                        {' '}{t('pdf.transactionType', 'Transaction type:')} <strong style={{ fontStyle: 'normal', color: '#1a1a1a' }}>{transactionType}</strong>.
                    </p>
                </div>

                {/* ── SECTION 1: PARTIES ── */}
                <div style={{ marginBottom: '26px', position: 'relative', zIndex: 1 }}>
                    <Section number="1" title={t('pdf.parties', 'Parties to the Agreement')} />

                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '16px' }}>

                        {/* Seller card */}
                        <div style={{
                            background: '#fafaf8',
                            border: '0.5px solid #d8d5cc',
                            borderRadius: '8px',
                            overflow: 'hidden',
                        }}>
                            <div style={{ height: '3px', background: '#0f2444' }} />
                            <div style={{ padding: '14px 16px' }}>
                                <div style={{ fontSize: '9px', fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
                                    {t('pdf.sellerInfo', 'Seller / Vendor')}
                                </div>
                                <div style={{ fontFamily: "'Georgia', serif", fontSize: '15px', fontWeight: '400', color: '#1a1a1a', marginBottom: '10px', lineHeight: 1.2 }}>
                                    {sellerCardTitle}
                                </div>

                                {sellerCardPhoto
                                    ? <Img src={sellerCardPhoto} alt="Seller Photo" style={{ width: '72px', height: '88px', objectFit: 'cover', borderRadius: '4px', border: '0.5px solid #d8d5cc', marginBottom: '10px' }} />
                                    : <PhotoPlaceholder label={sellerCardPhotoPlaceholder} />
                                }

                                <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                    {sellerCardFields.map(([label, value]) => value ? (
                                        <div key={label} style={{ display: 'grid', gridTemplateColumns: '72px 1fr', gap: '6px', fontSize: '11px' }}>
                                            <span style={{ color: '#888' }}>{label}</span>
                                            <span style={{ color: '#1a1a1a', fontWeight: '500', wordBreak: 'break-word' }}>{value}</span>
                                        </div>
                                    ) : null)}
                                </div>
                            </div>
                        </div>

                        {/* Buyer card */}
                        <div style={{
                            background: '#fafaf8',
                            border: '0.5px solid #d8d5cc',
                            borderRadius: '8px',
                            overflow: 'hidden',
                        }}>
                            <div style={{ height: '3px', background: '#c9a227' }} />
                            <div style={{ padding: '14px 16px' }}>
                                <div style={{ fontSize: '9px', fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
                                    {t('pdf.buyerInfo', 'Buyer / Client')}
                                </div>
                                <div style={{ fontFamily: "'Georgia', serif", fontSize: '15px', fontWeight: '400', color: '#1a1a1a', marginBottom: '10px', lineHeight: 1.2 }}>
                                    {buyerCardTitle}
                                </div>

                                {buyerCardPhoto
                                    ? <Img src={buyerCardPhoto} alt="Buyer Photo" style={{ width: '72px', height: '88px', objectFit: 'cover', borderRadius: '4px', border: '0.5px solid #d8d5cc', marginBottom: '10px' }} />
                                    : <PhotoPlaceholder label={buyerCardPhotoPlaceholder} />
                                }

                                <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                    {buyerCardFields.map(([label, value]) => value ? (
                                        <div key={label} style={{ display: 'grid', gridTemplateColumns: '72px 1fr', gap: '6px', fontSize: '11px' }}>
                                            <span style={{ color: '#888' }}>{label}</span>
                                            <span style={{ color: '#1a1a1a', fontWeight: '500', wordBreak: 'break-word' }}>{value}</span>
                                        </div>
                                    ) : null)}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── SECTION 2: DEVICE ── */}
                <div style={{ marginBottom: '26px', position: 'relative', zIndex: 1 }}>
                    <Section number="2" title={t('pdf.deviceInfo', 'Device Information')} />

                    <div style={{ border: '0.5px solid #d8d5cc', borderRadius: '8px', overflow: 'hidden' }}>
                        <TermRow label={t('pdf.type', 'Type')} highlight>{device?.deviceType?.name || '-'}</TermRow>
                        <TermRow label={t('pdf.title', 'Title / Model')}>{device?.title || 'N/A'}</TermRow>

                        {Array.isArray(device?.fieldValues) && device.fieldValues.map((fv, i) => {
                            const key = fv.deviceField?.label || fv.deviceField?.key || 'Field';
                            const val = typeof fv.value === 'object' ? JSON.stringify(fv.value) : String(fv.value ?? '-');
                            return <TermRow key={i} label={key} highlight={i % 2 === 0}>{val}</TermRow>;
                        })}
                    </div>

                    {deviceImages.length > 0 && (
                        <div style={{ marginTop: '12px' }}>
                            <div style={{ fontSize: '10px', fontWeight: '600', color: '#555', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                {t('pdf.devicePhotos', 'Device Photos')}
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                                {deviceImages.slice(0, 6).map((url, idx) => (
                                    <Img key={`device-${idx}`} src={url} alt={`Device ${idx + 1}`}
                                        style={{ width: '100%', height: '90px', objectFit: 'cover', borderRadius: '4px', border: '0.5px solid #d8d5cc' }}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* ── SECTION 3: FINANCIAL TERMS ── */}
                <div style={{ marginBottom: '26px', position: 'relative', zIndex: 1 }}>
                    <Section number="3" title={t('pdf.agreementTerms', 'Financial Terms')} />

                    <div style={{ border: '0.5px solid #d8d5cc', borderRadius: '8px', overflow: 'hidden' }}>
                        {/* Amount highlight */}
                        <div style={{
                            display: 'grid', gridTemplateColumns: '160px 1fr',
                            gap: '12px', padding: '12px 16px',
                            borderBottom: '0.5px solid #d8d5cc',
                            alignItems: 'center',
                            background: '#fafaf8',
                        }}>
                            <div style={{ fontSize: '11px', color: '#666' }}>{t('pdf.totalAmount', 'Total Amount')}</div>
                            <div>
                                <span style={{ fontFamily: "'Georgia', serif", fontSize: '20px', fontWeight: '400', color: '#0f2444' }}>
                                    {agreement.price}
                                </span>
                                {' '}
                                <span style={{ fontSize: '12px', color: '#888' }}>{agreement.currency}</span>
                            </div>
                        </div>
                        <TermRow label={t('pdf.dateCreated', 'Date Created')}>{createdAt}</TermRow>
                        <TermRow label={t('pdf.dateConfirmed', 'Date Confirmed')} highlight>{acceptedAt}</TermRow>
                    </div>
                </div>

                {/* ── SECTION 4: TERMS & CONDITIONS ── */}
                <div style={{ marginBottom: '26px', position: 'relative', zIndex: 1 }}>
                    <Section number="4" title={t('pdf.termsConditions', 'Terms & Conditions')} />

                            {termsObj ? (
                        <div style={{ border: '0.5px solid #d8d5cc', borderRadius: '8px', overflow: 'hidden' }}>
                            <TermRow label={t('pdf.transactionType', 'Transaction Type')} highlight>{termsObj.transactionType}</TermRow>

                            {termsObj.price?.amount && (
                                <TermRow label={t('pdf.amountTerms', 'Amount (terms)')}>
                                    {`${safeString(termsObj.price.amount)} ${safeString(termsObj.price.currency || agreement.currency)}`}
                                </TermRow>
                            )}

                                    {termsObj.warranty && (
                                        <>
                                            <TermRow label={t('pdf.warrantyPeriod', 'Warranty Period')} highlight>
                                                {`${termsObj.warranty.months || '-'} ${t('pdf.months', 'months')}`}
                                            </TermRow>
                                            {termsObj.warranty.details && (
                                                isMobile ? (
                                                    <div style={{ padding: '9px 16px', borderBottom: '0.5px solid #e0ddd6', fontSize: '11px', background: '#fafaf8' }}>
                                                        <div style={{ color: '#666', fontWeight: '400', marginBottom: '4px' }}>{t('pdf.warrantyDetails', 'Warranty Details')}</div>
                                                        <div style={{ color: '#1a1a1a', fontWeight: '500', wordBreak: 'break-word', lineHeight: 1.45 }}>{termsObj.warranty.details}</div>
                                                    </div>
                                                ) : (
                                                    <TermRow label={t('pdf.warrantyDetails', 'Warranty Details')}>{termsObj.warranty.details}</TermRow>
                                                )
                                            )}
                                        </>
                                    )}

                            {termsObj.conditions && (
                                        isMobile ? (
                                            <div style={{ padding: '9px 16px', borderBottom: '0.5px solid #e0ddd6', fontSize: '11px' }}>
                                                <div style={{ color: '#666', fontWeight: '400', marginBottom: '4px' }}>{t('pdf.specialConditions', 'Special Conditions')}</div>
                                                <div style={{ color: '#1a1a1a', fontWeight: '500', wordBreak: 'break-word', lineHeight: 1.45 }}>{String(termsObj.conditions)}</div>
                                            </div>
                                        ) : (
                                            <TermRow label={t('pdf.specialConditions', 'Special Conditions')} highlight>{String(termsObj.conditions)}</TermRow>
                                        )
                            )}

                            {termsObj.transactionType === 'BUY' && termsObj.topUpPlan && (
                                <TermRow label={t('pdf.paymentMethodsAndExtraInfo', 'Payment methods and other additional information')}>{String(termsObj.topUpPlan)}</TermRow>
                            )}

                            {/* Exchange details */}
                            {termsObj.transactionType === 'EXCHANGE' && termsObj.exchange && (
                                <>
                                    <div style={{ padding: '10px 16px 6px', background: '#f5f3ee', borderTop: '0.5px solid #d8d5cc' }}>
                                        <div style={{ fontSize: '10px', fontWeight: '600', color: '#555', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                            {t('pdf.exchangeDetails', 'Exchange Details')}
                                        </div>
                                    </div>
                                    {termsObj.exchange?.payer && (
                                        <TermRow label={t('pdf.paidBy', 'Paid by')} highlight>{safeString(termsObj.exchange.payer)}</TermRow>
                                    )}
                                    {termsObj.exchange?.topUpAmount !== undefined && (
                                        <TermRow label={t('pdf.extraAmount', 'Extra amount')}>{safeString(termsObj.exchange.topUpAmount)}</TermRow>
                                    )}
                                    {termsObj.exchange?.direction && (
                                        <TermRow label={t('pdf.direction', 'Direction')} highlight>{safeString(termsObj.exchange.direction)}</TermRow>
                                    )}

                                    {termsObj.exchange?.clientPhone?.fields && typeof termsObj.exchange.clientPhone.fields === 'object' && (
                                        <>
                                            <div style={{ padding: '10px 16px 6px', background: '#f5f3ee', borderTop: '0.5px solid #d8d5cc' }}>
                                                <div style={{ fontSize: '10px', fontWeight: '600', color: '#555', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                                    {t('pdf.clientTradeIn', 'Client Trade-In Device')}
                                                </div>
                                            </div>
                                            {Object.entries(termsObj.exchange.clientPhone.fields).map(([k, v], i) => (
                                                <TermRow key={k} label={k} highlight={i % 2 === 0}>{safeString(v)}</TermRow>
                                            ))}
                                        </>
                                    )}
                                </>
                            )}
                        </div>
                    ) : (
                        <div style={{ fontSize: '11px', color: '#555', fontStyle: 'italic', padding: '10px 0' }}>
                            {String(agreement.terms || t('pdf.noTerms', 'No additional terms specified.'))}
                        </div>
                    )}

                    {/* Exchange trade-in photos */}
                    {exchangeImages.length > 0 && (
                        <div style={{ marginTop: '12px' }}>
                            <div style={{ fontSize: '10px', fontWeight: '600', color: '#555', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                {t('pdf.tradeInPhotos', 'Trade-In Device Photos')}
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                                {exchangeImages.slice(0, 6).map((url, idx) => (
                                    <Img key={`ex-${idx}`} src={url} alt={`Trade-in ${idx + 1}`}
                                        style={{ width: '100%', height: '90px', objectFit: 'cover', borderRadius: '4px', border: '0.5px solid #d8d5cc' }}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* ── SECTION 5: SIGNATURES ── */}
                <div style={{ marginBottom: '10px', position: 'relative', zIndex: 1 }}>
                    <Section number="5" title={t('pdf.signatures', 'Signatures & Acknowledgement')} />

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', marginTop: '8px' }}>

                        {/* Seller signature */}
                        <div>
                            <div style={{ height: '48px', borderBottom: '0.5px dashed #aaa', marginBottom: '10px' }} />
                            <div style={{ fontSize: '12px', fontWeight: '500', color: '#1a1a1a' }}>
                                {sellerSignatureName}
                            </div>
                            <div style={{ fontSize: '10px', color: '#888', marginTop: '2px' }}>
                                {t('pdf.sellerRole', 'Seller / Authorized Representative')}
                            </div>
                            <div style={{ fontSize: '10px', color: '#888', marginTop: '8px' }}>
                                {t('pdf.date', 'Date:')} {agreement.acceptedAt ? acceptedAt : '_______________'}
                            </div>
                            {/* Stamp circle */}
                            {showSellerStamp && (
                                <div style={{ marginTop: '12px' }}>
                                    <div style={{
                                        width: '64px', height: '64px',
                                        border: '1.5px solid rgba(15,36,68,0.18)',
                                        borderRadius: '50%',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: '8px', fontWeight: '500',
                                        color: 'rgba(15,36,68,0.25)',
                                        textTransform: 'uppercase', letterSpacing: '0.04em',
                                        textAlign: 'center', lineHeight: 1.4,
                                    }}>Official<br/>Stamp</div>
                                </div>
                            )}
                        </div>

                        {/* Buyer signature */}
                        <div>
                            <div style={{ height: '48px', borderBottom: '0.5px dashed #aaa', marginBottom: '10px' }} />
                            <div style={{ fontSize: '12px', fontWeight: '500', color: '#1a1a1a' }}>
                                {buyerSignatureName}
                            </div>
                            <div style={{ fontSize: '10px', color: '#888', marginTop: '2px' }}>
                                {t('pdf.buyerRole', 'Buyer / Client')}
                            </div>
                            <div style={{ fontSize: '10px', color: '#888', marginTop: '8px' }}>
                                {t('pdf.date', 'Date:')} {agreement.acceptedAt ? acceptedAt : '_______________'}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── FOOTER ── */}
            <div style={{
                background: '#fafaf8',
                borderTop: '0.5px solid #e0ddd6',
                padding: '14px 36px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '16px',
            }}>
                <div style={{ fontSize: '9px', color: '#999', lineHeight: 1.6, maxWidth: '420px' }}>
                    {t('pdf.bindingNote', 'This is a legally binding agreement between the parties identified above. Generated by the E-Nyandiko platform. Any disputes shall be resolved under applicable commercial law.')}
                </div>
                <div style={{ fontSize: '9px', color: '#bbb', textAlign: 'right', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                    {agreement.id}
                </div>
            </div>

        </div>
    );
}