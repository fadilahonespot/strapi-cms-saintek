/**
 * Controller Materi Ajar Download (history)
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async log(ctx: any) {
    const { mahasiswaId, materiAjarId } = ctx.params;
    const { fileUrl } = ctx.request.body || {};
    try {
      await strapi.db.query('plugin::siakad.materi-ajar-download').create({
        data: {
          materiAjar: materiAjarId,
          mahasiswa: mahasiswaId,
          downloadedAt: new Date(),
          fileUrl: fileUrl || null,
        },
      });
      ctx.body = { data: { logged: true }, message: 'Download tercatat' };
    } catch (error: any) {
      strapi.log.error('[siakad:materi-ajar-download] Error log:', error);
      ctx.throw(500, error.message || 'Gagal mencatat download');
    }
  },

  async list(ctx: any) {
    const { mahasiswaId } = ctx.params;
    try {
      const list = await strapi.db.query('plugin::siakad.materi-ajar-download').findMany({
        where: { mahasiswa: mahasiswaId },
        populate: ['materiAjar', 'materiAjar.jadwal', 'materiAjar.jadwal.matakuliah'],
        orderBy: [{ downloadedAt: 'desc' }],
      });
      ctx.body = { data: list };
    } catch (error: any) {
      strapi.log.error('[siakad:materi-ajar-download] Error list:', error);
      ctx.throw(500, error.message || 'Gagal mengambil riwayat download');
    }
  },

  async materiIds(ctx: any) {
    const { mahasiswaId } = ctx.params;
    try {
      const list = await strapi.db.query('plugin::siakad.materi-ajar-download').findMany({
        where: { mahasiswa: mahasiswaId },
      });
      const ids = (list as any[]).map((d) => (typeof d.materiAjar === 'object' && d.materiAjar?.id != null ? d.materiAjar.id : d.materiAjar)).filter((id: any) => id != null && id !== '');
      ctx.body = { data: [...new Set(ids)] };
    } catch (error: any) {
      strapi.log.error('[siakad:materi-ajar-download] Error materiIds:', error?.message ?? error);
      // Kembalikan list kosong agar frontend tidak 500; cek log Strapi untuk penyebab (mis. tabel belum ada)
      ctx.body = { data: [] };
    }
  },
});
