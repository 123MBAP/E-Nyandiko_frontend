import { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import * as authApi from '../../api/authApi';
import logo from '../../images/E-Nyandiko.png';
import { Button } from '@/components/ui/button';
import ErrorAlert from '@/components/ErrorAlert';

export default function VerifyCodePage() {
    const location = useLocation();
    const navigate = useNavigate();

    const [email] = useState(location.state?.email || '');
    const [code, setCode] = useState('');
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const [resendStatus, setResendStatus] = useState(null);

    useEffect(() => {
        if (!email) {
            navigate('/login');
        }
    }, [email, navigate]);

    async function onSubmit(e) {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            await authApi.verifyEmail(code);
            // After verification, we could auto-login if we had the password, 
            // but usually it's better to just send them to login.
            // Or we could redirect with a success message.
            navigate('/login', { state: { message: 'Email verified successfully. You can now log in.' } });
        } catch (err) {
            setError(err.message || 'Verification failed. Please check the code.');
        } finally {
            setLoading(false);
        }
    }

    async function handleResend() {
        setError(null);
        setResending(true);
        setResendStatus(null);

        try {
            // We need a way to resend by email if not logged in.
            // For now, let's assume we might need a new endpoint or update resendVerification
            await authApi.resendVerification({ email });
            setResendStatus('Verification code resent successfully!');
        } catch (err) {
            setError(err.message || 'Failed to resend code');
        } finally {
            setResending(false);
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
            <div className="w-full max-w-md">
                <div className="text-center mb-8">
                    <img src={logo} alt="E-Nyandiko" className="h-12 w-auto mx-auto mb-4" />
                    <h1 className="text-2xl font-bold text-gray-900">Verify your email</h1>
                    <p className="mt-2 text-sm text-gray-600">
                        We've sent a 6-digit verification code to <br />
                        <span className="font-semibold text-gray-900">{email}</span>
                    </p>
                </div>

                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 md:p-8">
                    <form className="space-y-6" onSubmit={onSubmit}>
                        <div>
                            <label htmlFor="code" className="block text-sm font-medium text-gray-700 mb-2 text-center">
                                Enter 6-digit code
                            </label>
                            <input
                                id="code"
                                type="text"
                                maxLength={6}
                                value={code}
                                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-center text-2xl font-bold tracking-[0.5em]"
                                placeholder="000000"
                                required
                            />
                        </div>

                        {error && (
                            <ErrorAlert message={error} />
                        )}

                        {resendStatus && (
                            <div className="bg-green-50 border-l-4 border-green-400 p-4 rounded-md">
                                <p className="text-sm text-green-700">{resendStatus}</p>
                            </div>
                        )}

                        <Button
                            type="submit"
                            fullWidth
                            loading={loading}
                            disabled={code.length !== 6}
                        >
                            Verify Account
                        </Button>

                        <div className="text-center">
                            <button
                                type="button"
                                onClick={handleResend}
                                disabled={resending}
                                className="text-sm font-medium text-blue-600 hover:text-blue-500 disabled:opacity-50"
                            >
                                {resending ? 'Resending...' : "Didn't get the code? Resend"}
                            </button>
                        </div>
                    </form>
                </div>

                <p className="mt-8 text-center text-sm text-gray-600">
                    <Link to="/login" className="font-medium text-blue-600 hover:text-blue-500">
                        Back to Login
                    </Link>
                </p>
            </div>
        </div>
    );
}
