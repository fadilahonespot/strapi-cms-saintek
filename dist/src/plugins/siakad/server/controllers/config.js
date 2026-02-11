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
        var _a, _b;
        try {
            // Akses config dari plugin
            const pluginConfig = strapi.plugin('siakad').config;
            const tahunAkademik = (pluginConfig === null || pluginConfig === void 0 ? void 0 : pluginConfig.tahunAkademik) || ((_a = pluginConfig === null || pluginConfig === void 0 ? void 0 : pluginConfig.default) === null || _a === void 0 ? void 0 : _a.tahunAkademik) || '2025/2026';
            const semesterAktif = (pluginConfig === null || pluginConfig === void 0 ? void 0 : pluginConfig.semesterAktif) || ((_b = pluginConfig === null || pluginConfig === void 0 ? void 0 : pluginConfig.default) === null || _b === void 0 ? void 0 : _b.semesterAktif) || 1;
            ctx.body = {
                data: {
                    tahunAkademik,
                    semester: semesterAktif === 1 ? 'ganjil' : 'genap',
                }
            };
        }
        catch (error) {
            strapi.log.error('[siakad:config] Error getting tahun akademik:', error);
            // Fallback ke default
            ctx.body = {
                data: {
                    tahunAkademik: '2025/2026',
                    semester: 'ganjil',
                }
            };
        }
    },
});
