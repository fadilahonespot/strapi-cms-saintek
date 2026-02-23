/**
 * Controller Materi Ajar Download (history)
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async log(ctx: any) {
    const { mahasiswaId, materiAjarId } = ctx.params;
    const { fileUrl } = ctx.request.body || {};
    try {
      let documentId = String(mahasiswaId);
      let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({ where: { documentId }, select: ['id'] });

      if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaId))) {
        const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({ where: { id: mahasiswaId }, select: ['documentId'] });
        if (mhs) documentId = (mhs as any).documentId;
      }

      await strapi.db.query('plugin::siakad.materi-ajar-download').create({
        data: {
          materiAjar: materiAjarId,
          mahasiswa: mahasiswaId, // send original id for creation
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
      let documentId = String(mahasiswaId);
      let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({ where: { documentId }, select: ['id'] });

      if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaId))) {
        const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({ where: { id: mahasiswaId }, select: ['documentId'] });
        if (mhs) documentId = (mhs as any).documentId;
      }

      const list = await strapi.db.query('plugin::siakad.materi-ajar-download').findMany({
        where: { mahasiswa: { documentId } },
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
      let documentId = String(mahasiswaId);
      let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({ where: { documentId }, select: ['id'] });

      if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaId))) {
        const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({ where: { id: mahasiswaId }, select: ['documentId'] });
        if (mhs) documentId = (mhs as any).documentId;
      }

      const list = await strapi.db.query('plugin::siakad.materi-ajar-download').findMany({
        where: { mahasiswa: { documentId } },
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
