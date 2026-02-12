"use strict";
/**
 * Service Semester
 * Helper untuk tanggal semester dan deadline pengisian nilai
 * Pola: Ganjil = Agt–Jan, Genap = Feb–Jul
 */
Object.defineProperty(exports, "__esModule", { value: true });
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
exports.default = ({ strapi }) => ({
    /**
     * Dapatkan info semester: tanggal akhir semester dan deadline pengisian nilai
     * Ganjil: akhir Jan year2, deadline 15 Feb year2
     * Genap: akhir Jul year2, deadline 15 Agu year2
     */
    getSemesterInfo(tahunAkademik, semester) {
        const parsed = parseTahunAkademik(tahunAkademik);
        if (!parsed)
            return null;
        const { year2 } = parsed;
        const sem = String(semester).toLowerCase();
        let tanggalAkhirSemester;
        let deadlineNilai;
        if (sem === 'ganjil') {
            tanggalAkhirSemester = new Date(year2, 0, 31); // 31 Jan
            deadlineNilai = new Date(year2, 1, 15); // 15 Feb
        }
        else {
            tanggalAkhirSemester = new Date(year2, 6, 31); // 31 Jul
            deadlineNilai = new Date(year2, 7, 15); // 15 Agu
        }
        const now = new Date();
        const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        const endOfDeadline = new Date(deadlineNilai.getFullYear(), deadlineNilai.getMonth(), deadlineNilai.getDate(), 23, 59, 59, 999);
        const isSemesterBerakhir = endOfToday > tanggalAkhirSemester;
        const isLewatDeadline = endOfToday > endOfDeadline;
        const deadlineFormatted = deadlineNilai.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
        return {
            tanggalAkhirSemester,
            deadlineNilai,
            isSemesterBerakhir,
            isLewatDeadline,
            deadlineFormatted,
        };
    },
    /** Cek apakah semester sudah berakhir (untuk sembunyikan jadwal) */
    isSemesterEnded(tahunAkademik, semester) {
        const info = this.getSemesterInfo(tahunAkademik, semester);
        return info ? info.isSemesterBerakhir : false;
    },
    /** Cek apakah sudah lewat deadline pengisian nilai */
    isPastDeadlineNilai(tahunAkademik, semester) {
        const info = this.getSemesterInfo(tahunAkademik, semester);
        return info ? info.isLewatDeadline : false;
    },
});
