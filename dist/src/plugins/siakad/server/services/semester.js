"use strict";
/**
 * Service Semester
 * Helper untuk tanggal semester dan deadline pengisian nilai.
 *
 * Aturan pola semester dibaca dari Single Type `konfigurasi-semester` di database.
 * Jika belum dikonfigurasi admin, sistem fallback ke nilai default kalender akademik Indonesia.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const DEFAULT_POLA = {
    ganjilMulaiBulan: 9, // September
    ganjilMulaiTanggal: 1,
    ganjilAkhirBulan: 1, // Januari (tahun depan)
    ganjilAkhirTanggal: 31,
    ganjilDeadlineBulan: 2, // Februari (tahun depan)
    ganjilDeadlineTanggal: 15,
    genapMulaiBulan: 2, // Februari
    genapMulaiTanggal: 1,
    genapAkhirBulan: 7, // Juli
    genapAkhirTanggal: 31,
    genapDeadlineBulan: 8, // Agustus
    genapDeadlineTanggal: 15,
};
function parseTahunAkademik(ta) {
    const m = ta.match(/^(\d{4})\/(\d{4})$/);
    if (!m)
        return null;
    const year1 = parseInt(m[1], 10);
    const year2 = parseInt(m[2], 10);
    if (year2 !== year1 + 1)
        return null;
    return { year1, year2 };
}
function formatDateIndo(date) {
    return date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}
exports.default = ({ strapi }) => ({
    /**
     * Ambil pola aturan semester dari DB.
     */
    async getPola() {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m;
        try {
            const config = await strapi.db
                .query('plugin::siakad.konfigurasi-semester')
                .findOne({ where: {} });
            if (!config)
                return DEFAULT_POLA;
            return {
                ganjilMulaiBulan: (_a = config.ganjilMulaiBulan) !== null && _a !== void 0 ? _a : DEFAULT_POLA.ganjilMulaiBulan,
                ganjilMulaiTanggal: (_b = config.ganjilMulaiTanggal) !== null && _b !== void 0 ? _b : DEFAULT_POLA.ganjilMulaiTanggal,
                ganjilAkhirBulan: (_c = config.ganjilAkhirBulan) !== null && _c !== void 0 ? _c : DEFAULT_POLA.ganjilAkhirBulan,
                ganjilAkhirTanggal: (_d = config.ganjilAkhirTanggal) !== null && _d !== void 0 ? _d : DEFAULT_POLA.ganjilAkhirTanggal,
                ganjilDeadlineBulan: (_e = config.ganjilDeadlineBulan) !== null && _e !== void 0 ? _e : DEFAULT_POLA.ganjilDeadlineBulan,
                ganjilDeadlineTanggal: (_f = config.ganjilDeadlineTanggal) !== null && _f !== void 0 ? _f : DEFAULT_POLA.ganjilDeadlineTanggal,
                genapMulaiBulan: (_g = config.genapMulaiBulan) !== null && _g !== void 0 ? _g : DEFAULT_POLA.genapMulaiBulan,
                genapMulaiTanggal: (_h = config.genapMulaiTanggal) !== null && _h !== void 0 ? _h : DEFAULT_POLA.genapMulaiTanggal,
                genapAkhirBulan: (_j = config.genapAkhirBulan) !== null && _j !== void 0 ? _j : DEFAULT_POLA.genapAkhirBulan,
                genapAkhirTanggal: (_k = config.genapAkhirTanggal) !== null && _k !== void 0 ? _k : DEFAULT_POLA.genapAkhirTanggal,
                genapDeadlineBulan: (_l = config.genapDeadlineBulan) !== null && _l !== void 0 ? _l : DEFAULT_POLA.genapDeadlineBulan,
                genapDeadlineTanggal: (_m = config.genapDeadlineTanggal) !== null && _m !== void 0 ? _m : DEFAULT_POLA.genapDeadlineTanggal,
            };
        }
        catch {
            return DEFAULT_POLA;
        }
    },
    /**
     * Dapatkan info semester lengkap (mulai, akhir, deadline).
     */
    async getSemesterInfoAsync(tahunAkademik, semester) {
        const parsed = parseTahunAkademik(tahunAkademik);
        if (!parsed)
            return null;
        const { year1, year2 } = parsed;
        const sem = String(semester).toLowerCase();
        const pola = await this.getPola();
        let tanggalMulaiSemester;
        let tanggalAkhirSemester;
        let deadlineNilai;
        if (sem === 'ganjil') {
            // Ganjil: mulai di year1, berakhir di year2
            tanggalMulaiSemester = new Date(year1, pola.ganjilMulaiBulan - 1, pola.ganjilMulaiTanggal);
            tanggalAkhirSemester = new Date(year2, pola.ganjilAkhirBulan - 1, pola.ganjilAkhirTanggal);
            deadlineNilai = new Date(year2, pola.ganjilDeadlineBulan - 1, pola.ganjilDeadlineTanggal);
        }
        else if (sem === 'genap') {
            // Genap: mulai di year2, berakhir di year2
            tanggalMulaiSemester = new Date(year2, pola.genapMulaiBulan - 1, pola.genapMulaiTanggal);
            tanggalAkhirSemester = new Date(year2, pola.genapAkhirBulan - 1, pola.genapAkhirTanggal);
            deadlineNilai = new Date(year2, pola.genapDeadlineBulan - 1, pola.genapDeadlineTanggal);
        }
        else {
            return null;
        }
        const now = new Date();
        const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        const endOfDeadline = new Date(deadlineNilai.getFullYear(), deadlineNilai.getMonth(), deadlineNilai.getDate(), 23, 59, 59, 999);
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
    getSemesterInfo(tahunAkademik, semester) {
        const parsed = parseTahunAkademik(tahunAkademik);
        if (!parsed)
            return null;
        const { year1, year2 } = parsed;
        const sem = String(semester).toLowerCase();
        const pola = DEFAULT_POLA;
        let tanggalMulaiSemester;
        let tanggalAkhirSemester;
        let deadlineNilai;
        if (sem === 'ganjil') {
            tanggalMulaiSemester = new Date(year1, pola.ganjilMulaiBulan - 1, pola.ganjilMulaiTanggal);
            tanggalAkhirSemester = new Date(year2, pola.ganjilAkhirBulan - 1, pola.ganjilAkhirTanggal);
            deadlineNilai = new Date(year2, pola.ganjilDeadlineBulan - 1, pola.ganjilDeadlineTanggal);
        }
        else {
            tanggalMulaiSemester = new Date(year2, pola.genapMulaiBulan - 1, pola.genapMulaiTanggal);
            tanggalAkhirSemester = new Date(year2, pola.genapAkhirBulan - 1, pola.genapAkhirTanggal);
            deadlineNilai = new Date(year2, pola.genapDeadlineBulan - 1, pola.genapDeadlineTanggal);
        }
        const now = new Date();
        const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        const endOfDeadline = new Date(deadlineNilai.getFullYear(), deadlineNilai.getMonth(), deadlineNilai.getDate(), 23, 59, 59, 999);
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
    isSemesterEnded(tahunAkademik, semester) {
        const info = this.getSemesterInfo(tahunAkademik, semester);
        return info ? info.isSemesterBerakhir : false;
    },
    isPastDeadlineNilai(tahunAkademik, semester) {
        const info = this.getSemesterInfo(tahunAkademik, semester);
        return info ? info.isLewatDeadline : false;
    },
    async getTahunDanSemesterAktif() {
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
