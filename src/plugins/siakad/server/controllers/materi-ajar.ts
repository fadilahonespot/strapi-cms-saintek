/**
 * Controller Materi Ajar
 * RPS, materi ajar, tugas (file/link) per jadwal
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * GET /siakad/dosen/:dosenId/materi-ajar
   * List materi ajar per jadwal. Query: jadwalId (optional, kalau kosong return grouped by jadwal atau semua)
   */
  async list(ctx: any) {
    const { dosenId } = ctx.params;
    const { jadwalId } = ctx.query;

    try {
      const whereJadwal: any = { dosen: dosenId, publishedAt: { $notNull: true } };
      if (jadwalId) whereJadwal.id = jadwalId;

      const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
        where: whereJadwal,
        populate: ['matakuliah'],
      });

      const jadwalIds = (jadwalList as any[]).map((j) => j.id);
      if (jadwalIds.length === 0) {
        return (ctx.body = { data: [] });
      }

      const list = await strapi.db.query('plugin::siakad.materi-ajar').findMany({
        where: { $or: jadwalIds.map((id) => ({ jadwal: id })) } as any,
        populate: ['jadwal', 'jadwal.matakuliah', 'file'],
        orderBy: [{ tanggal: 'desc' }, { pertemuanKe: 'asc' }, { createdAt: 'desc' }],
      });

      ctx.body = { data: list, jadwalList };
    } catch (error: any) {
      strapi.log.error('[siakad:materi-ajar] Error list:', error);
      ctx.throw(500, error.message || 'Gagal mengambil materi ajar');
    }
  },

  /**
   * POST /siakad/dosen/:dosenId/materi-ajar
   * Tambah RPS/materi/tugas. Body: jadwalId, jenis, judul, deskripsi?, pertemuanKe?, tanggal?, link?, fileId?
   */
  async create(ctx: any) {
    const { dosenId } = ctx.params;
    const body = ctx.request.body || {};
    const { jadwalId, jenis, judul, deskripsi, pertemuanKe, tanggal, link, fileId } = body;

    if (!jadwalId || !jenis || !judul || !judul.trim()) {
      return ctx.badRequest('jadwalId, jenis, dan judul wajib diisi');
    }
    const validJenis = ['rps', 'materi', 'tugas'];
    if (!validJenis.includes(jenis)) {
      return ctx.badRequest('jenis harus salah satu: rps, materi, tugas');
    }
    if (!link && !fileId) {
      return ctx.badRequest('Isi link atau unggah file');
    }

    try {
      const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
        where: { id: jadwalId, dosen: dosenId, publishedAt: { $notNull: true } },
      });
      if (!jadwal) return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');

      const data: any = {
        jadwal: jadwalId,
        jenis,
        judul: judul.trim(),
        publishedAt: new Date(),
      };
      if (deskripsi != null && String(deskripsi).trim()) data.deskripsi = String(deskripsi).trim();
      if (pertemuanKe != null && pertemuanKe !== '') data.pertemuanKe = Number(pertemuanKe);
      if (tanggal) data.tanggal = tanggal;
      if (link && link.trim()) data.link = link.trim();
      if (fileId) data.file = fileId;

      const created = await strapi.db.query('plugin::siakad.materi-ajar').create({
        data,
      });

      const populated = await strapi.db.query('plugin::siakad.materi-ajar').findOne({
        where: { id: created.id },
        populate: ['jadwal', 'jadwal.matakuliah', 'file'],
      });

      ctx.body = { data: populated, message: 'Materi ajar berhasil ditambahkan' };
    } catch (error: any) {
      strapi.log.error('[siakad:materi-ajar] Error create:', error);
      ctx.throw(500, error.message || 'Gagal menambah materi ajar');
    }
  },

  /**
   * GET /siakad/mahasiswa/:mahasiswaId/materi-ajar
   * List materi ajar untuk mahasiswa berdasarkan KRS approved (jadwal yang diambil mahasiswa).
   * Query: tahunAkademik?, semester?, jadwalId? (optional filter)
   */
  async listByMahasiswa(ctx: any) {
    const { mahasiswaId } = ctx.params;
    const { tahunAkademik, semester, jadwalId } = ctx.query;

    try {
      // Ambil KRS yang sudah approved untuk mahasiswa ini
      const whereKrs: any = {
        mahasiswa: mahasiswaId,
        statusKrs: 'approved',
      };
      if (tahunAkademik) whereKrs.tahunAkademik = tahunAkademik;
      if (semester) whereKrs.semester = semester;

      const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
        where: whereKrs,
        populate: ['jadwal', 'jadwal.matakuliah'],
      });

      // Extract jadwal IDs dari KRS
      const jadwalIds = (krsList as any[])
        .filter((krs) => krs.jadwal)
        .map((krs) => {
          const jadwalId = krs.jadwal?.id ?? krs.jadwal;
          return Number(jadwalId);
        })
        .filter((id) => !isNaN(id));

      if (jadwalIds.length === 0) {
        return (ctx.body = { data: [], jadwalList: [] });
      }

      // Filter by jadwalId jika ada
      const filteredJadwalIds = jadwalId ? jadwalIds.filter((id) => Number(id) === Number(jadwalId)) : jadwalIds;

      if (filteredJadwalIds.length === 0) {
        return (ctx.body = { data: [], jadwalList: [] });
      }

      // Ambil materi ajar untuk jadwal-jadwal tersebut
      const list = await strapi.db.query('plugin::siakad.materi-ajar').findMany({
        where: { $or: filteredJadwalIds.map((id) => ({ jadwal: id })) } as any,
        populate: ['jadwal', 'jadwal.matakuliah', 'jadwal.dosen', 'file'],
        orderBy: [{ tanggal: 'desc' }, { pertemuanKe: 'asc' }, { createdAt: 'desc' }],
      });

      // Group by jadwal untuk response yang lebih rapi
      const jadwalMap = new Map();
      for (const krs of krsList as any[]) {
        const jadwal = krs.jadwal;
        if (jadwal) {
          const jadwalId = jadwal.id ?? jadwal;
          if (!jadwalMap.has(jadwalId)) {
            jadwalMap.set(jadwalId, {
              id: jadwalId,
              displayName: jadwal.displayName,
              matakuliah: jadwal.matakuliah,
              kelas: jadwal.kelas,
              tahunAkademik: krs.tahunAkademik,
              semester: krs.semester,
            });
          }
        }
      }

      ctx.body = {
        data: list,
        jadwalList: Array.from(jadwalMap.values()),
      };
    } catch (error: any) {
      strapi.log.error('[siakad:materi-ajar] Error listByMahasiswa:', error);
      ctx.throw(500, error.message || 'Gagal mengambil materi ajar');
    }
  },
});
