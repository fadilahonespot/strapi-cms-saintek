/**
 * Controller Dosen
 * Handler untuk API endpoint Dosen (portal dosen)
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * GET /siakad/dosen/by-nidn/:nidn
   * Cari dosen berdasarkan NIDN (username login dosen)
   */
  async findByNidn(ctx: any) {
    const { nidn } = ctx.params;

    try {
      const dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
        where: {
          nidn,
          publishedAt: { $notNull: true },
        },
        populate: ['programs', 'user'],
      });

      if (!dosen) {
        return ctx.notFound('Dosen tidak ditemukan');
      }

      ctx.body = { data: dosen };
    } catch (error: any) {
      strapi.log.error('[siakad:dosen] Error findByNidn:', error);
      ctx.throw(500, error.message || 'Gagal mengambil data dosen');
    }
  },

  /**
   * GET /siakad/dosen/:dosenId/mahasiswa-wali
   * Daftar mahasiswa wali — selalu dari tabel mahasiswa (WHERE dosenWali = dosenId).
   * Sumber data satu arah: mahasiswa.dosenWali. Relasi mahasiswaWali di dosen hanya inverse (mappedBy).
   */
  async getMahasiswaWali(ctx: any) {
    const { dosenId } = ctx.params;

    try {
      const list = await strapi.db.query('plugin::siakad.mahasiswa').findMany({
        where: {
          dosenWali: dosenId,
          publishedAt: { $notNull: true },
        },
        populate: ['program'],
        orderBy: [{ nim: 'asc' }],
      });

      ctx.body = { data: list };
    } catch (error: any) {
      strapi.log.error('[siakad:dosen] Error getMahasiswaWali:', error);
      ctx.throw(500, error.message || 'Gagal mengambil daftar mahasiswa wali');
    }
  },

  /**
   * POST /siakad/dosen/:dosenId/mahasiswa-wali/:mahasiswaId/lepas
   * Lepas mahasiswa dari dosen wali (set mahasiswa.dosenWali = null).
   * Hanya boleh jika mahasiswa saat ini memang dosen walinya = dosenId.
   */
  async lepasMahasiswaWali(ctx: any) {
    const { dosenId, mahasiswaId } = ctx.params;

    try {
      const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
        where: { id: mahasiswaId },
      });

      if (!mahasiswa) {
        return ctx.notFound('Mahasiswa tidak ditemukan');
      }

      const raw = mahasiswa as any;
      const currentDosenWaliId = raw.dosenWali?.id ?? raw.dosenWali;
      if (currentDosenWaliId == null) {
        return ctx.badRequest('Mahasiswa tidak memiliki dosen wali');
      }
      if (Number(currentDosenWaliId) !== Number(dosenId)) {
        return ctx.forbidden('Mahasiswa ini bukan bimbingan Anda');
      }

      await strapi.db.query('plugin::siakad.mahasiswa').update({
        where: { id: mahasiswaId },
        data: { dosenWali: null },
      });

      ctx.body = { data: { ok: true }, message: 'Mahasiswa berhasil dilepas dari dosen wali' };
    } catch (error: any) {
      strapi.log.error('[siakad:dosen] Error lepasMahasiswaWali:', error);
      ctx.throw(500, error.message || 'Gagal melepas mahasiswa wali');
    }
  },

  /**
   * GET /siakad/dosen/:dosenId/statistik
   * Statistik untuk dashboard dosen. Query: tahunAkademik, semester (opsional, untuk SKS per semester)
   */
  async getStatistik(ctx: any) {
    const { dosenId } = ctx.params;
    const { tahunAkademik, semester } = ctx.query;

    try {
      const [jumlahMahasiswaWali, krsApproved, krsRejected, jadwalList] = await Promise.all([
        strapi.db.query('plugin::siakad.mahasiswa').count({
          where: { dosenWali: dosenId, publishedAt: { $notNull: true } },
        }),
        strapi.db.query('plugin::siakad.krs').count({
          where: { approvedBy: dosenId, statusKrs: 'approved' },
        }),
        strapi.db.query('plugin::siakad.krs').count({
          where: { approvedBy: dosenId, statusKrs: 'rejected' },
        }),
        (async () => {
          const where: any = { dosen: dosenId, statusJadwal: 'aktif', publishedAt: { $notNull: true } };
          if (tahunAkademik) where.tahunAkademik = tahunAkademik;
          if (semester) where.semester = semester;
          return strapi.db.query('plugin::siakad.jadwal').findMany({
            where,
            populate: ['matakuliah'],
          });
        })(),
      ]);

      const seenMk = new Set<number>();
      let totalSks = 0;
      let jumlahMatakuliah = 0;
      for (const j of jadwalList as any[]) {
        const mk = j.matakuliah;
        const id = mk?.id ?? mk;
        if (id && !seenMk.has(id)) {
          seenMk.add(id);
          totalSks += Number(mk?.sks ?? 0) || 0;
          jumlahMatakuliah += 1;
        }
      }

      ctx.body = {
        data: {
          jumlahMahasiswaWali,
          krsDisetujui: krsApproved,
          krsDitolak: krsRejected,
          totalSks,
          jumlahMatakuliah,
          jumlahJadwal: jadwalList.length,
        },
      };
    } catch (error: any) {
      strapi.log.error('[siakad:dosen] Error getStatistik:', error);
      ctx.throw(500, error.message || 'Gagal mengambil statistik');
    }
  },

  /**
   * GET /siakad/dosen/:dosenId/surat-keterangan-mengajar
   * Data untuk surat keterangan mengajar (daftar matakuliah yang diampu). Query: tahunAkademik, semester
   */
  async getSuratKeteranganMengajar(ctx: any) {
    const { dosenId } = ctx.params;
    const { tahunAkademik, semester } = ctx.query;

    if (!tahunAkademik || !semester) {
      return ctx.badRequest('tahunAkademik dan semester wajib diisi');
    }

    try {
      const dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
        where: { id: dosenId, publishedAt: { $notNull: true } },
      });
      if (!dosen) return ctx.notFound('Dosen tidak ditemukan');

      const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
        where: {
          dosen: dosenId,
          tahunAkademik,
          semester,
          statusJadwal: 'aktif',
          publishedAt: { $notNull: true },
        },
        populate: ['matakuliah'],
        orderBy: [{ hari: 'asc' }, { jamMulai: 'asc' }],
      });

      const dosenData = dosen as any;
      ctx.body = {
        data: {
          dosen: {
            nama: dosenData.nama,
            nidn: dosenData.nidn,
            gelarDepan: dosenData.gelarDepan,
            gelarBelakang: dosenData.gelarBelakang,
          },
          tahunAkademik,
          semester,
          jadwal: jadwalList,
        },
      };
    } catch (error: any) {
      strapi.log.error('[siakad:dosen] Error getSuratKeteranganMengajar:', error);
      ctx.throw(500, error.message || 'Gagal mengambil data surat');
    }
  },

  /**
   * GET /siakad/dosen/:dosenId/mahasiswa-per-matakuliah
   * Daftar mahasiswa yang mengambil matakuliah yang diampu (dari KRS approved).
   * Query: tahunAkademik, semester, jadwalId (opsional)
   */
  async getMahasiswaPerMatakuliah(ctx: any) {
    const { dosenId } = ctx.params;
    const { tahunAkademik, semester, jadwalId } = ctx.query;

    if (!tahunAkademik || !semester) {
      return ctx.badRequest('tahunAkademik dan semester wajib diisi');
    }

    try {
      const jadwalWhere: any = {
        dosen: dosenId,
        tahunAkademik,
        semester,
        statusJadwal: 'aktif',
        publishedAt: { $notNull: true },
      };
      if (jadwalId) jadwalWhere.id = jadwalId;

      const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
        where: jadwalWhere,
        populate: ['matakuliah'],
        orderBy: [{ hari: 'asc' }, { jamMulai: 'asc' }],
      });

      const result = [];
      for (const jadwal of jadwalList as any[]) {
        const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
          where: {
            jadwal: jadwal.id,
            statusKrs: 'approved',
          },
          populate: ['mahasiswa'],
        });
        const mahasiswaList = (krsList as any[]).map((k) => ({
          ...(k.mahasiswa && typeof k.mahasiswa === 'object' ? k.mahasiswa : { id: k.mahasiswa }),
          krsId: k.id,
        }));
        result.push({
          jadwal: {
            id: jadwal.id,
            displayName: jadwal.displayName,
            tahunAkademik: jadwal.tahunAkademik,
            semester: jadwal.semester,
            hari: jadwal.hari,
            jamMulai: jadwal.jamMulai,
            jamSelesai: jadwal.jamSelesai,
            ruangan: jadwal.ruangan,
            kelas: jadwal.kelas,
          },
          matakuliah: jadwal.matakuliah,
          mahasiswa: mahasiswaList,
        });
      }

      ctx.body = { data: result };
    } catch (error: any) {
      strapi.log.error('[siakad:dosen] Error getMahasiswaPerMatakuliah:', error);
      ctx.throw(500, error.message || 'Gagal mengambil daftar mahasiswa');
    }
  },

  /**
   * GET /siakad/dosen/:dosenId/nilai-input
   * List mahasiswa + nilai existing untuk input nilai. Query: jadwalId (wajib)
   * Hanya menampilkan nilai yang statusNilai != 'final' atau belum ada nilai.
   * Return deadlineNilai, isLewatDeadline untuk informasi batas pengisian.
   */
  async getNilaiInputList(ctx: any) {
    const { dosenId } = ctx.params;
    const { jadwalId } = ctx.query;

    if (!jadwalId) return ctx.badRequest('jadwalId wajib diisi');

    try {
      const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
        where: { id: jadwalId, dosen: dosenId, publishedAt: { $notNull: true } },
        populate: ['matakuliah'],
      });
      if (!jadwal) return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');

      const jadwalData = jadwal as any;
      const semesterService = strapi.plugin('siakad').service('semester') as { getSemesterInfo: (ta: string, sem: string) => { deadlineFormatted: string; isLewatDeadline: boolean } | null };
      const semesterInfo = semesterService.getSemesterInfo(jadwalData.tahunAkademik, jadwalData.semester);
      const deadlineNilai = semesterInfo?.deadlineFormatted ?? null;
      const isLewatDeadline = semesterInfo?.isLewatDeadline ?? false;
      const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
        where: { jadwal: jadwalId, statusKrs: 'approved' },
        populate: ['mahasiswa'],
      });

      const rows = [];
      for (const krs of krsList as any[]) {
        const mhsId = krs.mahasiswa?.id ?? krs.mahasiswa;
        const mkId = jadwalData.matakuliah?.id ?? jadwalData.matakuliah;
        const nilai = await strapi.db.query('plugin::siakad.nilai').findOne({
          where: {
            mahasiswa: mhsId,
            matakuliah: mkId,
            tahunAkademik: jadwalData.tahunAkademik,
            semester: jadwalData.semester,
          },
        });
        
        // Hanya tambahkan ke list jika nilai belum final atau belum ada nilai
        if (!nilai || (nilai as any).statusNilai !== 'final') {
          rows.push({
            mahasiswa: krs.mahasiswa,
            matakuliah: jadwalData.matakuliah,
            tahunAkademik: jadwalData.tahunAkademik,
            semester: jadwalData.semester,
            nilai: nilai || null,
          });
        }
      }

      ctx.body = {
        data: {
          jadwal: {
            id: jadwalData.id,
            displayName: jadwalData.displayName,
            matakuliah: jadwalData.matakuliah,
            tahunAkademik: jadwalData.tahunAkademik,
            semester: jadwalData.semester,
          },
          deadlineNilai,
          isLewatDeadline,
          rows,
        },
      };
    } catch (error: any) {
      strapi.log.error('[siakad:dosen] Error getNilaiInputList:', error);
      ctx.throw(500, error.message || 'Gagal mengambil data nilai');
    }
  },

  /**
   * GET /siakad/dosen/:dosenId/nilai-history
   * List nilai final (history) termasuk nilai kosong (belum diisi, deadline terlewat)
   */
  async getNilaiHistory(ctx: any) {
    const { dosenId } = ctx.params;
    const { jadwalId } = ctx.query;

    if (!jadwalId) return ctx.badRequest('jadwalId wajib diisi');

    try {
      const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
        where: { id: jadwalId, dosen: dosenId, publishedAt: { $notNull: true } },
        populate: ['matakuliah'],
      });
      if (!jadwal) return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');

      const jadwalData = jadwal as any;
      const ta = jadwalData.tahunAkademik;
      const sem = jadwalData.semester;
      const semesterService = strapi.plugin('siakad').service('semester') as { isPastDeadlineNilai: (ta: string, sem: string) => boolean };
      const isLewatDeadline = semesterService.isPastDeadlineNilai(ta, sem);

      const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
        where: { jadwal: jadwalId, statusKrs: 'approved' },
        populate: ['mahasiswa'],
      });

      const rows = [];
      for (const krs of krsList as any[]) {
        const mhsId = krs.mahasiswa?.id ?? krs.mahasiswa;
        const mkId = jadwalData.matakuliah?.id ?? jadwalData.matakuliah;
        const nilai = await strapi.db.query('plugin::siakad.nilai').findOne({
          where: {
            mahasiswa: mhsId,
            matakuliah: mkId,
            tahunAkademik: ta,
            semester: sem,
            statusNilai: 'final',
          },
        });

        if (nilai) {
          rows.push({
            mahasiswa: krs.mahasiswa,
            matakuliah: jadwalData.matakuliah,
            tahunAkademik: ta,
            semester: sem,
            nilai,
          });
        } else if (isLewatDeadline) {
          rows.push({
            mahasiswa: krs.mahasiswa,
            matakuliah: jadwalData.matakuliah,
            tahunAkademik: ta,
            semester: sem,
            nilai: {
              nilaiTugas: null,
              nilaiUts: null,
              nilaiUas: null,
              nilaiAkhir: 0,
              grade: 'E',
              bobot: 0,
              statusNilai: 'kosong',
              _isKosong: true,
            },
          });
        }
      }

      ctx.body = {
        data: {
          jadwal: {
            id: jadwalData.id,
            displayName: jadwalData.displayName,
            matakuliah: jadwalData.matakuliah,
            tahunAkademik: jadwalData.tahunAkademik,
            semester: jadwalData.semester,
          },
          rows,
        },
      };
    } catch (error: any) {
      strapi.log.error('[siakad:dosen] Error getNilaiHistory:', error);
      ctx.throw(500, error.message || 'Gagal mengambil history nilai');
    }
  },

  /**
   * POST /siakad/dosen/:dosenId/nilai-input
   * Input/update nilai. Body: mahasiswaId, matakuliahId, tahunAkademik, semester, nilaiTugas?, nilaiUts?, nilaiUas?, statusNilai?
   */
  async submitNilai(ctx: any) {
    const { dosenId } = ctx.params;
    const body = ctx.request.body || {};
    const { mahasiswaId, matakuliahId, tahunAkademik, semester, nilaiTugas, nilaiUts, nilaiUas, statusNilai } = body;

    if (!mahasiswaId || !matakuliahId || !tahunAkademik || !semester) {
      return ctx.badRequest('mahasiswaId, matakuliahId, tahunAkademik, semester wajib diisi');
    }

    const semesterService = strapi.plugin('siakad').service('semester') as { isPastDeadlineNilai: (ta: string, sem: string) => boolean };
    if (semesterService.isPastDeadlineNilai(tahunAkademik, semester)) {
      return ctx.forbidden(
        'Batas waktu pengisian nilai telah berakhir. Nilai yang belum diisi akan tercatat kosong.'
      );
    }

    try {
      const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
        where: {
          dosen: dosenId,
          matakuliah: matakuliahId,
          tahunAkademik,
          semester,
          publishedAt: { $notNull: true },
        },
      });
      if (!jadwal) return ctx.forbidden('Anda tidak mengampu matakuliah ini di semester tersebut');

      const krs = await strapi.db.query('plugin::siakad.krs').findOne({
        where: {
          mahasiswa: mahasiswaId,
          matakuliah: matakuliahId,
          tahunAkademik,
          semester,
          statusKrs: 'approved',
        },
      });
      if (!krs) return ctx.badRequest('Mahasiswa tidak terdaftar di kelas ini (KRS approved)');

      const existing = await strapi.db.query('plugin::siakad.nilai').findOne({
        where: {
          mahasiswa: mahasiswaId,
          matakuliah: matakuliahId,
          tahunAkademik,
          semester,
        },
      });

      // Cegah update jika nilai sudah final
      if (existing && (existing as any).statusNilai === 'final') {
        return ctx.forbidden('Nilai sudah final dan tidak dapat diubah. Silakan lihat di history nilai.');
      }

      const ex = existing as any;
      const payload: any = {
        nilaiTugas: nilaiTugas != null ? Number(nilaiTugas) : undefined,
        nilaiUts: nilaiUts != null ? Number(nilaiUts) : undefined,
        nilaiUas: nilaiUas != null ? Number(nilaiUas) : undefined,
        statusNilai: statusNilai || undefined,
      };
      const nilaiService = strapi.plugin('siakad').service('nilai') as any;

      if (existing) {
        const toUpdate: any = {};
        if (payload.nilaiTugas !== undefined) toUpdate.nilaiTugas = payload.nilaiTugas;
        else if (ex.nilaiTugas != null) toUpdate.nilaiTugas = ex.nilaiTugas;
        if (payload.nilaiUts !== undefined) toUpdate.nilaiUts = payload.nilaiUts;
        else if (ex.nilaiUts != null) toUpdate.nilaiUts = ex.nilaiUts;
        if (payload.nilaiUas !== undefined) toUpdate.nilaiUas = payload.nilaiUas;
        else if (ex.nilaiUas != null) toUpdate.nilaiUas = ex.nilaiUas;
        if (payload.statusNilai) toUpdate.statusNilai = payload.statusNilai;
        if (Object.keys(toUpdate).length === 0) {
          return ctx.body = { data: existing, message: 'Tidak ada perubahan' };
        }
        const tugas = Number(toUpdate.nilaiTugas ?? ex.nilaiTugas ?? 0);
        const uts = Number(toUpdate.nilaiUts ?? ex.nilaiUts ?? 0);
        const uas = Number(toUpdate.nilaiUas ?? ex.nilaiUas ?? 0);
        const { nilaiAkhir, grade, bobot } = nilaiService.hitungNilaiAkhirDanGrade(tugas, uts, uas);
        toUpdate.nilaiAkhir = nilaiAkhir;
        toUpdate.grade = grade;
        toUpdate.bobot = bobot;
        const updated = await strapi.db.query('plugin::siakad.nilai').update({
          where: { id: existing.id },
          data: toUpdate,
        });
        ctx.body = { data: updated, message: 'Nilai berhasil diupdate' };
      } else {
        const tugas = Number(payload.nilaiTugas ?? 0);
        const uts = Number(payload.nilaiUts ?? 0);
        const uas = Number(payload.nilaiUas ?? 0);
        const { nilaiAkhir, grade, bobot } = nilaiService.hitungNilaiAkhirDanGrade(tugas, uts, uas);
        const created = await strapi.db.query('plugin::siakad.nilai').create({
          data: {
            mahasiswa: mahasiswaId,
            matakuliah: matakuliahId,
            tahunAkademik,
            semester,
            nilaiTugas: payload.nilaiTugas ?? 0,
            nilaiUts: payload.nilaiUts ?? 0,
            nilaiUas: payload.nilaiUas ?? 0,
            nilaiAkhir,
            grade,
            bobot,
            statusNilai: payload.statusNilai || 'proses',
          },
        });
        ctx.body = { data: created, message: 'Nilai berhasil disimpan' };
      }
    } catch (error: any) {
      strapi.log.error('[siakad:dosen] Error submitNilai:', error);
      ctx.throw(500, error.message || 'Gagal menyimpan nilai');
    }
  },

  /**
   * GET /siakad/dosen/:dosenId/laporan-mengajar
   * Ringkasan: matakuliah yang diampu, SKS, jumlah mahasiswa, semester. Query: tahunAkademik, semester
   */
  async getLaporanMengajar(ctx: any) {
    const { dosenId } = ctx.params;
    const { tahunAkademik, semester } = ctx.query;

    try {
      const where: any = { dosen: dosenId, publishedAt: { $notNull: true } };
      if (tahunAkademik) where.tahunAkademik = tahunAkademik;
      if (semester) where.semester = semester;

      const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
        where,
        populate: ['matakuliah'],
        orderBy: [{ tahunAkademik: 'desc' }, { semester: 'desc' }, { hari: 'asc' }],
      });

      const rows = [];
      for (const j of jadwalList as any[]) {
        const jadwalId = j.id;
        const mk = j.matakuliah;
        const sks = mk?.sks ?? 0;
        const countKrs = await strapi.db.query('plugin::siakad.krs').count({
          where: { jadwal: jadwalId, statusKrs: 'approved' },
        });
        rows.push({
          jadwalId: j.id,
          matakuliah: mk,
          displayName: j.displayName,
          tahunAkademik: j.tahunAkademik,
          semester: j.semester,
          kelas: j.kelas,
          sks,
          jumlahMahasiswa: countKrs,
        });
      }

      const totalSks = rows.reduce((sum, r) => sum + (r.sks || 0), 0);
      ctx.body = {
        data: {
          rows,
          totalSks,
          totalMatakuliah: rows.length,
        },
      };
    } catch (error: any) {
      strapi.log.error('[siakad:dosen] Error getLaporanMengajar:', error);
      ctx.throw(500, error.message || 'Gagal mengambil laporan mengajar');
    }
  },
});
