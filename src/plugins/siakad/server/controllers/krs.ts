/**
 * Controller KRS
 * Handler untuk API endpoint KRS
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * POST /siakad/krs/validate
   * Validasi pengambilan KRS
   */
  async validate(ctx: any) {
    const { mahasiswaId, jadwalIds, tahunAkademik, semester } = ctx.request.body;

    if (!mahasiswaId || !jadwalIds || !tahunAkademik || !semester) {
      return ctx.badRequest('mahasiswaId, jadwalIds, tahunAkademik, dan semester wajib diisi');
    }

    try {
      const result = await strapi.plugin('siakad').service('krs').validateKRS(
        mahasiswaId,
        jadwalIds,
        tahunAkademik,
        semester
      );
      ctx.body = { data: result };
    } catch (error: any) {
      ctx.throw(500, error.message);
    }
  },

  /**
   * POST /siakad/krs/ajukan
   * Ajukan KRS
   */
  async ajukan(ctx: any) {
    const { mahasiswaId, jadwalIds, tahunAkademik, semester } = ctx.request.body;

    if (!mahasiswaId || !jadwalIds || !tahunAkademik || !semester) {
      return ctx.badRequest('mahasiswaId, jadwalIds, tahunAkademik, dan semester wajib diisi');
    }

    try {
      const result = await strapi.plugin('siakad').service('krs').ajukanKRS(
        mahasiswaId,
        jadwalIds,
        tahunAkademik,
        semester
      );

      if (!result.success) {
        return ctx.badRequest(result.errors.join(', '));
      }

      ctx.body = { data: result };
    } catch (error: any) {
      ctx.throw(500, error.message);
    }
  },

  /**
   * POST /siakad/krs/:id/approve
   * Approve KRS
   */
  async approve(ctx: any) {
    const { id } = ctx.params;
    const { dosenId, catatan } = ctx.request.body;

    if (!dosenId) {
      return ctx.badRequest('dosenId wajib diisi');
    }

    try {
      const result = await strapi.plugin('siakad').service('krs').approveKRS(id, dosenId, catatan);
      ctx.body = { data: result, message: 'KRS berhasil disetujui' };
    } catch (error: any) {
      ctx.throw(400, error.message);
    }
  },

  /**
   * POST /siakad/krs/:id/fix
   * Perbaiki KRS yang matakuliah/jadwal-nya kosong
   */
  async fix(ctx: any) {
    const { id } = ctx.params;

    try {
      const krs = await strapi.db.query('plugin::siakad.krs').findOne({
        where: { id },
        populate: ['matakuliah', 'jadwal'],
      });

      if (!krs) {
        return ctx.notFound('KRS tidak ditemukan');
      }

      const krsData = krs as any;
      let needsUpdate = false;
      const updateData: any = {};

      // Extract matakuliah ID
      let matakuliahId: number | null = null;
      if (krsData.matakuliah) {
        if (typeof krsData.matakuliah === 'number') {
          matakuliahId = krsData.matakuliah;
        } else if (krsData.matakuliah?.id) {
          matakuliahId = krsData.matakuliah.id;
        }
      }

      // Jika matakuliah kosong, coba cari dari raw query
      if (!matakuliahId) {
        try {
          const rawKrs = await strapi.db.connection.raw(
            `SELECT matakuliah_id FROM siakad_krs WHERE id = ? LIMIT 1`,
            [id]
          );
          if (rawKrs && Array.isArray(rawKrs) && rawKrs[0] && rawKrs[0].length > 0) {
            const fkValue = rawKrs[0][0]?.matakuliah_id;
            if (fkValue) {
              matakuliahId = Number(fkValue);
              updateData.matakuliah = matakuliahId;
              needsUpdate = true;
            }
          }
        } catch (rawErr: any) {
          strapi.log.warn(`[KRS Controller] Raw query failed:`, rawErr.message);
        }
      }

      if (!matakuliahId) {
        return ctx.badRequest('Mata kuliah tidak ditemukan di KRS');
      }

      // Cek apakah jadwal sudah ada
      let jadwalId: number | null = null;
      if (krsData.jadwal) {
        if (typeof krsData.jadwal === 'number') {
          jadwalId = krsData.jadwal;
        } else if (krsData.jadwal?.id) {
          jadwalId = krsData.jadwal.id;
        }
      }

      // Jika jadwal kosong, cari yang sesuai
      if (!jadwalId && matakuliahId && krsData.tahunAkademik && krsData.semester) {
        const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
          where: {
            matakuliah: matakuliahId,
            tahunAkademik: krsData.tahunAkademik,
            semester: krsData.semester,
            statusJadwal: 'aktif',
            publishedAt: { $notNull: true },
          },
          orderBy: [{ createdAt: 'desc' }],
        });

        if (jadwal) {
          jadwalId = (jadwal as any).id;
          updateData.jadwal = jadwalId;
          needsUpdate = true;
        }
      }

      if (!needsUpdate) {
        return ctx.body = {
          data: krs,
          message: 'KRS sudah lengkap, tidak perlu diperbaiki'
        };
      }

      const updated = await strapi.db.query('plugin::siakad.krs').update({
        where: { id },
        data: updateData,
      });

      ctx.body = {
        data: updated,
        message: 'KRS berhasil diperbaiki',
        fixed: updateData,
      };
    } catch (error: any) {
      strapi.log.error('[KRS Controller] Error fixing KRS:', error);
      ctx.throw(500, error.message || 'Gagal memperbaiki KRS');
    }
  },

  /**
   * POST /siakad/krs/:id/reject
   * Reject KRS
   */
  async reject(ctx: any) {
    const { id } = ctx.params;
    const { dosenId, catatan } = ctx.request.body;

    if (!dosenId || !catatan) {
      return ctx.badRequest('dosenId dan catatan wajib diisi');
    }

    try {
      const result = await strapi.plugin('siakad').service('krs').rejectKRS(id, dosenId, catatan);
      ctx.body = { data: result, message: 'KRS ditolak' };
    } catch (error: any) {
      ctx.throw(400, error.message);
    }
  },

  /**
   * GET /siakad/krs
   * List semua KRS (admin) - query: tahunAkademik, semester, statusKrs, mahasiswaId
   */
  async list(ctx: any) {
    const { tahunAkademik, semester, statusKrs, mahasiswaId } = ctx.query;
    try {
      const result = await strapi.plugin('siakad').service('krs').listKRS({
        tahunAkademik,
        semester,
        statusKrs,
        mahasiswaId,
      });
      ctx.body = { data: result };
    } catch (error: any) {
      ctx.throw(500, error.message);
    }
  },

  /**
   * GET /siakad/krs/mahasiswa/:mahasiswaId
   * Dapatkan KRS mahasiswa
   */
  async byMahasiswa(ctx: any) {
    const { mahasiswaId } = ctx.params;
    const { tahunAkademik, semester } = ctx.query;

    try {
      const result = await strapi.plugin('siakad').service('krs').getKRSMahasiswa(
        mahasiswaId,
        tahunAkademik,
        semester
      );
      ctx.body = { data: result };
    } catch (error: any) {
      ctx.throw(500, error.message);
    }
  },

  /**
   * GET /siakad/krs/dosen-wali/:dosenId
   * Dapatkan KRS pending mahasiswa wali (untuk persetujuan dosen)
   */
  async byDosenWali(ctx: any) {
    const { dosenId } = ctx.params;
    const { tahunAkademik, semester, statusKrs } = ctx.query;

    try {
      const result = await strapi.plugin('siakad').service('krs').getKRSByDosenWali(
        dosenId,
        tahunAkademik,
        semester,
        statusKrs
      );
      ctx.body = { data: result };
    } catch (error: any) {
      ctx.throw(500, error.message);
    }
  },

  /**
   * GET /siakad/krs/batas-sks
   * Hitung batas SKS berdasarkan IPK
   */
  async batasSks(ctx: any) {
    const { ipk } = ctx.query;

    if (ipk === undefined) {
      return ctx.badRequest('ipk wajib diisi');
    }

    const batasSks = strapi.plugin('siakad').service('krs').hitungBatasSks(parseFloat(ipk));
    ctx.body = { data: { ipk: parseFloat(ipk), batasSks } };
  },

  /**
   * POST /siakad/krs/bulk-approve
   */
  async bulkApprove(ctx: any) {
    const { krsIds, dosenId, catatan } = ctx.request.body;
    if (!krsIds || !Array.isArray(krsIds) || !dosenId) {
      return ctx.badRequest('krsIds (array) and dosenId are required');
    }
    try {
      const result = await strapi.plugin('siakad').service('krs').bulkApprove(krsIds, dosenId, catatan);
      ctx.body = { data: result };
    } catch (error: any) {
      ctx.throw(500, error.message);
    }
  },

  /**
   * POST /siakad/krs/bulk-reject
   */
  async bulkReject(ctx: any) {
    const { krsIds, dosenId, catatan } = ctx.request.body;
    if (!krsIds || !Array.isArray(krsIds) || !dosenId || !catatan) {
      return ctx.badRequest('krsIds (array), dosenId, and catatan are required');
    }
    try {
      const result = await strapi.plugin('siakad').service('krs').bulkReject(krsIds, dosenId, catatan);
      ctx.body = { data: result };
    } catch (error: any) {
      ctx.throw(500, error.message);
    }
  },
});
