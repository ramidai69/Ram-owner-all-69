const APP_IMAGE_ASSETS: readonly string[] = [
  '/ebirr-assets/ebirr-splash-icon.png',
  '/ebirr-assets/ebirr-login-logo.png',
  '/ebirr-assets/home-grid-clean.png',
  '/ebirr-assets/pay-fab.png',
  '/ebirr-assets/email-my-activity-clean.png',
  '/ebirr-assets/aistudio/Screenshot_20261224-231736_Ebirr_b4e97450.png',
  '/ebirr-assets/aistudio/Screenshot_20261224-165851_Ebirr_5ad2708b.png',
  '/ebirr-assets/aistudio/Screenshot_20261224-170420_Ebirr_9058cf5b.png',
  '/ebirr-assets/aistudio/Screenshot_20261224-170846_Ebirr_894dfe73.png',
  '/ebirr-assets/aistudio/Screenshot_20261224-170856_Ebirr_135d537a.png',
  '/ebirr-assets/aistudio/Screenshot_20261224-170849_Ebirr_8ae966d4.png',
  '/ebirr-assets/aistudio/image_ab394a7d.png',
  '/ebirr-assets/aistudio/image_0493d421.png',
  '/ebirr-assets/aistudio/Screenshot_20261224-171736_Ebirr_862c607f.png',
  '/ebirr-assets/aistudio/Screenshot_20261224-171739_Ebirr_83fd019c.png',
  '/ebirr-assets/aistudio/Screenshot_20261224-171748_Ebirr_ab731113.png',
  '/ebirr-assets/aistudio/Screenshot_20261224-171809_Ebirr_e1fad152.png',
  '/ebirr-assets/aistudio/Screenshot_20261224-173341_Ebirr_f8abbf13.png',
  '/ebirr-assets/aistudio/image_069d19bb.png',
];

let preloaded = false;

/**
 * Warms up and decodes every app PNG asset into the browser image cache so
 * page transitions are instant with zero blank-frame flicker.
 */
export function preloadAllAppAssets(): void {
  if (preloaded || typeof window === 'undefined') return;
  preloaded = true;

  for (const src of APP_IMAGE_ASSETS) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {
        // Ignore individual decode errors
      });
    }
  }
}
