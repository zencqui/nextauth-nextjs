import { useSitecoreContext } from '@sitecore-jss/sitecore-jss-nextjs';
import { AU_SITE } from './constants';

// This custom hook, `useCurrentSite`, leverages the Sitecore context to dynamically determine
// the site name based on the current site. By default, it falls back to the
// Australian site (AU_SITE) if no specific site name is found in the context.

export const useCurrentSite = (): { siteName: string } => {
  const { sitecoreContext } = useSitecoreContext();
  const siteName = sitecoreContext?.site?.name || AU_SITE;
  return { siteName };
};