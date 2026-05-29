/** @type {import('tailwindcss').Config} */
module.exports = {
    content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
    theme: {
        extend: {
            colors: {
                brand: 'var(--accent)',
                'brand-bg': 'var(--accent-bg)',
                'brand-border': 'var(--accent-border)',
                bg: 'var(--bg)',
                surface: 'var(--social-bg)',
                border: 'var(--border)',
                text: 'var(--text)',
                heading: 'var(--text-h)',

                background: 'var(--bg)',
                foreground: 'var(--text-h)',
                card: 'var(--social-bg)',
                'card-foreground': 'var(--text-h)',
                popover: 'var(--social-bg)',
                'popover-foreground': 'var(--text-h)',
                primary: 'var(--accent)',
                'primary-foreground': '#fff',
                secondary: 'var(--accent-bg)',
                'secondary-foreground': 'var(--text-h)',
                muted: 'var(--code-bg)',
                'muted-foreground': 'var(--text)',
                accent: 'var(--accent-bg)',
                'accent-foreground': 'var(--text-h)',
                destructive: '#dc2626',
                'destructive-foreground': '#fff',
                input: 'var(--border)',
                ring: 'var(--accent)'
            }
        }
    },
    plugins: []
};
