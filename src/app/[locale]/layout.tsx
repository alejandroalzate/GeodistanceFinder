import type {Metadata} from 'next';
import {getMessages, setRequestLocale} from 'next-intl/server';
import {NextIntlClientProvider} from 'next-intl';
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/theme-provider";
import { FontSizeProvider } from '@/components/font-size-provider';
import { Inter } from 'next/font/google';

const inter = Inter({ 
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});
 
export async function generateMetadata({params: {locale}} : {params: {locale: string}}): Promise<Metadata> {
  const messages = await getMessages();
  const t = messages.Layout as Record<string, string>;
 
  return {
    title: t.pageTitle,
    description: t.pageDescription
  };
}
 
export default async function LocaleLayout({
  children,
  params: {locale}
}: {
  children: React.ReactNode;
  params: {locale: string};
}) {
  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning className={inter.variable}>
      <head/>
      <body className="antialiased font-body">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <FontSizeProvider>
            <NextIntlClientProvider messages={messages} locale={locale}>
              {children}
              <Toaster />
            </NextIntlClientProvider>
          </FontSizeProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}