/** @type {import('tailwindcss').Config} */
import PrimeUI from 'tailwindcss-primeui';

export default {
    darkMode: ['selector', '[class*="app-dark"]'],
    // public/blocks-code: solo codice da copiare (anche React/Tailwind 4), non va scansionato
    content: ['./index.html', './src/**/*.{js,ts}', './public/**/*.json', '!./public/blocks-code/**'],
    plugins: [PrimeUI],
    theme: {
        screens: {
            sm: '576px',
            md: '768px',
            lg: '992px',
            xl: '1200px',
            '2xl': '1920px'
        }
    }
};
