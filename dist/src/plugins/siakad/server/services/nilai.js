"use strict";
/**
 * Service Nilai
 * Business logic untuk pengelolaan nilai dan kalkulasi IPK
 */
Object.defineProperty(exports, "__esModule", { value: true });
// Bobot nilai untuk kalkulasi IPK
const BOBOT_NILAI = {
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
exports.default = ({ strapi }) => ({
    /**
     * Hitung IPK mahasiswa
     */
    async hitungIPK(mahasiswaId) {
        var _a;
        // Ambil semua nilai final mahasiswa
        const nilaiList = await strapi.documents('plugin::siakad.nilai').findMany({
            filters: {
                mahasiswa: { id: mahasiswaId },
                statusNilai: 'final',
            },
            populate: ['matakuliah'],
            status: 'published',
        });
        let totalBobot = 0;
        let totalSks = 0;
        for (const n of nilaiList) {
            const sks = ((_a = n.matakuliah) === null || _a === void 0 ? void 0 : _a.sks) || 0;
            const bobot = BOBOT_NILAI[n.grade] || 0;
            totalBobot += bobot * sks;
            totalSks += sks;
        }
        const ipk = totalSks > 0 ? parseFloat((totalBobot / totalSks).toFixed(2)) : 0;
        const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
            where: { id: mahasiswaId },
        });
        if (mahasiswa) {
            // Gunakan documentId agar IPK terupdate di versi Draft DAN Published sekaligus
            // namun tetap menggunakan db.query agar tidak memicu lifecycle loop.
            await strapi.db.query('plugin::siakad.mahasiswa').update({
                where: { documentId: mahasiswa.documentId },
                data: { ipk, totalSks },
            });
            strapi.log.info(`[SIAKAD] IPK calculated for mahasiswa ${mahasiswaId}: ${ipk} (${totalSks} SKS)`);
        }
        return { ipk, totalSks, jumlahMatakuliah: nilaiList.length };
    },
    /**
     * Hitung IPS (Indeks Prestasi Semester)
     */
    async hitungIPS(mahasiswaId, tahunAkademik, semester) {
        var _a;
        const nilaiList = await strapi.documents('plugin::siakad.nilai').findMany({
            filters: {
                mahasiswa: { id: mahasiswaId },
                tahunAkademik,
                semester,
                statusNilai: 'final',
            },
            populate: ['matakuliah'],
            status: 'published',
        });
        let totalBobot = 0;
        let totalSks = 0;
        for (const n of nilaiList) {
            const sks = ((_a = n.matakuliah) === null || _a === void 0 ? void 0 : _a.sks) || 0;
            const bobot = BOBOT_NILAI[n.grade] || 0;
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
    async getTranskrip(mahasiswaId) {
        var _a, _b, _c;
        // 1. Dapatkan data mahasiswa lengkap dengan documentId
        const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
            where: { id: mahasiswaId },
            populate: ['program'],
        });
        if (!mahasiswa) {
            throw new Error('Mahasiswa tidak ditemukan');
        }
        const mhsDocId = mahasiswa.documentId;
        const semesterService = strapi.plugin('siakad').service('semester');
        // 2. Ambil semua Nilai menggunakan documentId (lebih akurat di Strapi 5)
        const nilaiList = await strapi.documents('plugin::siakad.nilai').findMany({
            filters: {
                mahasiswa: { documentId: mhsDocId },
                statusNilai: { $in: ['proses', 'final'] },
            },
            populate: {
                matakuliah: { populate: ['program'] },
            },
            sort: ['tahunAkademik:asc', 'semester:asc'],
            status: 'published',
        });
        const nilaiMap = new Map();
        for (const n of nilaiList) {
            const mkId = (_a = n.matakuliah) === null || _a === void 0 ? void 0 : _a.id;
            const key = `${mkId}-${n.tahunAkademik}-${n.semester}`;
            nilaiMap.set(key, n);
        }
        // 3. Ambil semua KRS yang disetujui
        const krsList = await strapi.documents('plugin::siakad.krs').findMany({
            filters: {
                mahasiswa: { documentId: mhsDocId },
                statusKrs: 'approved',
            },
            populate: ['matakuliah'],
            sort: ['tahunAkademik:asc', 'semester:asc'],
            status: 'published',
        });
        const transkripList = [];
        for (const krs of krsList) {
            const k = krs;
            const mkId = (_c = (_b = k.matakuliah) === null || _b === void 0 ? void 0 : _b.id) !== null && _c !== void 0 ? _c : k.matakuliah;
            const ta = k.tahunAkademik;
            const sem = k.semester;
            const key = `${mkId}-${ta}-${sem}`;
            const existing = nilaiMap.get(key);
            if (existing) {
                transkripList.push(existing);
            }
            else {
                const semInfo = await semesterService.getSemesterInfoAsync(ta, sem);
                if (semInfo === null || semInfo === void 0 ? void 0 : semInfo.isLewatDeadline) {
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
            var _a, _b;
            const taCmp = (a.tahunAkademik || '').localeCompare(b.tahunAkademik || '');
            if (taCmp !== 0)
                return taCmp;
            const semOrder = { ganjil: 0, genap: 1 };
            return ((_a = semOrder[a.semester]) !== null && _a !== void 0 ? _a : 0) - ((_b = semOrder[b.semester]) !== null && _b !== void 0 ? _b : 0);
        });
        const perSemester = {};
        for (const n of transkripList) {
            const key = `${n.tahunAkademik}-${n.semester}`;
            if (!perSemester[key])
                perSemester[key] = [];
            perSemester[key].push(n);
        }
        return {
            mahasiswa,
            nilai: transkripList,
            perSemester,
            ipk: mahasiswa.ipk,
            totalSks: mahasiswa.totalSks,
        };
    },
    /**
     * Cek apakah mahasiswa sudah lulus mata kuliah tertentu
     */
    async cekLulusMatakuliah(mahasiswaId, matakuliahId) {
        const nilai = await strapi.documents('plugin::siakad.nilai').findFirst({
            filters: {
                mahasiswa: { id: mahasiswaId },
                matakuliah: { id: matakuliahId },
                statusNilai: 'final',
            },
            status: 'published',
        });
        if (!nilai) {
            return { lulus: false, nilai: null };
        }
        const lulus = GRADE_LULUS.includes(nilai.grade);
        return { lulus, nilai };
    },
    /**
     * Hitung nilai akhir berdasarkan bobot (default: 30% Tugas + 30% UTS + 40% UAS) dan turunannya (grade, bobot)
     */
    hitungNilaiAkhirDanGrade(tugas, uts, uas, bobotTugas = 30, bobotUts = 30, bobotUas = 40) {
        const wT = (bobotTugas !== null && bobotTugas !== void 0 ? bobotTugas : 30) / 100;
        const wU = (bobotUts !== null && bobotUts !== void 0 ? bobotUts : 30) / 100;
        const wA = (bobotUas !== null && bobotUas !== void 0 ? bobotUas : 40) / 100;
        const nilaiAkhir = parseFloat(((tugas * wT) + (uts * wU) + (uas * wA)).toFixed(2));
        const grade = this.nilaiToGrade(nilaiAkhir);
        const bobot = this.gradeToBobot(grade);
        return { nilaiAkhir, grade, bobot };
    },
    /**
     * Konversi nilai angka ke grade
     */
    nilaiToGrade(nilai) {
        if (nilai >= 85)
            return 'A';
        if (nilai >= 80)
            return 'A_MINUS';
        if (nilai >= 75)
            return 'B_PLUS';
        if (nilai >= 70)
            return 'B';
        if (nilai >= 65)
            return 'B_MINUS';
        if (nilai >= 60)
            return 'C_PLUS';
        if (nilai >= 55)
            return 'C';
        if (nilai >= 50)
            return 'C_MINUS';
        if (nilai >= 40)
            return 'D';
        return 'E';
    },
    /**
     * Dapatkan bobot dari grade
     */
    gradeToBobot(grade) {
        return BOBOT_NILAI[grade] || 0;
    },
    /**
     * List semua nilai untuk monitoring admin
     */
    async listAll(filters = {}) {
        const { tahunAkademik, semester, statusNilai, nim, prodiId } = filters;
        const where = {};
        if (tahunAkademik)
            where.tahunAkademik = tahunAkademik;
        if (semester)
            where.semester = semester === null || semester === void 0 ? void 0 : semester.toLowerCase();
        if (statusNilai)
            where.statusNilai = statusNilai;
        if (nim)
            where.mahasiswa = { nim: { $contains: nim } };
        if (prodiId)
            where.mahasiswa = { ...where.mahasiswa, program: { documentId: prodiId } };
        return await strapi.documents('plugin::siakad.nilai').findMany({
            filters: where,
            populate: ['mahasiswa', 'matakuliah'],
            status: 'published',
            sort: ['updatedAt:desc'],
        });
    },
    /**
     * Rekap progres pengisian nilai per kelas/jadwal
     */
    async getGradingProgress(tahunAkademik, semester, prodiId) {
        strapi.log.info(`[Monitoring] Params: TA=${tahunAkademik}, Sem=${semester}, Prodi=${prodiId}`);
        // Gunakan Documents API (Standard Strapi 5) agar data tidak double (Draft/Published otomatis di-merge)
        const filterObj = {
            tahunAkademik: tahunAkademik,
            semester: semester === null || semester === void 0 ? void 0 : semester.toLowerCase(),
            statusJadwal: { $ne: 'dibatalkan' }
        };
        if (prodiId) {
            filterObj.matakuliah = { program: { documentId: prodiId } };
        }
        const jadwalList = await strapi.documents('plugin::siakad.jadwal').findMany({
            filters: filterObj,
            populate: ['matakuliah', 'dosen'],
            status: 'published', // Gunakan published untuk data real, atau 'draft' jika belum publish
            sort: 'id:asc',
        });
        strapi.log.info(`[Monitoring] Found ${jadwalList.length} unique classes (Document API)`);
        const results = await Promise.all(jadwalList.map(async (j) => {
            var _a;
            const jad = j;
            if (!jad.matakuliah)
                return null; // Skip if matakuliah is not populated
            // 1. Hitung mahasiswa yang KRS-nya approved menggunakan Documents API
            const enrolled = await strapi.documents('plugin::siakad.krs').findMany({
                filters: {
                    jadwal: { documentId: jad.documentId },
                    statusKrs: 'approved'
                },
                populate: ['mahasiswa'],
                status: 'published',
            });
            const studentIds = enrolled.map((e) => { var _a; return (_a = e.mahasiswa) === null || _a === void 0 ? void 0 : _a.documentId; }).filter(id => !!id);
            const totalEnrolled = studentIds.length;
            let gradedCount = 0;
            if (totalEnrolled > 0) {
                // 2. Hitung mahasiswa yang sudah punya nilai final menggunakan Documents API
                const graded = await strapi.documents('plugin::siakad.nilai').findMany({
                    filters: {
                        matakuliah: { documentId: jad.matakuliah.documentId },
                        tahunAkademik,
                        semester: semester === null || semester === void 0 ? void 0 : semester.toLowerCase(),
                        statusNilai: 'final',
                        mahasiswa: {
                            documentId: { $in: studentIds }
                        }
                    },
                    fields: ['id'],
                    status: 'published',
                });
                gradedCount = graded.length;
            }
            return {
                id: jad.id,
                matakuliah: jad.matakuliah.nama || 'N/A',
                kode: jad.matakuliah.kode || 'N/A',
                dosen: ((_a = jad.dosen) === null || _a === void 0 ? void 0 : _a.nama) || 'N/A',
                kelas: jad.kelas,
                totalEnrolled,
                graded: gradedCount,
                progress: totalEnrolled > 0 ? Math.round((gradedCount / totalEnrolled) * 100) : 0,
                isComplete: totalEnrolled > 0 && gradedCount === totalEnrolled,
            };
        }));
        return results.filter(Boolean); // Filter out any nulls from skipped items
    },
    /**
     * List semua prodi dari API Program
     */
    async listPrograms() {
        strapi.log.info('[SIAKAD] Calling listPrograms service');
        try {
            // Gunakan query agar lebih fleksibel dan stabil di Strapi 5
            const prodis = await strapi.query('api::program.program').findMany({
                where: { publishedAt: { $notNull: true } },
                select: ['name', 'documentId'],
                orderBy: { name: 'asc' },
            });
            strapi.log.info(`[SIAKAD] Found ${(prodis === null || prodis === void 0 ? void 0 : prodis.length) || 0} programs`);
            return prodis;
        }
        catch (err) {
            strapi.log.error('[SIAKAD] Error listing programs:', err);
            return [];
        }
    },
});
