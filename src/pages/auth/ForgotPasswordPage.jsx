import { useMemo, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { forgotPassword, verifyResetToken } from '../../api/authApi';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import logo from '../../images/E-Nyandiko.png';
import { Button } from '@/components/ui/button';
import ErrorAlert from '@/components/ErrorAlert';
import { useCooldown } from '@/hooks/useCooldown';

export default function ForgotPasswordPage() {
    const { t } = useTranslation();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const initialEmail = useMemo(() => searchParams.get('email') || '', [searchParams]);

    const [email, setEmail] = useState(initialEmail);
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState(null);
    const [verifying, setVerifying] = useState(false);
    const [verifyError, setVerifyError] = useState(null);
    const [resendStatus, setResendStatus] = useState(null);
    const cooldown = useCooldown();

    async function onSubmit(e) {
        if (e) e.preventDefault();
        if (loading || (success && cooldown.isCoolingDown)) return;

        const isResend = success;
        setError(null);
        setVerifyError(null);
        setResendStatus(null);
        setLoading(true);

        try {
            await forgotPassword(email.trim());
            setSuccess(true);
            cooldown.start(60);
            if (isResend) {
                setCode('');
                setResendStatus(t('forgotPassword.resent', 'A new code has been sent. Check your inbox and spam folder.'));
            }
        } catch (err) {
            const msg = err.message || 'Failed to send reset code';
            if (isResend) setVerifyError(msg);
            else setError(msg);
        } finally {
            setLoading(false);
        }
    }

    async function onVerifyCode(e) {
        if (e) e.preventDefault();
        setVerifyError(null);
        setVerifying(true);

        try {
            await verifyResetToken(code, email);
            navigate(`/reset-password?email=${encodeURIComponent(email)}&token=${encodeURIComponent(code)}`);
        } catch (err) {
            setVerifyError(err.message || 'Verification failed. Please check the code.');
        } finally {
            setVerifying(false);
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 relative">
            <div className="absolute top-6 right-6">
                <LanguageSwitcher />
            </div>
            
            <div className="w-full max-w-[450px]">
                {/* Reset Password Card - Compact with Sharp Borders */}
                <div className="bg-white rounded-none shadow-sm border border-gray-200 p-5">
                    {/* Logo and Header - Compact */}
                    <div className="text-center mb-6">
                        <div className="flex justify-center mb-2">
                            <img src={logo} alt="E-Nyandiko" className="h-12 w-auto" />
                        </div>
                        <h1 className="text-2xl font-bold text-gray-900">E-Nyandiko</h1>
                        <h2 className="text-lg font-semibold text-gray-900">{t('forgotPassword.title', 'Reset your password')}</h2>
                        <p className="mt-0.5 text-xs text-gray-500">
                            {t('forgotPassword.subtitleCode', "We'll send you a 6-digit code to reset your password")}
                        </p>
                    </div>

                    {success ? (
                        <form className="space-y-3.5 text-center" onSubmit={onVerifyCode}>
                            <div className="inline-flex items-center justify-center w-12 h-12 bg-green-100 rounded-none mb-2">
                                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <h2 className="text-lg font-semibold text-gray-900 mb-1">
                                {t('forgotPassword.checkEmail', 'Check your email')}
                            </h2>
                            <p className="text-xs text-gray-500 mb-4 font-normal">
                                {t('forgotPassword.successMessageCode', "We've sent a 6-digit password reset code to")} <strong>{email}</strong>.
                            </p>

                            <div className="text-left">
                                <label htmlFor="code" className="block text-xs font-medium text-gray-700 mb-1 text-center">
                                    {t('forgotPassword.codeLabel', 'Enter 6-digit code')}
                                </label>
                                <input
                                    id="code"
                                    type="text"
                                    maxLength={6}
                                    value={code}
                                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors text-center text-xl font-bold tracking-[0.5em]"
                                    placeholder="000000"
                                    required
                                />
                            </div>

                            {verifyError && (
                                <div className="pt-1 text-left">
                                    <ErrorAlert message={verifyError} />
                                </div>
                            )}

                            {resendStatus && (
                                <div className="bg-green-50 border border-green-200 p-2.5 rounded-none text-center">
                                    <p className="text-xs font-medium text-green-800">{resendStatus}</p>
                                </div>
                            )}

                            <Button
                                type="submit"
                                fullWidth
                                loading={verifying}
                                loadingText={t('forgotPassword.verifyingCode', 'Verifying code...')}
                                disabled={code.length !== 6 || loading}
                                className="rounded-none text-sm py-1.5"
                            >
                                {t('forgotPassword.verifyCodeBtn', 'Verify Code')}
                            </Button>

                            <p className="text-center text-xs text-gray-500 pt-1">
                                <button
                                    type="button"
                                    onClick={() => onSubmit()}
                                    disabled={loading || cooldown.isCoolingDown}
                                    className="inline-flex items-center gap-1.5 font-medium text-gray-900 hover:text-gray-600 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors cursor-pointer"
                                >
                                    {loading && <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />}
                                    {loading
                                        ? t('forgotPassword.resending', 'Sending new code...')
                                        : cooldown.isCoolingDown
                                            ? t('forgotPassword.resendIn', 'Resend code in {{seconds}}s', { seconds: cooldown.secondsLeft })
                                            : t('forgotPassword.resendBtn', "Didn't get the code? Resend")}
                                </button>
                                {' · '}
                                <Link
                                    to="/login"
                                    className="font-medium text-gray-900 hover:text-gray-600 transition-colors"
                                >
                                    {t('forgotPassword.backToLogin', 'Back to login')}
                                </Link>
                            </p>
                        </form>
                    ) : (
                        <form className="space-y-3.5" onSubmit={onSubmit}>
                            <div>
                                <label htmlFor="email" className="block text-xs font-medium text-gray-700 mb-1">
                                    {t('forgotPassword.emailLabel', 'Email Address')}
                                </label>
                                <input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors"
                                    placeholder={t('forgotPassword.emailPlaceholder', 'you@example.com')}
                                    required
                                />
                            </div>

                            {error && (
                                <div className="pt-1">
                                    <ErrorAlert message={error} />
                                </div>
                            )}

                            <Button
                                type="submit"
                                fullWidth
                                loading={loading}
                                loadingText={t('forgotPassword.sendingCode', 'Sending code...')}
                                className="rounded-none text-sm py-1.5"
                            >
                                {t('forgotPassword.submitCode', 'Send reset code')}
                            </Button>

                            <p className="text-center text-xs text-gray-500 pt-1">
                                <Link
                                    to="/login"
                                    className="font-medium text-gray-900 hover:text-gray-600 transition-colors"
                                >
                                    {t('forgotPassword.backToLogin', 'Back to login')}
                                </Link>
                            </p>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
