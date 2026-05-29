import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';

export default function HelpPage() {
    const { t } = useTranslation();
    return (
        <div className="min-h-screen bg-gray-50 flex flex-col pt-12">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
                
                <div className="mb-6 flex justify-between items-center">
                    <h1 className="text-3xl font-bold text-gray-900">{t('help.title', 'Need Help?')}</h1>
                    <Link to="/">
                        <Button variant="outline">{t('help.backToHome', 'Back to Home')}</Button>
                    </Link>
                </div>

                <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-6 md:p-8">
                    <p className="text-gray-600 mb-8">
                        {t('help.description', 'If you have any questions, concerns, or need assistance, please feel free to reach out to us using any of the contact methods below. We are here to help!')}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Phone Support */}
                        <div className="border border-gray-100 rounded-lg p-6 hover:shadow-md transition-shadow">
                            <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-4">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-semibold text-gray-900 mb-2">{t('help.callUs', 'Call Us')}</h3>
                            <p className="text-gray-600 mb-4 text-sm">{t('help.speakDirectly', 'Speak directly with our support team.')}</p>
                            <a href="tel:0791689396" className="text-lg font-medium text-blue-600 hover:text-blue-700">
                                0791689396
                            </a>
                        </div>

                        {/* WhatsApp Support */}
                        <div className="border border-gray-100 rounded-lg p-6 hover:shadow-md transition-shadow">
                            <div className="w-12 h-12 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-4">
                                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                                    <path fillRule="evenodd" d="M12 2C6.48 2 2 6.48 2 12c0 2.17.69 4.18 1.86 5.82L3 22l4.31-.84A9.97 9.97 0 0012 22c5.52 0 10-4.48 10-10S17.52 2 12 2zm5.72 14.15c-.24.67-1.39 1.28-1.92 1.34-.52.06-1.19.16-3.41-.75-2.67-1.1-4.39-3.83-4.52-4.01-.13-.18-1.08-1.44-1.08-2.75 0-1.31.68-1.95.92-2.23.24-.28.53-.35.7-.35s.35 0 .5.02c.16.02.39-.06.61.47.23.55.77 1.89.84 2.03.07.14.12.31.02.5-.1.19-.15.31-.3.49-.15.18-.32.41-.46.55-.16.16-.33.34-.14.67.19.33.84 1.39 1.81 2.25 1.25 1.11 2.29 1.45 2.62 1.61.33.16.52.14.71-.08.19-.22.81-.94 1.03-1.26.22-.32.44-.27.74-.15.3.11 1.89.89 2.21 1.05.32.16.53.24.6.38.07.14.07.82-.17 1.49z" clipRule="evenodd" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-semibold text-gray-900 mb-2">{t('help.whatsapp', 'WhatsApp')}</h3>
                            <p className="text-gray-600 mb-4 text-sm">{t('help.whatsappDesc', 'Send us a message for quick assistance.')}</p>
                            <a href="https://wa.me/250791689396" target="_blank" rel="noopener noreferrer" className="text-lg font-medium text-green-600 hover:text-green-700">
                                +250 791 689 396
                            </a>
                        </div>

                        {/* Email Support */}
                        <div className="border border-gray-100 rounded-lg p-6 hover:shadow-md transition-shadow md:col-span-2">
                            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-4">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-semibold text-gray-900 mb-2">{t('help.emailUs', 'Email Us')}</h3>
                            <p className="text-gray-600 mb-4 text-sm">{t('help.emailDesc', 'Drop us an email anytime and we will get back to you.')}</p>
                            <a href="mailto:mpmechatechsavvy@gmail.com" className="text-lg font-medium text-red-600 hover:text-red-700">
                                mpmechatechsavvy@gmail.com
                            </a>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
}
