/**
 * Controller Jadwal
 * Handler untuk API endpoint Jadwal
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * GET /siakad/jadwal/mahasiswa/:mahasiswaId
   * Dapatkan jadwal kuliah mahasiswa berdasarkan KRS yang sudah approved
   * Query params: tahunAkademik, semester
   * Jadwal dengan nilai final (matakuliah selesai) otomatis tidak ditampilkan
   */
  async byMahasiswa(ctx: any) {
    const { mahasiswaId } = ctx.params;
    const { tahunAkademik, semester } = ctx.query;
    
    try {
      const where: any = { 
        mahasiswa: mahasiswaId,
        statusKrs: 'approved',
      };
      
      if (tahunAkademik) where.tahunAkademik = tahunAkademik;
      if (semester) where.semester = semester;

      const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
        where,
        populate: ['matakuliah', 'jadwal', 'jadwal.dosen'],
      });

      const jadwalList: any[] = [];
      for (const krs of krsList) {
        if (!krs.jadwal) continue;
        const k = krs as any;
        const mkId = k.matakuliah?.id ?? k.matakuliah;
        const ta = k.tahunAkademik;
        const sem = k.semester;
        // Cek apakah mahasiswa sudah punya nilai final untuk matakuliah ini
        const nilaiFinal = await strapi.db.query('plugin::siakad.nilai').findOne({
          where: {
            mahasiswa: mahasiswaId,
            matakuliah: mkId,
            tahunAkademik: ta,
            semester: sem,
            statusNilai: 'final',
          },
        });
        if (nilaiFinal) continue; // Sembunyikan jadwal jika nilai sudah final

        // Sembunyikan jadwal jika semester sudah lewat
        const semesterService = strapi.plugin('siakad').service('semester') as { isSemesterEnded: (ta: string, sem: string) => boolean };
        if (semesterService.isSemesterEnded(ta, sem)) continue;

        jadwalList.push({
          ...krs.jadwal,
          matakuliah: krs.matakuliah,
          krsId: krs.id,
        });
      }

      ctx.body = { data: jadwalList };
    } catch (error: any) {
      strapi.log.error('[siakad:jadwal] Error getting jadwal by mahasiswa:', error);
      ctx.throw(500, error.message || 'Gagal mengambil jadwal kuliah');
    }
  },

  /**
   * GET /siakad/jadwal/dosen/:dosenId
   * Dapatkan jadwal mengajar dosen
   * Query params: tahunAkademik, semester, includeEnded (untuk Input Nilai - tampilkan jadwal semester lama agar bisa lihat history)
   */
  async byDosen(ctx: any) {
    const { dosenId } = ctx.params;
    const { tahunAkademik, semester, includeEnded } = ctx.query;
    const skipSemesterEndedFilter = includeEnded === 'true' || includeEnded === true;

    try {
      const where: any = {
        dosen: dosenId,
        statusJadwal: 'aktif',
        publishedAt: { $notNull: true },
      };
      if (tahunAkademik) where.tahunAkademik = tahunAkademik;
      if (semester) where.semester = semester;

      const rawList = await strapi.db.query('plugin::siakad.jadwal').findMany({
        where,
        populate: ['matakuliah', 'dosen'],
        orderBy: [{ hari: 'asc' }, { jamMulai: 'asc' }],
      });

      const jadwalList: any[] = [];
      for (const jadwal of rawList) {
        const j = jadwal as any;
        const jadwalId = j.id;
        const mkId = j.matakuliah?.id ?? j.matakuliah;
        const ta = j.tahunAkademik;
        const sem = j.semester;
        // Ambil semua mahasiswa di jadwal ini (KRS approved)
        const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
          where: { jadwal: jadwalId, statusKrs: 'approved' },
          populate: ['mahasiswa'],
        });
        if (krsList.length === 0) {
          const semesterService = strapi.plugin('siakad').service('semester') as { isSemesterEnded: (ta: string, sem: string) => boolean };
          if (skipSemesterEndedFilter || !semesterService.isSemesterEnded(ta, sem)) jadwalList.push(jadwal);
          continue;
        }
        let semuaFinal = true;
        for (const krs of krsList) {
          const mhsId = (krs as any).mahasiswa?.id ?? (krs as any).mahasiswa;
          const nilai = await strapi.db.query('plugin::siakad.nilai').findOne({
            where: {
              mahasiswa: mhsId,
              matakuliah: mkId,
              tahunAkademik: ta,
              semester: sem,
              statusNilai: 'final',
            },
          });
          if (!nilai) {
            semuaFinal = false;
            break;
          }
        }
        const tampilkan = skipSemesterEndedFilter
          ? true
          : !semuaFinal && !(strapi.plugin('siakad').service('semester') as { isSemesterEnded: (ta: string, sem: string) => boolean }).isSemesterEnded(ta, sem);
        if (tampilkan) jadwalList.push(jadwal);
      }

      ctx.body = { data: jadwalList };
    } catch (error: any) {
      strapi.log.error('[siakad:jadwal] Error getting jadwal by dosen:', error);
      ctx.throw(500, error.message || 'Gagal mengambil jadwal mengajar');
    }
  },
});
