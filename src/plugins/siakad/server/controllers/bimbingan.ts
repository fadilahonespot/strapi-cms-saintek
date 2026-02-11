/**
 * Controller Bimbingan
 * Catatan bimbingan mahasiswa wali
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * GET /siakad/bimbingan/dosen/:dosenId
   * List catatan bimbingan oleh dosen. Query: mahasiswaId (optional)
   */
  async listByDosen(ctx: any) {
    const { dosenId } = ctx.params;
    const { mahasiswaId } = ctx.query;

    try {
      const where: any = { dosen: dosenId };
      if (mahasiswaId) where.mahasiswa = mahasiswaId;

      const list = await strapi.db.query('plugin::siakad.bimbingan').findMany({
        where,
        populate: ['mahasiswa', 'dosen'],
        orderBy: [{ tanggal: 'desc' }, { createdAt: 'desc' }],
      });

      ctx.body = { data: list };
    } catch (error: any) {
      strapi.log.error('[siakad:bimbingan] Error listByDosen:', error);
      ctx.throw(500, error.message || 'Gagal mengambil daftar bimbingan');
    }
  },

  /**
   * POST /siakad/bimbingan
   * Buat catatan bimbingan. Body: dosenId, mahasiswaId, tanggal, catatan
   */
  async create(ctx: any) {
    const { dosenId, mahasiswaId, tanggal, catatan } = ctx.request.body || {};

    if (!dosenId || !mahasiswaId || !tanggal || !catatan || !catatan.trim()) {
      return ctx.badRequest('dosenId, mahasiswaId, tanggal, dan catatan wajib diisi');
    }

    try {
      const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
        where: { id: mahasiswaId },
      });
      if (!mahasiswa) return ctx.notFound('Mahasiswa tidak ditemukan');

      const raw = mahasiswa as any;
      const currentDosenWaliId = raw.dosenWali?.id ?? raw.dosenWali;
      if (currentDosenWaliId == null || Number(currentDosenWaliId) !== Number(dosenId)) {
        return ctx.forbidden('Mahasiswa ini bukan bimbingan Anda');
      }

      const entry = await strapi.db.query('plugin::siakad.bimbingan').create({
        data: {
          dosen: dosenId,
          mahasiswa: mahasiswaId,
          tanggal,
          catatan: catatan.trim(),
        },
      });

      const populated = await strapi.db.query('plugin::siakad.bimbingan').findOne({
        where: { id: entry.id },
        populate: ['mahasiswa', 'dosen'],
      });

      ctx.body = { data: populated };
    } catch (error: any) {
      strapi.log.error('[siakad:bimbingan] Error create:', error);
      ctx.throw(500, error.message || 'Gagal menyimpan bimbingan');
    }
  },
});
