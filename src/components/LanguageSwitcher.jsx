import React from 'react';
import { useTranslation } from 'react-i18next';

export default function LanguageSwitcher() {
    const { i18n } = useTranslation();

    const toggleLanguage = () => {
        const nextLang = i18n.language === 'en' ? 'rw' : 'en';
        i18n.changeLanguage(nextLang);
    };

    return (
        <button
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium text-gray-700 border border-gray-300 rounded-none hover:bg-gray-50 focus:outline-none focus:border-gray-500 transition-colors"
            title="Switch Language"
        >
            <span className="text-sm" aria-hidden="true">
                {i18n.language === 'en' ? '🇺🇸' : '🇷🇼'}
            </span>
            <span className="uppercase text-[10px] tracking-wide">{i18n.language}</span>
        </button>
    );
}