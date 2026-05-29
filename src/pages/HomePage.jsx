import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from 'react-i18next';

export default function HomePage() {
    const { type } = useAuth();
    const { t } = useTranslation();

    if (type === 'ADMIN') {
        return <Navigate to="/admin" replace />;
    }

    if (type === 'SHOP') {
        return <Navigate to="/seller/dashboard" replace />;
    }

    if (type === 'INDIVIDUAL') {
        return <Navigate to="/individual/dashboard" replace />;
    }

    // Fallback if no roles or some other scenario
    return (
        <div className="bg-gray-50 flex-1 p-8 flex justify-center mt-12">
            <div className="bg-yellow-50 border-l-4 border-yellow-400 p-6 rounded-md shadow-sm max-w-lg w-full h-fit">
                <div className="flex">
                    <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                    </div>
                    <div className="ml-3">
                        <p className="text-sm text-yellow-700">
                            {t('home.noRoles', 'No roles assigned to your account. Please contact an administrator for access.')}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
