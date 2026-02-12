/**
 * Controller Materi Ajar Bookmark
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async list(ctx: any) {
    const { mahasiswaId } = ctx.params;
    try {
      const list = await strapi.db.query('plugin::siakad.materi-ajar-bookmark').findMany({
        where: { mahasiswa: mahasiswaId },
        populate: ['materiAjar', 'materiAjar.jadwal', 'materiAjar.jadwal.matakuliah', 'materiAjar.file'],
        orderBy: [{ createdAt: 'desc' }],
      });
      ctx.body = { data: list };
    } catch (error: any) {
      strapi.log.error('[siakad:materi-ajar-bookmark] Error list:', error);
      ctx.throw(500, error.message || 'Gagal mengambil bookmark');
    }
  },

  async toggle(ctx: any) {
    const { mahasiswaId, materiAjarId } = ctx.params;
    try {
      const existing = await strapi.db.query('plugin::siakad.materi-ajar-bookmark').findOne({
        where: { mahasiswa: mahasiswaId, materiAjar: materiAjarId },
      });
      if (existing) {
        await strapi.db.query('plugin::siakad.materi-ajar-bookmark').delete({
          where: { id: existing.id },
        });
        ctx.body = { data: { bookmarked: false }, message: 'Bookmark dihapus' };
      } else {
        await strapi.db.query('plugin::siakad.materi-ajar-bookmark').create({
          data: { mahasiswa: mahasiswaId, materiAjar: materiAjarId },
        });
        ctx.body = { data: { bookmarked: true }, message: 'Materi di-bookmark' };
      }
    } catch (error: any) {
      strapi.log.error('[siakad:materi-ajar-bookmark] Error toggle:', error);
      ctx.throw(500, error.message || 'Gagal mengubah bookmark');
    }
  },

  async ids(ctx: any) {
    const { mahasiswaId } = ctx.params;
    try {
      // Jangan pakai select pada relation (hanya untuk scalar). Tanpa populate, materiAjar = FK id.
      const list = await strapi.db.query('plugin::siakad.materi-ajar-bookmark').findMany({
        where: { mahasiswa: mahasiswaId },
      });
      const ids = (list as any[]).map((b) => (typeof b.materiAjar === 'object' && b.materiAjar?.id != null ? b.materiAjar.id : b.materiAjar)).filter((id) => id != null && id !== '');
      ctx.body = { data: ids };
    } catch (error: any) {
      strapi.log.error('[siakad:materi-ajar-bookmark] Error ids:', error);
      ctx.throw(500, error.message || 'Gagal mengambil bookmark');
    }
  },
});
