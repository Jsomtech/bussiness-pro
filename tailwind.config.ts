import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#002244',
          secondary: '#1A2853',
          green: '#97F827',
          blue: '#1769FF',
          bg: '#F5F8FC',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(0, 34, 68, 0.05), 0 1px 2px -1px rgba(0, 34, 68, 0.05)',
        elevated: '0 10px 25px -5px rgba(0, 34, 68, 0.08), 0 8px 10px -6px rgba(0, 34, 68, 0.04)',
      },
    },
  },
  plugins: [],
};

export default config;
