import { useEffect, useState, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { verifyEmail } from '../../api/authApi';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import logo from '../../images/E-Nyandiko.png';
import { Button } from '@/components/ui/button';

export default function VerifyEmailPage() {
    const { t } = useTranslation();
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token');
    const [status, setStatus] = useState(() => (token ? 'verifying' : 'error')); // verifying, success, error
    const [error, setError] = useState(() => (token ? null : 'Verification token is missing'));
    const hasRequested = useRef(false);

    useEffect(() => {
        if (!token) return;

        if (hasRequested.current) return;
        hasRequested.current = true;

        async function doVerify() {
            try {
                await verifyEmail(token);
                setStatus('success');
            } catch (err) {
                setStatus('error');
                setError(err.message || 'Verification failed');
            }
        }

        doVerify();
    }, [token]);

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 relative">
            <div className="absolute top-6 right-6">
                <LanguageSwitcher />
            </div>

            <div className="w-full max-w-[450px]">
                <div className="bg-white rounded-none shadow-sm border border-gray-200 p-5 text-center">
                    <div className="flex justify-center mb-4">
                        <img src={logo} alt="E-Nyandiko" className="h-12 w-auto" />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900 mb-4">E-Nyandiko</h1>

                    {status === 'verifying' && (
                        <div className="py-4">
                            <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-gray-950 border-t-transparent mb-4"></div>
                            <h2 className="text-lg font-semibold text-gray-900 mb-1">
                                {t('verifyEmail.verifyingTitle', 'Verifying your email')}
                            </h2>
                            <p className="text-xs text-gray-500 font-normal">
                                {t('verifyEmail.verifyingDesc', 'Please wait while we confirm your email address...')}
                            </p>
                        </div>
                    )}

                    {status === 'success' && (
                        <div className="py-4">
                            <div className="inline-flex items-center justify-center w-12 h-12 bg-green-100 rounded-none mb-4">
                                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <h2 className="text-lg font-semibold text-gray-900 mb-1">
                                {t('verifyEmail.successTitle', 'Email Verified!')}
                            </h2>
                            <p className="text-xs text-gray-500 mb-6 font-normal">
                                {t('verifyEmail.successDesc', 'Thank you for verifying your email. Your account is now fully active.')}
                            </p>
                            <Link to="/login">
                                <Button fullWidth className="rounded-none text-sm py-1.5">
                                    {t('verifyEmail.continueToLogin', 'Continue to Login')}
                                </Button>
                            </Link>
                        </div>
                    )}

                    {status === 'error' && (
                        <div className="py-4">
                            <div className="inline-flex items-center justify-center w-12 h-12 bg-red-100 rounded-none mb-4">
                                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </div>
                            <h2 className="text-lg font-semibold text-gray-900 mb-1">
                                {t('verifyEmail.errorTitle', 'Verification Failed')}
                            </h2>
                            <p className="text-xs text-gray-500 mb-6 font-normal">
                                {error || t('verifyEmail.errorDesc', 'The verification link is invalid or has expired.')}
                            </p>
                            <Link to="/login">
                                <Button fullWidth variant="outline" className="rounded-none text-sm py-1.5">
                                    {t('verifyEmail.backToLogin', 'Back to Login')}
                                </Button>
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
