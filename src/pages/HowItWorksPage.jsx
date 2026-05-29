import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';

export default function HowItWorksPage() {
    const { t } = useTranslation();
    return (
        <div className="min-h-screen bg-gray-50 flex flex-col pt-12">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
                <div className="mb-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">{t('howItWorks.title', 'How it works')}</h1>
                        <p className="text-sm text-gray-600 mt-1">
                            {t('howItWorks.subtitle', 'A simple step-by-step guide to use E-Nyandiko.')}
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Link to="/help">
                            <Button variant="outline">{t('howItWorks.help', 'Help')}</Button>
                        </Link>
                        <Link to="/">
                            <Button variant="outline">{t('howItWorks.back', 'Back')}</Button>
                        </Link>
                    </div>
                </div>

                <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-6 md:p-8">
                    <div className="mb-8">
                        <h2 className="text-lg font-semibold text-gray-900 mb-2">{t('howItWorks.quickIntro', 'Quick intro')}</h2>
                        <p className="text-gray-600 text-sm">
                            {t('howItWorks.introDesc', 'E-Nyandiko helps you create, share, approve, and keep device agreements for buying, selling, and exchange. The goal is to make sure both sides have a clear agreement and a future proof record.')}
                        </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <section className="rounded-lg border border-gray-200 p-5">
                            <h3 className="text-lg font-semibold text-gray-900 mb-3">{t('howItWorks.sellerTitle', 'For sellers (platform vendor)')}</h3>

                            <ol className="list-decimal pl-5 space-y-2 text-sm text-gray-700">
                                <li>{t('howItWorks.sellerStep1', 'Create an account and sign in.')}</li>
                                <li>{t('howItWorks.sellerStep2', 'Open your Seller Dashboard.')}</li>
                                <li>{t('howItWorks.sellerStep3', 'Create a device: go to Devices → Create New Device, then fill the required details and save.')}</li>
                                <li>{t('howItWorks.sellerStep4', 'Open the created device and start an agreement: add client information, then choose if it is Buying, Selling, or Exchange.')}</li>
                                <li>{t('howItWorks.sellerStep5', 'Fill the agreement details (price/terms and other required fields) and create the agreement.')}</li>
                                <li>{t('howItWorks.sellerStep6', 'After creating the agreement, you will get client login credentials (identifier + PIN). You can share them with the client or send them by email.')}</li>
                                <li>{t('howItWorks.sellerStep7', 'For Exchange: open the device, search the client by name/phone (if available), then enter the exchange device details and agreement details, then create the agreement.')}</li>
                                <li>{t('howItWorks.sellerStep8', 'To check agreements later: go to Agreements, open an agreement to view it, and download the PDF if needed.')}</li>
                            </ol>

                            <div className="mt-4 text-xs text-gray-500">
                                {t('howItWorks.sellerTip', 'Tip: If your account requires a subscription, follow the payment instructions shown in the app and claim your subscription before using seller features.')}
                            </div>
                        </section>

                        <section className="rounded-lg border border-gray-200 p-5">
                            <h3 className="text-lg font-semibold text-gray-900 mb-3">{t('howItWorks.buyerTitle', 'For buyers / clients')}</h3>

                            <ol className="list-decimal pl-5 space-y-2 text-sm text-gray-700">
                                <li>{t('howItWorks.buyerStep1', 'Receive the client credentials (identifier and PIN) from the seller, or receive an email link to the agreement.')}</li>
                                <li>{t('howItWorks.buyerStep2', 'If you received credentials: open Login, switch to Client Login, enter your identifier (Client Code / National ID / Email) and the PIN, then sign in.')}</li>
                                <li>{t('howItWorks.buyerStep3', 'On your dashboard, find the pending agreement and approve it.')}</li>
                                <li>{t('howItWorks.buyerStep4', 'If you received an email link: open the email, click the agreement link, review the agreement, then approve.')}</li>
                                <li>{t('howItWorks.buyerStep5', 'After approval, the agreement is recorded and can be used as proof in the future.')}</li>
                            </ol>
                        </section>
                    </div>

                    <div className="mt-8 rounded-lg border border-gray-200 bg-gray-50 p-5">
                        <h3 className="text-base font-semibold text-gray-900 mb-1">{t('howItWorks.needHelp', 'Need help?')}</h3>
                        <p className="text-sm text-gray-600">
                            {t('howItWorks.visitHelp', 'Visit the Help page to contact support.')}
                        </p>
                        <div className="mt-3">
                            <Link to="/help">
                                <Button variant="outline">{t('howItWorks.goToHelp', 'Go to Help')}</Button>
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
