/**
 * Controller Absensi
 * Absensi perkuliahan per pertemuan per jadwal (hadir/izin/alfa)
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * GET /siakad/dosen/:dosenId/absensi
   * List mahasiswa + status absensi untuk satu jadwal dan satu tanggal. Query: jadwalId, tanggal (YYYY-MM-DD)
   */
  async getList(ctx: any) {
    const { dosenId } = ctx.params;
    const { jadwalId, tanggal } = ctx.query;

    if (!jadwalId || !tanggal) {
      return ctx.badRequest('jadwalId dan tanggal (YYYY-MM-DD) wajib diisi');
    }

    try {
      const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
        where: { id: jadwalId, dosen: dosenId, publishedAt: { $notNull: true } },
        populate: ['matakuliah'],
      });
      if (!jadwal) return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');

      const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
        where: { jadwal: jadwalId, statusKrs: 'approved' },
        populate: ['mahasiswa'],
      });

      const existingAbsensi = await strapi.db.query('plugin::siakad.absensi').findMany({
        where: { jadwal: jadwalId, tanggal } as any,
      });
      const statusByMhs = new Map<number, string>();
      for (const a of existingAbsensi as any[]) {
        const mhsId = a.mahasiswa?.id ?? a.mahasiswa;
        if (mhsId != null) statusByMhs.set(Number(mhsId), a.status);
      }

      const rows = (krsList as any[]).map((krs) => {
        const mhsId = krs.mahasiswa?.id ?? krs.mahasiswa;
        return {
          mahasiswa: krs.mahasiswa,
          status: statusByMhs.get(Number(mhsId)) ?? null,
        };
      });

      ctx.body = {
        data: {
          jadwal: { id: (jadwal as any).id, displayName: (jadwal as any).displayName, matakuliah: (jadwal as any).matakuliah, tanggal },
          rows,
        },
      };
    } catch (error: any) {
      strapi.log.error('[siakad:absensi] Error getList:', error);
      ctx.throw(500, error.message || 'Gagal mengambil data absensi');
    }
  },

  /**
   * POST /siakad/dosen/:dosenId/absensi
   * Simpan absensi satu pertemuan. Body: { jadwalId, tanggal (YYYY-MM-DD), items: [{ mahasiswaId, status }] }
   */
  async submit(ctx: any) {
    const { dosenId } = ctx.params;
    const body = ctx.request.body || {};
    const { jadwalId, tanggal, items } = body;

    if (!jadwalId || !tanggal || !Array.isArray(items)) {
      return ctx.badRequest('jadwalId, tanggal, dan items (array) wajib diisi');
    }

    try {
      const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
        where: { id: jadwalId, dosen: dosenId, publishedAt: { $notNull: true } },
      });
      if (!jadwal) return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');

      const validStatuses = ['hadir', 'izin', 'alfa'];
      for (const item of items) {
        const { mahasiswaId, status } = item;
        if (!mahasiswaId || !validStatuses.includes(status)) continue;

        const krs = await strapi.db.query('plugin::siakad.krs').findOne({
          where: { jadwal: jadwalId, mahasiswa: mahasiswaId, statusKrs: 'approved' },
        });
        if (!krs) continue;

        const existing = await strapi.db.query('plugin::siakad.absensi').findOne({
          where: { jadwal: jadwalId, tanggal, mahasiswa: mahasiswaId } as any,
        });

        if (existing) {
          await strapi.db.query('plugin::siakad.absensi').update({
            where: { id: existing.id },
            data: { status },
          });
        } else {
          await strapi.db.query('plugin::siakad.absensi').create({
            data: {
              jadwal: jadwalId,
              tanggal,
              mahasiswa: mahasiswaId,
              status,
            },
          });
        }
      }

      ctx.body = { data: { ok: true }, message: 'Absensi berhasil disimpan' };
    } catch (error: any) {
      strapi.log.error('[siakad:absensi] Error submit:', error);
      ctx.throw(500, error.message || 'Gagal menyimpan absensi');
    }
  },

  /**
   * GET /siakad/mahasiswa/:mahasiswaId/absensi
   * List absensi mahasiswa berdasarkan KRS approved (jadwal yang diambil mahasiswa).
   * Query: tahunAkademik?, semester?, jadwalId? (optional filter)
   */
  async listByMahasiswa(ctx: any) {
    const { mahasiswaId } = ctx.params;
    const { tahunAkademik, semester, jadwalId } = ctx.query;

    try {
      let documentId = String(mahasiswaId);

      let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({
        where: { documentId },
        select: ['id'],
      });

      if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaId))) {
        const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
          where: { id: mahasiswaId },
          select: ['documentId'],
        });
        if (mhs) documentId = (mhs as any).documentId;
      }

      // Ambil KRS yang sudah approved untuk mahasiswa ini
      const whereKrs: any = {
        mahasiswa: { documentId },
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
          const jId = krs.jadwal?.id ?? krs.jadwal;
          return Number(jId);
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

      // Ambil semua absensi untuk mahasiswa ini di jadwal-jadwal tersebut
      const absensiList = await strapi.db.query('plugin::siakad.absensi').findMany({
        where: {
          mahasiswa: { documentId },
          jadwal: { $in: filteredJadwalIds }
        } as any,
        populate: ['jadwal', 'jadwal.matakuliah'],
        orderBy: [{ tanggal: 'desc' }, { createdAt: 'desc' }],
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
              absensi: [],
            });
          }
        }
      }

      // Group absensi by jadwal
      for (const absensi of absensiList as any[]) {
        const jadwalId = absensi.jadwal?.id ?? absensi.jadwal;
        if (jadwalId && jadwalMap.has(jadwalId)) {
          jadwalMap.get(jadwalId).absensi.push({
            id: absensi.id,
            tanggal: absensi.tanggal,
            status: absensi.status,
          });
        }
      }

      // Hitung ringkasan per jadwal
      const result = Array.from(jadwalMap.values()).map((jadwal: any) => {
        const absensi = jadwal.absensi || [];
        const hadir = absensi.filter((a: any) => a.status === 'hadir').length;
        const izin = absensi.filter((a: any) => a.status === 'izin').length;
        const alfa = absensi.filter((a: any) => a.status === 'alfa').length;
        return {
          ...jadwal,
          ringkasan: {
            total: absensi.length,
            hadir,
            izin,
            alfa,
          },
        };
      });

      ctx.body = {
        data: result,
        jadwalList: Array.from(jadwalMap.values()).map((j: any) => ({
          id: j.id,
          displayName: j.displayName,
          matakuliah: j.matakuliah,
          kelas: j.kelas,
          tahunAkademik: j.tahunAkademik,
          semester: j.semester,
        })),
      };
    } catch (error: any) {
      strapi.log.error('[siakad:absensi] Error listByMahasiswa:', error);
      ctx.throw(500, error.message || 'Gagal mengambil absensi');
    }
  },
});
