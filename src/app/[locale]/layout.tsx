import type {Metadata} from 'next';
import {useTranslations} from 'next-intl';
 
export function generateMetadata(): Metadata {
  const t = useTranslations('Layout');
 
  return {
    title: t('pageTitle'),
    description: t('pageDescription')
  };
}
 
export default function LocaleLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return children;
}