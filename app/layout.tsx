import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'TechBridge Coach',
  description: 'Help someone learn, not just fix their phone. An experimental coaching tool for volunteers.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-3">Skip to main content</a>
        {children}
      </body>
    </html>
  );
}
