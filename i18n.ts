import {getRequestConfig} from 'next-intl/server';
 
export default getRequestConfig(async ({locale} = {locale: 'en'}) => ({
  locale,
  messages: (await import(`./messages/${locale}.json`)).default
}));
