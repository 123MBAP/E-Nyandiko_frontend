import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import logo from '../../images/E-Nyandiko.png';
import { Button } from '@/components/ui/button';
import ErrorAlert from '@/components/ErrorAlert';

export default function RegisterPage() {
    const navigate = useNavigate();
    const { register, clientRegister } = useAuth();

    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [businessName, setBusinessName] = useState('');
    const [registrationType, setRegistrationType] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);
    const success = false;

    const isBusiness = registrationType === 'BUSINESS';

    async function onSubmit(e) {
        e.preventDefault();
        setError(null);

        if (!registrationType) {
            setError('Please select registration type');
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (password.length < 8) {
            setError('Password must be at least 8 characters long');
            return;
        }

        if (isBusiness && !businessName.trim()) {
            setError('Business name is required when registering a business');
            return;
        }

        setLoading(true);

        try {
            const userType = isBusiness ? 'SHOP' : 'INDIVIDUAL';

            let result;
            if (isBusiness) {
                result = await register({
                    fullName,
                    email,
                    phone,
                    password,
                    businessName: businessName.trim(),
                    type: userType
                });
            } else {
                result = await clientRegister({
                    fullName,
                    email,
                    phone,
                    password,
                    type: userType
                });
            }
            // Go straight to the code entry screen; the account can't log in until verified.
            navigate('/verify-code', {
                state: {
                    email: result?.email || email.trim().toLowerCase(),
                    emailSent: result?.emailSent !== false
                }
            });
            return;
        } catch (err) {
            setError(err.message || 'Registration failed');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-8">
            <div className="w-full max-w-[500px]">
    

                {/* Registration Card - Sharp Borders */}
                <div className="bg-white rounded-none shadow-sm border border-gray-200 p-5">
                                {/* Logo and Header - Compact */}
                <div className="text-center mb-6">
                    <div className="flex justify-center mb-2">
                        <img src={logo} alt="E-Nyandiko" className="h-12 w-auto" />
                    </div>
                    <h1 className="text-xl font-semibold text-gray-900">Create an account</h1>
                    <p className="mt-0.5 text-xs text-gray-500">
                        Register to start using E-Nyandiko
                    </p>
                </div>
                    {success ? (
                        <div className="text-center py-6">
                            <div className="inline-flex items-center justify-center w-12 h-12 bg-green-100 rounded-full mb-3">
                                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <h2 className="text-lg font-semibold text-gray-900 mb-2">Registration Successful!</h2>
                            <p className="text-xs text-gray-600 mb-5">
                                We've sent a verification email to <strong>{email}</strong>.<br />
                                Please verify your email before signing in.
                            </p>
                            <Link to="/login">
                                <Button fullWidth className="rounded-none text-sm py-1.5">Go to Login</Button>
                            </Link>
                        </div>
                    ) : (
                        <form className="space-y-3.5" onSubmit={onSubmit}>
                            {/* Registration Type - Sharp Minimal */}
                            <div className="border border-gray-200 p-3">
                                <span className="text-xs font-medium text-gray-700 block mb-2">Registration Type</span>
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="radio"
                                            name="registrationType"
                                            value="BUSINESS"
                                            checked={registrationType === 'BUSINESS'}
                                            onChange={(e) => setRegistrationType(e.target.value)}
                                            className="h-3.5 w-3.5"
                                        />
                                        <span className="text-xs text-gray-700">Selling business / shop registration</span>
                                    </label>
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="radio"
                                            name="registrationType"
                                            value="INDIVIDUAL"
                                            checked={registrationType === 'INDIVIDUAL'}
                                            onChange={(e) => setRegistrationType(e.target.value)}
                                            className="h-3.5 w-3.5"
                                        />
                                        <span className="text-xs text-gray-700">Individual registration</span>
                                    </label>
                                </div>
                            </div>

                            {/* Full Name */}
                            <div>
                                <label htmlFor="fullName" className="block text-xs font-medium text-gray-700 mb-1">
                                    Full Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="fullName"
                                    type="text"
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors"
                                    placeholder="Enter your full name"
                                    required
                                />
                            </div>

                            {/* Email */}
                            <div>
                                <label htmlFor="email" className="block text-xs font-medium text-gray-700 mb-1">
                                    Email Address <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors"
                                    placeholder="you@example.com"
                                    required
                                />
                            </div>

                            {/* Phone */}
                            <div>
                                <label htmlFor="phone" className="block text-xs font-medium text-gray-700 mb-1">
                                    Phone Number <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="phone"
                                    type="tel"
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value)}
                                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors"
                                    placeholder="+250 788 123 456"
                                    required
                                />
                            </div>

                            {/* Business Name (conditional) */}
                            {isBusiness && (
                                <div>
                                    <label htmlFor="businessName" className="block text-xs font-medium text-gray-700 mb-1">
                                        Business Name <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        id="businessName"
                                        type="text"
                                        value={businessName}
                                        onChange={(e) => setBusinessName(e.target.value)}
                                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors"
                                        placeholder="Enter your shop or company name"
                                        required
                                    />
                                </div>
                            )}

                            {/* Password */}
                            <div>
                                <label htmlFor="password" className="block text-xs font-medium text-gray-700 mb-1">
                                    Password <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <input
                                        id="password"
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors pr-8"
                                        placeholder="Create a password (min. 8 characters)"
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="absolute inset-y-0 right-0 flex items-center pr-2 text-gray-400 hover:text-gray-600"
                                        onClick={() => setShowPassword(!showPassword)}
                                    >
                                        {showPassword ? (
                                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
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

                            {/* Confirm Password */}
                            <div>
                                <label htmlFor="confirmPassword" className="block text-xs font-medium text-gray-700 mb-1">
                                    Confirm Password <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <input
                                        id="confirmPassword"
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500 transition-colors pr-8"
                                        placeholder="Confirm your password"
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="absolute inset-y-0 right-0 flex items-center pr-2 text-gray-400 hover:text-gray-600"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    >
                                        {showConfirmPassword ? (
                                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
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
                                loadingText="Creating account..."
                                className="rounded-none text-sm py-1.5"
                            >
                                Create Account
                            </Button>

                            {/* Login Link */}
                            <p className="text-center text-xs text-gray-500 pt-1">
                                Already have an account?{' '}
                                <Link to="/login" className="font-medium text-gray-900 hover:text-gray-600 transition-colors">
                                    Sign in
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
                    )}
                </div>

                {/* Terms and Privacy */}
                <p className="mt-5 text-center text-xs text-gray-400">
                    By creating an account, you agree to our{' '}
                    <a href="#" className="text-gray-600 hover:text-gray-800 transition-colors">Terms of Service</a>
                    {' '}and{' '}
                    <a href="#" className="text-gray-600 hover:text-gray-800 transition-colors">Privacy Policy</a>
                </p>
            </div>
        </div>
    );
}