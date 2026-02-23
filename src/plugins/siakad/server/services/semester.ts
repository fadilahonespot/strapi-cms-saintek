/**
 * Service Semester
 * Helper untuk tanggal semester dan deadline pengisian nilai.
 *
 * Aturan pola semester dibaca dari Single Type `konfigurasi-semester` di database.
 * Jika belum dikonfigurasi admin, sistem fallback ke nilai default kalender akademik Indonesia.
 */

import type { Core } from '@strapi/strapi';

interface SemesterInfo {
  tanggalMulaiSemester: Date;
  tanggalAkhirSemester: Date;
  deadlineNilai: Date;
  isSemesterBerakhir: boolean;
  isLewatDeadline: boolean;
  deadlineFormatted: string;
  periodeMulai: string; // Formatted
  periodeAkhir: string; // Formatted
}

/** Aturan pola semester (dibaca dari DB atau default) */
interface PolaSemester {
  ganjilMulaiBulan: number;
  ganjilMulaiTanggal: number;
  ganjilAkhirBulan: number;
  ganjilAkhirTanggal: number;
  ganjilDeadlineBulan: number;
  ganjilDeadlineTanggal: number;
  genapMulaiBulan: number;
  genapMulaiTanggal: number;
  genapAkhirBulan: number;
  genapAkhirTanggal: number;
  genapDeadlineBulan: number;
  genapDeadlineTanggal: number;
}

const DEFAULT_POLA: PolaSemester = {
  ganjilMulaiBulan: 9,      // September
  ganjilMulaiTanggal: 1,
  ganjilAkhirBulan: 1,       // Januari (tahun depan)
  ganjilAkhirTanggal: 31,
  ganjilDeadlineBulan: 2,    // Februari (tahun depan)
  ganjilDeadlineTanggal: 15,
  genapMulaiBulan: 2,       // Februari
  genapMulaiTanggal: 1,
  genapAkhirBulan: 7,        // Juli
  genapAkhirTanggal: 31,
  genapDeadlineBulan: 8,     // Agustus
  genapDeadlineTanggal: 15,
};

function parseTahunAkademik(ta: string): { year1: number; year2: number } | null {
  const m = ta.match(/^(\d{4})\/(\d{4})$/);
  if (!m) return null;
  const year1 = parseInt(m[1], 10);
  const year2 = parseInt(m[2], 10);
  if (year2 !== year1 + 1) return null;
  return { year1, year2 };
}

function formatDateIndo(date: Date): string {
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * Ambil pola aturan semester dari DB.
   */
  async getPola(): Promise<PolaSemester> {
    try {
      const config = await strapi.db
        .query('plugin::siakad.konfigurasi-semester')
        .findOne({ where: {} });

      if (!config) return DEFAULT_POLA;

      return {
        ganjilMulaiBulan: config.ganjilMulaiBulan ?? DEFAULT_POLA.ganjilMulaiBulan,
        ganjilMulaiTanggal: config.ganjilMulaiTanggal ?? DEFAULT_POLA.ganjilMulaiTanggal,
        ganjilAkhirBulan: config.ganjilAkhirBulan ?? DEFAULT_POLA.ganjilAkhirBulan,
        ganjilAkhirTanggal: config.ganjilAkhirTanggal ?? DEFAULT_POLA.ganjilAkhirTanggal,
        ganjilDeadlineBulan: config.ganjilDeadlineBulan ?? DEFAULT_POLA.ganjilDeadlineBulan,
        ganjilDeadlineTanggal: config.ganjilDeadlineTanggal ?? DEFAULT_POLA.ganjilDeadlineTanggal,
        genapMulaiBulan: config.genapMulaiBulan ?? DEFAULT_POLA.genapMulaiBulan,
        genapMulaiTanggal: config.genapMulaiTanggal ?? DEFAULT_POLA.genapMulaiTanggal,
        genapAkhirBulan: config.genapAkhirBulan ?? DEFAULT_POLA.genapAkhirBulan,
        genapAkhirTanggal: config.genapAkhirTanggal ?? DEFAULT_POLA.genapAkhirTanggal,
        genapDeadlineBulan: config.genapDeadlineBulan ?? DEFAULT_POLA.genapDeadlineBulan,
        genapDeadlineTanggal: config.genapDeadlineTanggal ?? DEFAULT_POLA.genapDeadlineTanggal,
      };
    } catch {
      return DEFAULT_POLA;
    }
  },

  /**
   * Dapatkan info semester lengkap (mulai, akhir, deadline).
   */
  async getSemesterInfoAsync(tahunAkademik: string, semester: string): Promise<SemesterInfo | null> {
    const parsed = parseTahunAkademik(tahunAkademik);
    if (!parsed) return null;

    const { year1, year2 } = parsed;
    const sem = String(semester).toLowerCase();
    const pola = await this.getPola();

    let tanggalMulaiSemester: Date;
    let tanggalAkhirSemester: Date;
    let deadlineNilai: Date;

    if (sem === 'ganjil') {
      // Ganjil: mulai di year1, berakhir di year2
      tanggalMulaiSemester = new Date(year1, pola.ganjilMulaiBulan - 1, pola.ganjilMulaiTanggal);
      tanggalAkhirSemester = new Date(year2, pola.ganjilAkhirBulan - 1, pola.ganjilAkhirTanggal);
      deadlineNilai = new Date(year2, pola.ganjilDeadlineBulan - 1, pola.ganjilDeadlineTanggal);
    } else if (sem === 'genap') {
      // Genap: mulai di year2, berakhir di year2
      tanggalMulaiSemester = new Date(year2, pola.genapMulaiBulan - 1, pola.genapMulaiTanggal);
      tanggalAkhirSemester = new Date(year2, pola.genapAkhirBulan - 1, pola.genapAkhirTanggal);
      deadlineNilai = new Date(year2, pola.genapDeadlineBulan - 1, pola.genapDeadlineTanggal);
    } else {
      return null;
    }

    const now = new Date();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const endOfDeadline = new Date(
      deadlineNilai.getFullYear(),
      deadlineNilai.getMonth(),
      deadlineNilai.getDate(),
      23, 59, 59, 999
    );

    return {
      tanggalMulaiSemester,
      tanggalAkhirSemester,
      deadlineNilai,
      isSemesterBerakhir: endOfToday > tanggalAkhirSemester,
      isLewatDeadline: endOfToday > endOfDeadline,
      deadlineFormatted: formatDateIndo(deadlineNilai),
      periodeMulai: formatDateIndo(tanggalMulaiSemester),
      periodeAkhir: formatDateIndo(tanggalAkhirSemester),
    };
  },

  /**
   * Versi synchronous (fallback).
   */
  getSemesterInfo(tahunAkademik: string, semester: string): SemesterInfo | null {
    const parsed = parseTahunAkademik(tahunAkademik);
    if (!parsed) return null;

    const { year1, year2 } = parsed;
    const sem = String(semester).toLowerCase();
    const pola = DEFAULT_POLA;

    let tanggalMulaiSemester: Date;
    let tanggalAkhirSemester: Date;
    let deadlineNilai: Date;

    if (sem === 'ganjil') {
      tanggalMulaiSemester = new Date(year1, pola.ganjilMulaiBulan - 1, pola.ganjilMulaiTanggal);
      tanggalAkhirSemester = new Date(year2, pola.ganjilAkhirBulan - 1, pola.ganjilAkhirTanggal);
      deadlineNilai = new Date(year2, pola.ganjilDeadlineBulan - 1, pola.ganjilDeadlineTanggal);
    } else {
      tanggalMulaiSemester = new Date(year2, pola.genapMulaiBulan - 1, pola.genapMulaiTanggal);
      tanggalAkhirSemester = new Date(year2, pola.genapAkhirBulan - 1, pola.genapAkhirTanggal);
      deadlineNilai = new Date(year2, pola.genapDeadlineBulan - 1, pola.genapDeadlineTanggal);
    }

    const now = new Date();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const endOfDeadline = new Date(
      deadlineNilai.getFullYear(),
      deadlineNilai.getMonth(),
      deadlineNilai.getDate(),
      23, 59, 59, 999
    );

    return {
      tanggalMulaiSemester,
      tanggalAkhirSemester,
      deadlineNilai,
      isSemesterBerakhir: endOfToday > tanggalAkhirSemester,
      isLewatDeadline: endOfToday > endOfDeadline,
      deadlineFormatted: formatDateIndo(deadlineNilai),
      periodeMulai: formatDateIndo(tanggalMulaiSemester),
      periodeAkhir: formatDateIndo(tanggalAkhirSemester),
    };
  },

  isSemesterEnded(tahunAkademik: string, semester: string): boolean {
    const info = this.getSemesterInfo(tahunAkademik, semester);
    return info ? info.isSemesterBerakhir : false;
  },

  isPastDeadlineNilai(tahunAkademik: string, semester: string): boolean {
    const info = this.getSemesterInfo(tahunAkademik, semester);
    return info ? info.isLewatDeadline : false;
  },

  async getTahunDanSemesterAktif(): Promise<{ tahunAkademik: string; semester: string }> {
    const now = new Date();
    const currentYear = now.getFullYear();
    const pola = await this.getPola();

    // Logika penentuan TA/Semester berdasarkan tanggal hari ini vs konfigurasi pola:

    // 1. Cek Ganjil tahun lalu yang berakhir di Januari tahun ini
    const akhirGanjilIni = new Date(currentYear, pola.ganjilAkhirBulan - 1, pola.ganjilAkhirTanggal, 23, 59, 59, 999);
    if (now <= akhirGanjilIni) {
      return { tahunAkademik: `${currentYear - 1}/${currentYear}`, semester: 'ganjil' };
    }

    // 2. Cek Genap tahun ini yang berakhir di pertengahan tahun (Juli/Agustus)
    const akhirGenapIni = new Date(currentYear, pola.genapAkhirBulan - 1, pola.genapAkhirTanggal, 23, 59, 59, 999);
    if (now <= akhirGenapIni) {
      return { tahunAkademik: `${currentYear - 1}/${currentYear}`, semester: 'genap' };
    }

    // 3. Sisanya adalah Ganjil tahun akademik depan yang mulai di paruh kedua tahun ini
    return { tahunAkademik: `${currentYear}/${currentYear + 1}`, semester: 'ganjil' };
  },
});
