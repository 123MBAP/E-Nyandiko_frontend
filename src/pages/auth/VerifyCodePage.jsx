import { useState, useEffect, useCallback, useRef } from 'react';
import { useCooldown } from '@/hooks/useCooldown';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import * as authApi from '../../api/authApi';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import logo from '../../images/E-Nyandiko.png';
import { Button } from '@/components/ui/button';
import ErrorAlert from '@/components/ErrorAlert';

export default function VerifyCodePage() {
    const { t } = useTranslation();
    const location = useLocation();
    const navigate = useNavigate();

    const [email] = useState(location.state?.email || '');
    const emailSent = location.state?.emailSent !== false;
    const autoResend = Boolean(location.state?.resend);
    const [code, setCode] = useState('');
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const [resendStatus, setResendStatus] = useState(null);
    const [warning, setWarning] = useState(
        emailSent ? null : t('verifyCode.notSent', "We couldn't send the verification email. Click \"Resend\" to try again.")
    );
    // A code was just sent on registration, so make the user wait before asking for another.
    const cooldown = useCooldown(emailSent && !autoResend ? 60 : 0);
    const startCooldown = cooldown.start;
    const autoResendDone = useRef(false);

    useEffect(() => {
        if (!email) {
            navigate('/login');
        }
    }, [email, navigate]);

    const handleResend = useCallback(async () => {
        setError(null);
        setWarning(null);
        setResending(true);
        setResendStatus(null);

        try {
            await authApi.resendVerification({ email });
            setCode('');
            setResendStatus(t('verifyCode.resent', 'A new code has been sent. Check your inbox and spam folder.'));
            startCooldown(60);
        } catch (err) {
            setError(err.message || 'Failed to resend code');
        } finally {
            setResending(false);
        }
    }, [email, t, startCooldown]);

    // Coming from login with an unverified account: send a fresh code automatically.
    useEffect(() => {
        if (!email || !autoResend || autoResendDone.current) return;
        autoResendDone.current = true;
        handleResend();
    }, [email, autoResend, handleResend]);

    async function onSubmit(e) {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            await authApi.verifyEmail(code, email);
            navigate('/login', { state: { email, message: t('verifyCode.success', 'Email verified successfully. You can now log in.') } });
        } catch (err) {
            setError(err.message || 'Verification failed. Please check the code.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 relative">
            <div className="absolute top-6 right-6">
                <LanguageSwitcher />
            </div>

            <div className="w-full max-w-[450px]">
                {/* Verify Code Card - Compact with Sharp Borders */}
                <div className="bg-white rounded-none shadow-sm border border-gray-200 p-5">
                    {/* Logo and Header - Compact */}
                    <div className="text-center mb-6">
                        <div className="flex justify-center mb-2">
                            <img src={logo} alt="E-Nyandiko" className="h-12 w-auto" />
                        </div>
                        <h1 className="text-2xl font-bold text-gray-900">E-Nyandiko</h1>
                        <h2 className="text-lg font-semibold text-gray-900">{t('verifyCode.title', 'Verify your email')}</h2>
                        <p className="mt-0.5 text-xs text-gray-500">
                            {t('verifyCode.subtitle1', "We've sent a 6-digit verification code to")} <br />
                            <span className="font-semibold text-gray-900">{email}</span>
                        </p>
                    </div>

                    <form className="space-y-3.5" onSubmit={onSubmit}>
                        <div>
                            <label htmlFor="code" className="block text-xs font-medium text-gray-700 mb-1 text-center">
                                {t('verifyCode.codeLabel', 'Enter 6-digit code')}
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

                        {error && (
                            <div className="pt-1">
                                <ErrorAlert message={error} />
                            </div>
                        )}

                        {warning && (
                            <div className="bg-amber-50 border border-amber-200 p-2.5 rounded-none text-center">
                                <p className="text-xs font-medium text-amber-800">{warning}</p>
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
                            loading={loading}
                            loadingText={t('verifyCode.verifying', 'Verifying...')}
                            disabled={code.length !== 6 || resending}
                            className="rounded-none text-sm py-1.5"
                        >
                            {t('verifyCode.submit', 'Verify Account')}
                        </Button>

                        <div className="text-center pt-1">
                            <button
                                type="button"
                                onClick={handleResend}
                                disabled={resending || loading || cooldown.isCoolingDown}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-900 hover:text-gray-600 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors"
                            >
                                {resending && <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />}
                                {resending
                                    ? t('verifyCode.resending', 'Sending new code...')
                                    : cooldown.isCoolingDown
                                        ? t('verifyCode.resendIn', 'Resend code in {{seconds}}s', { seconds: cooldown.secondsLeft })
                                        : t('verifyCode.resendBtn', "Didn't get the code? Resend")}
                            </button>
                        </div>
                    </form>
                </div>

                <p className="mt-6 text-center text-xs text-gray-500">
                    <Link to="/login" className="font-medium text-gray-900 hover:text-gray-600 transition-colors">
                        {t('verifyCode.backToLogin', 'Back to login')}
                    </Link>
                </p>
            </div>
        </div>
    );
}
