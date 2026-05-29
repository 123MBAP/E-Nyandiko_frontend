import { useEffect, useState, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { verifyEmail } from '../../api/authApi';
import logo from '../../images/E-Nyandiko.png';
import { Button } from '@/components/ui/button';

export default function VerifyEmailPage() {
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
        <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
            <div className="max-w-md w-full">
                <div className="text-center mb-8">
                    <img src={logo} alt="E-Nyandiko" className="h-12 w-auto mx-auto mb-4" />
                </div>

                <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200 text-center">
                    {status === 'verifying' && (
                        <>
                            <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent mb-4"></div>
                            <h1 className="text-2xl font-bold text-gray-900 mb-2">Verifying your email</h1>
                            <p className="text-gray-600 font-normal">Please wait while we confirm your email address...</p>
                        </>
                    )}

                    {status === 'success' && (
                        <>
                            <div className="inline-flex items-center justify-center w-12 h-12 bg-green-100 rounded-full mb-4">
                                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <h1 className="text-2xl font-bold text-gray-900 mb-2">Email Verified!</h1>
                            <p className="text-gray-600 mb-6 font-normal">Thank you for verifying your email. Your account is now fully active.</p>
                            <Link to="/login">
                                <Button fullWidth>Continue to Login</Button>
                            </Link>
                        </>
                    )}

                    {status === 'error' && (
                        <>
                            <div className="inline-flex items-center justify-center w-12 h-12 bg-red-100 rounded-full mb-4">
                                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </div>
                            <h1 className="text-2xl font-bold text-gray-900 mb-2">Verification Failed</h1>
                            <p className="text-gray-600 mb-6 font-normal">{error || 'The verification link is invalid or has expired.'}</p>
                            <Link to="/login">
                                <Button fullWidth variant="outline">Back to Login</Button>
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
