/**
 * Service Nilai
 * Business logic untuk pengelolaan nilai dan kalkulasi IPK
 */

import type { Core } from '@strapi/strapi';

// Bobot nilai untuk kalkulasi IPK
const BOBOT_NILAI: Record<string, number> = {
  'A': 4.0,
  'A_MINUS': 3.7,
  'B_PLUS': 3.3,
  'B': 3.0,
  'B_MINUS': 2.7,
  'C_PLUS': 2.3,
  'C': 2.0,
  'C_MINUS': 1.7,
  'D': 1.0,
  'E': 0,
};

// Grade minimal untuk lulus
const GRADE_LULUS = ['A', 'A_MINUS', 'B_PLUS', 'B', 'B_MINUS', 'C_PLUS', 'C'];

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * Hitung IPK mahasiswa
   */
  async hitungIPK(mahasiswaId: number | string) {
    // Ambil semua nilai final mahasiswa
    const nilaiList = await strapi.db.query('plugin::siakad.nilai').findMany({
      where: {
        mahasiswa: mahasiswaId,
        statusNilai: 'final',
      },
      populate: ['matakuliah'],
    });

    let totalBobot = 0;
    let totalSks = 0;

    for (const n of nilaiList) {
      const sks = (n as any).matakuliah?.sks || 0;
      const bobot = BOBOT_NILAI[(n as any).grade] || 0;
      totalBobot += bobot * sks;
      totalSks += sks;
    }

    const ipk = totalSks > 0 ? parseFloat((totalBobot / totalSks).toFixed(2)) : 0;

    // Update IPK dan total SKS di mahasiswa
    await strapi.db.query('plugin::siakad.mahasiswa').update({
      where: { id: mahasiswaId },
      data: { ipk, totalSks },
    });

    strapi.log.info(`[SIAKAD] IPK calculated for mahasiswa ${mahasiswaId}: ${ipk} (${totalSks} SKS)`);

    return { ipk, totalSks, jumlahMatakuliah: nilaiList.length };
  },

  /**
   * Hitung IPS (Indeks Prestasi Semester)
   */
  async hitungIPS(mahasiswaId: number | string, tahunAkademik: string, semester: 'ganjil' | 'genap') {
    const nilaiList = await strapi.db.query('plugin::siakad.nilai').findMany({
      where: {
        mahasiswa: mahasiswaId,
        tahunAkademik,
        semester,
        statusNilai: 'final',
      },
      populate: ['matakuliah'],
    });

    let totalBobot = 0;
    let totalSks = 0;

    for (const n of nilaiList) {
      const sks = (n as any).matakuliah?.sks || 0;
      const bobot = BOBOT_NILAI[(n as any).grade] || 0;
      totalBobot += bobot * sks;
      totalSks += sks;
    }

    const ips = totalSks > 0 ? parseFloat((totalBobot / totalSks).toFixed(2)) : 0;

    return { ips, totalSks, jumlahMatakuliah: nilaiList.length };
  },

  /**
   * Dapatkan transkrip nilai mahasiswa
   * Termasuk matakuliah yang nilai kosong (belum diisi, deadline terlewat) sebagai E
   */
  async getTranskrip(mahasiswaId: number | string) {
    const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
      where: { id: mahasiswaId },
      populate: ['program'],
    });

    if (!mahasiswa) {
      throw new Error('Mahasiswa tidak ditemukan');
    }

    const semesterService = strapi.plugin('siakad').service('semester') as {
      getSemesterInfoAsync: (ta: string, sem: string) => Promise<{ isLewatDeadline: boolean } | null>;
    };

    const nilaiList = await strapi.db.query('plugin::siakad.nilai').findMany({
      where: {
        mahasiswa: mahasiswaId,
        statusNilai: 'final',
      },
      populate: {
        matakuliah: { populate: ['program'] },
      },
      orderBy: [
        { tahunAkademik: 'asc' },
        { semester: 'asc' },
      ],
    });

    const nilaiMap = new Map<string, any>();
    for (const n of nilaiList) {
      const key = `${(n as any).matakuliah?.id ?? (n as any).matakuliah}-${(n as any).tahunAkademik}-${(n as any).semester}`;
      nilaiMap.set(key, n);
    }

    const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
      where: {
        mahasiswa: mahasiswaId,
        statusKrs: 'approved',
      },
      populate: ['matakuliah'],
      orderBy: [
        { tahunAkademik: 'asc' },
        { semester: 'asc' },
      ],
    });

    const transkripList: any[] = [];
    for (const krs of krsList) {
      const k = krs as any;
      const mkId = k.matakuliah?.id ?? k.matakuliah;
      const ta = k.tahunAkademik;
      const sem = k.semester;
      const key = `${mkId}-${ta}-${sem}`;
      const existing = nilaiMap.get(key);
      if (existing) {
        transkripList.push(existing);
      } else {
        const semInfo = await semesterService.getSemesterInfoAsync(ta, sem);
        if (semInfo?.isLewatDeadline) {
          transkripList.push({
            mahasiswa: mahasiswaId,
            matakuliah: k.matakuliah,
            tahunAkademik: ta,
            semester: sem,
            nilaiTugas: null,
            nilaiUts: null,
            nilaiUas: null,
            nilaiAkhir: 0,
            grade: 'E',
            bobot: 0,
            statusNilai: 'kosong',
            _isKosong: true,
          });
        }
      }
    }

    transkripList.sort((a, b) => {
      const taCmp = (a.tahunAkademik || '').localeCompare(b.tahunAkademik || '');
      if (taCmp !== 0) return taCmp;
      const semOrder = { ganjil: 0, genap: 1 };
      return (semOrder[a.semester as keyof typeof semOrder] ?? 0) - (semOrder[b.semester as keyof typeof semOrder] ?? 0);
    });

    const perSemester: Record<string, any[]> = {};
    for (const n of transkripList) {
      const key = `${(n as any).tahunAkademik}-${(n as any).semester}`;
      if (!perSemester[key]) perSemester[key] = [];
      perSemester[key].push(n);
    }

    return {
      mahasiswa,
      nilai: transkripList,
      perSemester,
      ipk: (mahasiswa as any).ipk,
      totalSks: (mahasiswa as any).totalSks,
    };
  },

  /**
   * Cek apakah mahasiswa sudah lulus mata kuliah tertentu
   */
  async cekLulusMatakuliah(mahasiswaId: number | string, matakuliahId: number | string) {
    const nilai = await strapi.db.query('plugin::siakad.nilai').findOne({
      where: {
        mahasiswa: mahasiswaId,
        matakuliah: matakuliahId,
        statusNilai: 'final',
      },
    });

    if (!nilai) {
      return { lulus: false, nilai: null };
    }

    const lulus = GRADE_LULUS.includes((nilai as any).grade);
    return { lulus, nilai };
  },

  /**
   * Hitung nilai akhir (30% Tugas + 30% UTS + 40% UAS) dan turunannya (grade, bobot)
   */
  hitungNilaiAkhirDanGrade(tugas: number, uts: number, uas: number): { nilaiAkhir: number; grade: string; bobot: number } {
    const nilaiAkhir = parseFloat(((tugas * 0.3) + (uts * 0.3) + (uas * 0.4)).toFixed(2));
    const grade = this.nilaiToGrade(nilaiAkhir);
    const bobot = this.gradeToBobot(grade);
    return { nilaiAkhir, grade, bobot };
  },

  /**
   * Konversi nilai angka ke grade
   */
  nilaiToGrade(nilai: number): string {
    if (nilai >= 85) return 'A';
    if (nilai >= 80) return 'A_MINUS';
    if (nilai >= 75) return 'B_PLUS';
    if (nilai >= 70) return 'B';
    if (nilai >= 65) return 'B_MINUS';
    if (nilai >= 60) return 'C_PLUS';
    if (nilai >= 55) return 'C';
    if (nilai >= 50) return 'C_MINUS';
    if (nilai >= 40) return 'D';
    return 'E';
  },

  /**
   * Dapatkan bobot dari grade
   */
  gradeToBobot(grade: string): number {
    return BOBOT_NILAI[grade] || 0;
  },
});
