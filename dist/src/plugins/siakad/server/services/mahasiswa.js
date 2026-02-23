"use strict";
/**
 * Service Mahasiswa
 * Business logic untuk data mahasiswa
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * Cari mahasiswa berdasarkan NIM
     */
    async findByNim(nim) {
        return await strapi.documents('plugin::siakad.mahasiswa').findFirst({
            filters: {
                nim,
            },
            status: 'published',
            populate: {
                program: {
                    populate: ['faculty_rel', 'ttdKaprodi', 'faculty_rel.ttdDekan']
                },
                dosenWali: true,
                user: true,
                foto: true,
            },
        });
    },
    /**
     * Dapatkan daftar mahasiswa aktif per program studi
     */
    async getByProgram(programId, status = 'aktif') {
        return await strapi.documents('plugin::siakad.mahasiswa').findMany({
            filters: {
                program: { id: programId },
                statusMahasiswa: status,
            },
            status: 'published',
            sort: 'nim:asc',
            populate: {
                program: {
                    populate: ['faculty_rel', 'ttdKaprodi', 'faculty_rel.ttdDekan']
                },
            }
        });
    },
    /**
     * Update semester mahasiswa (naik semester)
     */
    async naikSemester(mahasiswaId) {
        const mahasiswa = await strapi.documents('plugin::siakad.mahasiswa').findOne({
            documentId: String(mahasiswaId),
            status: 'published',
        });
        if (!mahasiswa) {
            throw new Error('Mahasiswa tidak ditemukan');
        }
        const currentSemester = mahasiswa.semester || 1;
        const newSemester = Math.min(currentSemester + 1, 14);
        return await strapi.documents('plugin::siakad.mahasiswa').update({
            documentId: mahasiswa.documentId,
            data: { semester: newSemester },
            status: 'published',
        });
    },
    /**
     * Update status mahasiswa
     */
    async updateStatus(mahasiswaId, status) {
        const validStatus = ['aktif', 'cuti', 'do', 'lulus', 'mengundurkan_diri'];
        if (!validStatus.includes(status)) {
            throw new Error(`Status tidak valid. Pilih: ${validStatus.join(', ')}`);
        }
        return await strapi.documents('plugin::siakad.mahasiswa').update({
            documentId: String(mahasiswaId), // Assuming ID passed is documentId or we need to find it
            data: { statusMahasiswa: status },
            status: 'published',
        });
    },
    /**
     * Dapatkan statistik mahasiswa
     */
    async getStatistik() {
        const total = await strapi.db.query('plugin::siakad.mahasiswa').count({
            where: { publishedAt: { $notNull: true } },
        });
        const aktif = await strapi.db.query('plugin::siakad.mahasiswa').count({
            where: {
                statusMahasiswa: 'aktif',
                publishedAt: { $notNull: true },
            },
        });
        const cuti = await strapi.db.query('plugin::siakad.mahasiswa').count({
            where: {
                statusMahasiswa: 'cuti',
                publishedAt: { $notNull: true },
            },
        });
        const lulus = await strapi.db.query('plugin::siakad.mahasiswa').count({
            where: {
                statusMahasiswa: 'lulus',
                publishedAt: { $notNull: true },
            },
        });
        return { total, aktif, cuti, lulus };
    },
    /**
     * Generate NIM baru
     */
    async generateNim(programId, tahunMasuk) {
        // Format NIM: TTPP001 (TT = 2 digit tahun, PP = kode prodi, 001 = urutan)
        const program = await strapi.db.query('api::program.program').findOne({
            where: { id: programId },
        });
        if (!program) {
            throw new Error('Program studi tidak ditemukan');
        }
        // Ambil 2 digit terakhir tahun
        const tahun = String(tahunMasuk).slice(-2);
        // Kode prodi dari slug (ambil 2 karakter pertama uppercase)
        const kodeProdi = (program.slug || 'XX').slice(0, 2).toUpperCase();
        // Cari urutan terakhir
        const lastMahasiswa = await strapi.documents('plugin::siakad.mahasiswa').findMany({
            filters: {
                nim: { $startsWith: `${tahun}${kodeProdi}` },
            },
            status: 'published',
            sort: 'nim:desc',
            limit: 1,
        });
        let urutan = 1;
        if (lastMahasiswa.length > 0) {
            const lastNim = lastMahasiswa[0].nim;
            urutan = parseInt(lastNim.slice(-3)) + 1;
        }
        return `${tahun}${kodeProdi}${String(urutan).padStart(3, '0')}`;
    },
});
