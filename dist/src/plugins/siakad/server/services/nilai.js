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
            const sks = ((_a = n.matakuliah) === null || _a === void 0 ? void 0 : _a.sks) || 0;
            const bobot = BOBOT_NILAI[n.grade] || 0;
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
    async hitungIPS(mahasiswaId, tahunAkademik, semester) {
        var _a;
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
        var _a, _b, _c, _d;
        const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
            where: { id: mahasiswaId },
            populate: ['program'],
        });
        if (!mahasiswa) {
            throw new Error('Mahasiswa tidak ditemukan');
        }
        const semesterService = strapi.plugin('siakad').service('semester');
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
        const nilaiMap = new Map();
        for (const n of nilaiList) {
            const key = `${(_b = (_a = n.matakuliah) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : n.matakuliah}-${n.tahunAkademik}-${n.semester}`;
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
        const transkripList = [];
        for (const krs of krsList) {
            const k = krs;
            const mkId = (_d = (_c = k.matakuliah) === null || _c === void 0 ? void 0 : _c.id) !== null && _d !== void 0 ? _d : k.matakuliah;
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
        const lulus = GRADE_LULUS.includes(nilai.grade);
        return { lulus, nilai };
    },
    /**
     * Hitung nilai akhir (30% Tugas + 30% UTS + 40% UAS) dan turunannya (grade, bobot)
     */
    hitungNilaiAkhirDanGrade(tugas, uts, uas) {
        const nilaiAkhir = parseFloat(((tugas * 0.3) + (uts * 0.3) + (uas * 0.4)).toFixed(2));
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
});
