/**
 * Controller Config
 * Handler untuk API endpoint Config
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * GET /siakad/config/tahun-akademik
   * Dapatkan tahun akademik aktif dari config
   */
  async getTahunAkademik(ctx: any) {
    try {
      // Akses config dari plugin
      const pluginConfig = strapi.plugin('siakad').config as any;
      const tahunAkademik = pluginConfig?.tahunAkademik || pluginConfig?.default?.tahunAkademik || '2025/2026';
      const semesterAktif = pluginConfig?.semesterAktif || pluginConfig?.default?.semesterAktif || 1;
      
      ctx.body = { 
        data: {
          tahunAkademik,
          semester: semesterAktif === 1 ? 'ganjil' : 'genap',
        }
      };
    } catch (error: any) {
      strapi.log.error('[siakad:config] Error getting tahun akademik:', error);
      // Fallback ke default
      ctx.body = { 
        data: {
          tahunAkademik: '2025/2026',
          semester: 'ganjil',
        }
      };
    }
  },
});
