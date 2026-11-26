import { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { resetPassword } from '../../api/authApi';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import logo from '../../images/E-Nyandiko.png';
import { Button } from '@/components/ui/button';
import ErrorAlert from '@/components/ErrorAlert';

export default function ResetPasswordPage() {
    const { t } = useTranslation();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const queryEmail = searchParams.get('email') || '';
    const token = searchParams.get('token') || '';

    const [code, setCode] = useState(token);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(false);

    useEffect(() => {
        if (token) {
            setCode(token);
        }
    }, [token]);

    async function onSubmit(e) {
        e.preventDefault();
        setError(null);

        if (!code || code.length !== 6) {
            setError(t('resetPassword.codeInvalidError', 'Please enter a valid 6-digit reset code'));
            return;
        }

        if (password !== confirmPassword) {
            setError(t('resetPassword.passwordMismatchError', 'Passwords do not match'));
            return;
        }

        if (password.length < 8) {
            setError(t('resetPassword.passwordLengthError', 'Password must be at least 8 characters long'));
            return;
        }

        setLoading(true);

        try {
            await resetPassword(code, password, queryEmail);
            setSuccess(true);
            setTimeout(() => navigate('/login'), 3000);
        } catch (err) {
            setError(err.message || t('resetPassword.submitError', 'Failed to reset password. Please verify the code.'));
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
                {/* Reset Password Card - Compact with Sharp Borders */}
                <div className="bg-white rounded-none shadow-sm border border-gray-200 p-5">
                    {/* Logo and Header - Compact */}
                    <div className="text-center mb-6">
                        <div className="flex justify-center mb-2">
                            <img src={logo} alt="E-Nyandiko" className="h-12 w-auto" />
                        </div>
                        <h1 className="text-2xl font-bold text-gray-900">E-Nyandiko</h1>
                        <h2 className="text-lg font-semibold text-gray-900">{t('resetPassword.title', 'Set new password')}</h2>
                        <p className="mt-0.5 text-xs text-gray-500 mb-2">
                            {t('resetPassword.subtitleCode', 'Enter the 6-digit code sent to your email and choose a new password')}
                        </p>
                        {queryEmail && (
                            <p className="text-xs text-gray-400 font-normal">
                                {t('resetPassword.resettingFor', 'Resetting password for')}{' '}
                                <span className="font-semibold text-gray-600">{queryEmail}</span>
                            </p>
                        )}
                    </div>

                    {success ? (
                        <div className="text-center py-4">
                            <div className="inline-flex items-center justify-center w-12 h-12 bg-green-100 rounded-none mb-4">
                                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <h2 className="text-lg font-semibold text-gray-900 mb-1">
                                {t('resetPassword.successTitle', 'Password reset successful')}
                            </h2>
                            <p className="text-xs text-gray-500 mb-6 font-normal">
                                {t('resetPassword.successDesc', 'Your password has been reset. Redirecting you to login...')}
                            </p>
                        </div>
                    ) : (
                        <form className="space-y-3.5" onSubmit={onSubmit}>
                            {!token && (
                                <div>
                                    <label htmlFor="code" className="block text-xs font-medium text-gray-700 mb-1">
                                        {t('resetPassword.codeLabel', 'Reset Code')} <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        id="code"
                                        type="text"
                                        maxLength={6}
                                        value={code}
                                        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors text-center text-lg font-bold tracking-[0.2em]"
                                        placeholder="000000"
                                        required
                                    />
                                </div>
                            )}

                            <div>
                                <label htmlFor="password" className="block text-xs font-medium text-gray-700 mb-1">
                                    {t('resetPassword.passwordLabel', 'New Password')} <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <input
                                        id="password"
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors pr-8"
                                        placeholder={t('resetPassword.passwordPlaceholder', 'Min. 8 characters')}
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="absolute inset-y-0 right-0 flex items-center pr-2 text-gray-400 hover:text-gray-600"
                                        onClick={() => setShowPassword(!showPassword)}
                                    >
                                        {showPassword ? (
                                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                            </svg>
                                        ) : (
                                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                            </svg>
                                        )}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label htmlFor="confirmPassword" className="block text-xs font-medium text-gray-700 mb-1">
                                    {t('resetPassword.confirmPasswordLabel', 'Confirm New Password')} <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="confirmPassword"
                                    type="password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors"
                                    placeholder={t('resetPassword.confirmPasswordPlaceholder', 'Repeat new password')}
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
                                loadingText={t('resetPassword.updating', 'Updating password...')}
                                className="rounded-none text-sm py-1.5"
                            >
                                {t('resetPassword.submit', 'Update password')}
                            </Button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
