/**
 * Plugin Destroy
 * Dipanggil saat Strapi shutdown atau plugin di-unload
 */

export default async ({ strapi }: { strapi: any }) => {
  // Cleanup logic untuk plugin SIAKAD
  strapi.log.info('[SIAKAD] Plugin destroyed');
};
