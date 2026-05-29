import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { forgotPassword } from '../../api/authApi';
import logo from '../../images/E-Nyandiko.png';
import { Button } from '@/components/ui/button';
import ErrorAlert from '@/components/ErrorAlert';

export default function ForgotPasswordPage() {
    const [searchParams] = useSearchParams();
    const initialEmail = useMemo(() => searchParams.get('email') || '', [searchParams]);

    const [email, setEmail] = useState(initialEmail);
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState(null);

    async function onSubmit(e) {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            await forgotPassword(email);
            setSuccess(true);
        } catch (err) {
            setError(err.message || 'Failed to send reset link');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
            <div className="w-full max-w-md">
                <div className="text-center mb-8">
                    <div className="flex justify-center mb-4">
                        <img src={logo} alt="E-Nyandiko" className="h-12 w-auto" />
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900">Reset your password</h1>
                    <p className="mt-2 text-sm text-gray-600">
                        We'll send you a link to reset your password
                    </p>
                </div>

                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 md:p-8">
                    {success ? (
                        <div className="text-center">
                            <div className="inline-flex items-center justify-center w-12 h-12 bg-green-100 rounded-full mb-4">
                                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <h2 className="text-xl font-semibold text-gray-900 mb-2">Check your email</h2>
                            <p className="text-gray-600 mb-6 font-normal">
                                We've sent a password reset link to <strong>{email}</strong>.
                            </p>
                            <Link to="/login">
                                <Button fullWidth variant="outline">Back to login</Button>
                            </Link>
                        </div>
                    ) : (
                        <form className="space-y-5" onSubmit={onSubmit}>
                            <div>
                                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                                    Email Address
                                </label>
                                <input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                                    placeholder="you@example.com"
                                    required
                                />
                            </div>

                            {error && (
                                <ErrorAlert message={error} />
                            )}

                            <Button
                                type="submit"
                                fullWidth
                                loading={loading}
                                loadingText="Sending link..."
                            >
                                Send reset link
                            </Button>

                            <p className="text-center text-sm text-gray-600">
                                <Link to="/login" className="font-medium text-blue-600 hover:text-blue-500">
                                    Back to login
                                </Link>
                            </p>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
