/**
 * Plugin Registration
 * Dipanggil saat Strapi mendaftarkan plugin
 */

export default ({ strapi }: { strapi: any }) => {
  // Registrasi plugin SIAKAD
  strapi.log.info('[SIAKAD] Plugin registered successfully');
};
