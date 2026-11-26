import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import logo from '../../images/E-Nyandiko.png';
import { Button } from '@/components/ui/button';
import ErrorAlert from '@/components/ErrorAlert';

export default function LoginPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const { login } = useAuth();
    const notice = location.state?.message || null;

    const [email, setEmail] = useState(location.state?.email || '');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    function getPostLoginPath(user) {
        const userType = user?.type;
        if (userType === 'SHOP') return '/seller/dashboard';
        if (userType === 'INDIVIDUAL') return '/individual/dashboard';
        return '/';
    }

    async function onSubmit(e) {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            const authData = await login({ email, password });
            navigate(getPostLoginPath(authData?.user), { replace: true });
        } catch (err) {
            const msg = err?.message || 'Login failed';
            if (err?.errors?.code === 'EMAIL_NOT_VERIFIED') {
                // Unverified account: send a fresh code and take the user to the verification screen.
                navigate('/verify-code', { state: { email: err.errors.email || email, resend: true } });
                return;
            }
            if (typeof msg === 'string' && msg.toLowerCase().includes('expired')) {
                navigate(`/forgot-password?email=${encodeURIComponent(email)}`);
                return;
            }
            setError(msg);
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
 

                {/* Login Card - More Compact with Sharp Borders */}
                <div className="bg-white rounded-none shadow-sm border border-gray-200 p-5">
                                   {/* Logo and Header - More Compact */}
                <div className="text-center mb-6">
                    <div className="flex justify-center mb-2">
                        <img src={logo} alt="E-Nyandiko" className="h-12 w-auto" />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900">E-Nyandiko</h1>
                    <h2 className="text-lg font-semibold text-gray-900">{t('login.title', 'Welcome Back')}</h2>
                    <p className="mt-0.5 text-xs text-gray-500">
                        {t('login.subtitle', 'Sign in to your account')}
                    </p>
                </div>
                    {notice && !error && (
                        <div className="mb-3.5 bg-green-50 border border-green-200 p-2.5 rounded-none text-center">
                            <p className="text-xs font-medium text-green-800">{notice}</p>
                        </div>
                    )}
                    <form className="space-y-3.5" onSubmit={onSubmit}>
                        {/* Email Field */}
                        <div>
                            <label htmlFor="email" className="block text-xs font-medium text-gray-700 mb-1">
                                {t('login.emailLabel', 'Email Address')}
                            </label>
                            <input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors"
                                placeholder={t('login.emailPlaceholder', 'you@example.com')}
                                required
                            />
                        </div>

                        {/* Password Field */}
                        <div>
                            <label htmlFor="password" className="block text-xs font-medium text-gray-700 mb-1">
                                {t('login.passwordLabel', 'Password')}
                            </label>
                            <div className="relative">
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors pr-8"
                                    placeholder={t('login.passwordPlaceholder', 'Enter your password')}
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

                        <div className="flex justify-end -mt-1">
                            <Link
                                to="/forgot-password"
                                className="text-xs text-gray-500 hover:text-gray-700 transition-colors"
                            >
                                Forgot Password?
                            </Link>
                        </div>

                        {/* Error Message */}
                        {error && (
                            <div className="pt-1">
                                <ErrorAlert message={error} />
                            </div>
                        )}

                        {/* Submit Button */}
                        <Button
                            type="submit"
                            fullWidth
                            loading={loading}
                            loadingText={t('login.signingIn', 'Signing in...')}
                            className="rounded-none text-sm py-1.5"
                        >
                            {t('login.submit', 'Sign In')}
                        </Button>

                        {/* Register Link */}
                        <p className="text-center text-xs text-gray-500 pt-1">
                            {t('login.noAccount', "Don't have an account?")}{' '}
                            <Link
                                to="/register"
                                className="font-medium text-gray-900 hover:text-gray-600 transition-colors"
                            >
                                {t('login.register', 'Create an account')}
                            </Link>
                        </p>
                        
                        <div className="relative">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-gray-200"></div>
                            </div>
                            <div className="relative flex justify-center text-xs">
                                <span className="px-2 bg-white text-gray-400">or</span>
                            </div>
                        </div>
                        
                        <p className="text-center text-xs text-gray-400">
                            <Link to="/help" className="hover:text-gray-600 transition-colors">
                                Help
                            </Link>
                            {' · '}
                            <Link to="/how-it-works" className="hover:text-gray-600 transition-colors">
                                How it works
                            </Link>
                        </p>
                    </form>
                </div>
            </div>
        </div>
    );
}