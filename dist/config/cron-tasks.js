"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    /**
     * Kenaikan Semester Ganjil (Setiap 1 September Jam 00:00)
     * Jadwal cron: 0 0 1 9 *   (Menit 0, Jam 0, Tanggal 1, Bulan 9 / Sep, Setiap Hari)
     */
    kenaikanSemesterGanjil: {
        task: async ({ strapi }) => {
            strapi.log.info('[CRON] Menjalankan kenaikan semester Ganjil otomatis...');
            try {
                // Ambil mahasiswa yang statusnya aktif saja
                const mahasiswas = await strapi.documents('plugin::siakad.mahasiswa').findMany({
                    filters: { statusMahasiswa: 'aktif' },
                    status: 'published',
                    limit: 5000, // Menghindari out-of-memory jika mahasiswa sangat banyak
                });
                let suksesCount = 0;
                for (const mhs of mahasiswas) {
                    // Jangan lewat batas maksimal semester (misal max 14)
                    // Menggunakan tipe "any" agar tidak ada linter TS error di property "semester"
                    const currentSemester = mhs.semester;
                    if (currentSemester && currentSemester < 14) {
                        await strapi.documents('plugin::siakad.mahasiswa').update({
                            documentId: mhs.documentId,
                            data: { semester: currentSemester + 1 },
                            status: 'published',
                        });
                        suksesCount++;
                    }
                }
                strapi.log.info(`[CRON] Selesai. ${suksesCount} mahasiswa Ganjil naik semester.`);
            }
            catch (error) {
                strapi.log.error('[CRON] Error saat menaikkan semester Ganjil:', error);
            }
        },
        options: {
            rule: '0 0 1 9 *',
            tz: 'Asia/Jakarta',
        },
    },
    /**
     * Kenaikan Semester Genap (Setiap 1 Maret Jam 00:00)
     * Jadwal cron: 0 0 1 3 * (Menit 0, Jam 0, Tanggal 1, Bulan 3 / Mar, Setiap Hari)
     */
    kenaikanSemesterGenap: {
        task: async ({ strapi }) => {
            strapi.log.info('[CRON] Menjalankan kenaikan semester Genap otomatis...');
            try {
                const mahasiswas = await strapi.documents('plugin::siakad.mahasiswa').findMany({
                    filters: { statusMahasiswa: 'aktif' },
                    status: 'published',
                    limit: 5000,
                });
                let suksesCount = 0;
                for (const mhs of mahasiswas) {
                    const currentSemester = mhs.semester;
                    if (currentSemester && currentSemester < 14) {
                        await strapi.documents('plugin::siakad.mahasiswa').update({
                            documentId: mhs.documentId,
                            data: { semester: currentSemester + 1 },
                            status: 'published',
                        });
                        suksesCount++;
                    }
                }
                strapi.log.info(`[CRON] Selesai. ${suksesCount} mahasiswa Genap naik semester.`);
            }
            catch (error) {
                strapi.log.error('[CRON] Error saat menaikkan semester Genap:', error);
            }
        },
        options: {
            rule: '0 0 1 3 *',
            tz: 'Asia/Jakarta',
        },
    },
};
