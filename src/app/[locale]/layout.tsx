import type {Metadata} from 'next';
import {getMessages} from 'next-intl/server';
 
export async function generateMetadata({params: {locale}} : {params: {locale: string}}): Promise<Metadata> {
  const messages = await getMessages();
  const t = messages.Layout as Record<string, string>;
 
  return {
    title: t.pageTitle,
    description: t.pageDescription
  };
}
 
export default function LocaleLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return children;
}