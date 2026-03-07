"use strict";
/**
 * Controller Matakuliah
 * Handler untuk API endpoint Matakuliah
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * GET /siakad/matakuliah
     * List semua mata kuliah (untuk dropdown/pilih di form KRS)
     * Query params: statusMatakuliah (opsional)
     */
    async list(ctx) {
        const { statusMatakuliah, tahunAkademik, semester, hanyaYangAdaJadwal, programId, semesterMahasiswa } = ctx.query;
        try {
            strapi.log.info('[siakad:matakuliah] Listing matakuliah with filters:', {
                statusMatakuliah,
                tahunAkademik,
                semester,
                hanyaYangAdaJadwal,
                programId,
                semesterMahasiswa,
            });
            const where = {
                publishedAt: { $notNull: true }, // Hanya yang sudah published
            };
            // Filter by status jika ada
            if (statusMatakuliah) {
                where.statusMatakuliah = statusMatakuliah;
            }
            // Filter by program/jurusan jika ada
            if (programId) {
                where.program = Number(programId);
                strapi.log.info(`[siakad:matakuliah] Filtering by program ID: ${programId}`);
            }
            // Filter by semester matakuliah jika ada (semester mahasiswa saat ini)
            // Semester matakuliah menunjukkan semester berapa mata kuliah itu diambil
            if (semesterMahasiswa) {
                const semesterNum = Number(semesterMahasiswa);
                if (!isNaN(semesterNum)) {
                    where.semester = semesterNum;
                    strapi.log.info(`[siakad:matakuliah] Filtering by semester matakuliah: ${semesterNum}`);
                }
            }
            strapi.log.info('[siakad:matakuliah] Query where clause:', JSON.stringify(where));
            let matakuliahs = await strapi.db.query('plugin::siakad.matakuliah').findMany({
                where,
                populate: ['program'], // Populate program untuk debugging
                orderBy: [{ kode: 'asc' }],
            });
            // Jika hanyaYangAdaJadwal=true, filter hanya mata kuliah yang punya jadwal aktif
            if (hanyaYangAdaJadwal === 'true' && tahunAkademik && semester) {
                try {
                    strapi.log.info(`[siakad:matakuliah] Filtering matakuliah with jadwal for ${tahunAkademik} ${semester}`);
                    // Gunakan service untuk mendapatkan matakuliah yang punya jadwal
                    const programIdParam = programId ? Number(programId) : undefined;
                    const semesterMahasiswaParam = semesterMahasiswa ? Number(semesterMahasiswa) : undefined;
                    const matakuliahDenganJadwal = await strapi.plugin('siakad').service('matakuliah').getMatakuliahDenganJadwal(tahunAkademik, semester, programIdParam, semesterMahasiswaParam);
                    // Filter berdasarkan status jika ada
                    if (statusMatakuliah) {
                        matakuliahs = matakuliahDenganJadwal.filter((mk) => mk.statusMatakuliah === statusMatakuliah);
                    }
                    else {
                        matakuliahs = matakuliahDenganJadwal;
                    }
                    strapi.log.info(`[siakad:matakuliah] Filtered to ${matakuliahs.length} matakuliah with active jadwal`);
                    // Jika tidak ada matakuliah dengan jadwal, log warning tapi tetap return empty
                    if (matakuliahs.length === 0) {
                        strapi.log.warn(`[siakad:matakuliah] No matakuliah found with active jadwal for ${tahunAkademik} ${semester}. Make sure jadwal exists and is published.`);
                    }
                }
                catch (filterError) {
                    strapi.log.error('[siakad:matakuliah] Error filtering by jadwal:', filterError);
                    strapi.log.error('[siakad:matakuliah] Filter error details:', {
                        message: filterError.message,
                        stack: filterError.stack,
                        name: filterError.name,
                    });
                    // Jika error saat filter, return empty array untuk safety
                    strapi.log.warn('[siakad:matakuliah] Returning empty array due to filter error');
                    matakuliahs = [];
                }
            }
            strapi.log.info(`[siakad:matakuliah] Found ${matakuliahs.length} matakuliah`);
            ctx.body = { data: matakuliahs };
        }
        catch (error) {
            strapi.log.error('[siakad:matakuliah] Error listing matakuliah:', error);
            strapi.log.error('[siakad:matakuliah] Error stack:', error.stack);
            ctx.throw(500, error.message || 'Gagal mengambil data mata kuliah');
        }
    },
    /**
     * GET /siakad/matakuliah/by-codes
     * Cari mata kuliah berdasarkan beberapa kode
     */
    async findByCodes(ctx) {
        const { codes } = ctx.query;
        if (!codes)
            return ctx.badRequest('Kode matakuliah wajib diisi (sebagai query parameter "codes")');
        const codesArray = String(codes).split(',').map(c => c.trim()).filter(Boolean);
        try {
            // Menggunakan documents API agar terfilter otomatis (published only by default)
            const matakuliahs = await strapi.documents('plugin::siakad.matakuliah').findMany({
                filters: { kode: { $in: codesArray } },
                status: 'published',
                populate: ['program']
            });
            ctx.body = { data: matakuliahs };
        }
        catch (error) {
            ctx.throw(500, error.message);
        }
    }
});
