"use strict";
/**
 * Controller Config
 * Handler untuk API endpoint Config
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * GET /siakad/config/tahun-akademik
     * Dapatkan tahun akademik aktif dari config
     */
    async getTahunAkademik(ctx) {
        try {
            const semesterService = strapi.plugin('siakad').service('semester');
            const { tahunAkademik, semester } = await semesterService.getTahunDanSemesterAktif();
            ctx.body = {
                data: {
                    tahunAkademik,
                    semester,
                }
            };
        }
        catch (error) {
            strapi.log.error('[siakad:config] Error getting tahun akademik:', error);
            // Fallback ke default jika ada masalah
            ctx.body = {
                data: {
                    tahunAkademik: `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
                    semester: 'ganjil',
                }
            };
        }
    },
    /**
     * GET /siakad/config/academic-info
     * Dapatkan informasi akademik institusi
     */
    async getAcademicInfo(ctx) {
        try {
            // Prioritaskan siakad-pengaturan dari plugin
            let info = await strapi.db.query('plugin::siakad.siakad-pengaturan').findOne({
                populate: ['logo']
            });
            // Jika belum ada di plugin, fallback ke academic-info (global) untuk kompatibilitas
            if (!info) {
                info = await strapi.db.query('api::academic-info.academic-info').findOne({
                    populate: ['logo']
                });
            }
            if (!info) {
                return ctx.body = { data: null };
            }
            ctx.body = { data: info };
        }
        catch (error) {
            strapi.log.error('[siakad:config] Error getting academic info:', error);
            ctx.badRequest('Gagal mengambil informasi akademik');
        }
    },
    /**
     * GET /siakad/config/deadline-nilai?tahunAkademik=...&semester=...
     * Dapatkan batas waktu pengisian nilai dari backend (satu sumber kebenaran).
     * Response: { data: { deadlineNilai: string; isLewatDeadline: boolean } }
     */
    async getDeadlineNilai(ctx) {
        const { tahunAkademik, semester } = ctx.query;
        if (!tahunAkademik || !semester) {
            return ctx.badRequest('tahunAkademik dan semester wajib diisi');
        }
        try {
            const semesterService = strapi.plugin('siakad').service('semester');
            const info = await semesterService.getSemesterInfoAsync(tahunAkademik, semester);
            if (!info) {
                return ctx.badRequest('Format tahunAkademik tidak valid (contoh: 2025/2026)');
            }
            ctx.body = {
                data: {
                    deadlineNilai: info.deadlineFormatted,
                    isLewatDeadline: info.isLewatDeadline,
                    isSemesterBerakhir: info.isSemesterBerakhir,
                    periodeMulai: info.periodeMulai,
                    periodeAkhir: info.periodeAkhir,
                    tanggalMulai: info.tanggalMulaiSemester.toISOString(),
                    tanggalAkhir: info.tanggalAkhirSemester.toISOString(),
                },
            };
        }
        catch (error) {
            strapi.log.error('[siakad:config] Error getting deadline nilai:', error);
            ctx.throw(500, error.message || 'Gagal mengambil info deadline');
        }
    },
});
