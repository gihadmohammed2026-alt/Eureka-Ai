import './globals.css';
import type { Metadata } from 'next';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  title: 'Reeka AI â€” Intelligent AI Gateway & Orchestrator',
  icons: { icon: '/brand/reeka-logo.png', apple: '/brand/reeka-logo.png' },
  description:
    'Reeka AI automatically selects the best model, optimizes prompts, manages memory, and minimizes costs â€” so you just ask.',
  openGraph: {
    title: 'Reeka AI',
    description: 'The AI gateway that thinks before it answers.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
