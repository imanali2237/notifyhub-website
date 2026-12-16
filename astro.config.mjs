import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// Set `site` to your final URL (e.g. https://notifyhub-website.vercel.app) so the
// social-preview image gets an absolute link.
export default defineConfig({
  site: 'https://notifyhub-website.vercel.app',
  integrations: [react()],
});
