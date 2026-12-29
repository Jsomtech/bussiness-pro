import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { getServerLocale } from '@/i18n/server';
import { PwaRegister } from '@/components/layout/PwaRegister';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Ganacsi Pro — Business Management Platform | J-Som Tech',
    template: '%s | Ganacsi Pro by J-Som Tech',
  },
  description:
    'Ganacsi Wanaagsan, Mustaqbal Wanaagsan! Cloud POS, Inventory, Customer Debts, Mobile Money Records, Multi-Branch & Financial Reporting by J-Som Tech.',
  manifest: '/manifest.webmanifest',
  applicationName: 'Ganacsi Pro',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Ganacsi Pro',
  },
};

export const viewport: Viewport = {
  themeColor: '#002244',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = getServerLocale();

  return (
    <html lang={locale} className={jakarta.variable}>
      <body className="min-h-screen bg-brand-bg font-sans text-slate-900 antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
