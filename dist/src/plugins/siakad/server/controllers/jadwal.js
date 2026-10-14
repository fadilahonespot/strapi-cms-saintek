"use strict";
/**
 * Controller Jadwal
 * Handler untuk API endpoint Jadwal
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * GET /siakad/jadwal/mahasiswa/:mahasiswaId
     * Dapatkan jadwal kuliah mahasiswa berdasarkan KRS yang sudah approved
     * Query params: tahunAkademik, semester
     * Jadwal dengan nilai final (matakuliah selesai) otomatis tidak ditampilkan
     */
    async byMahasiswa(ctx) {
        var _a, _b;
        const { mahasiswaId } = ctx.params;
        const { tahunAkademik, semester } = ctx.query;
        try {
            let documentId = String(mahasiswaId);
            let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({
                where: { documentId },
                select: ['id'],
            });
            if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaId))) {
                const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
                    where: { id: mahasiswaId },
                    select: ['documentId'],
                });
                if (mhs)
                    documentId = mhs.documentId;
            }
            const where = {
                mahasiswa: { documentId },
                statusKrs: 'approved',
            };
            if (tahunAkademik)
                where.tahunAkademik = tahunAkademik;
            if (semester)
                where.semester = semester;
            const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
                where,
                populate: ['matakuliah', 'jadwal', 'jadwal.dosen'],
            });
            const jadwalList = [];
            for (const krs of krsList) {
                if (!krs.jadwal)
                    continue;
                const k = krs;
                const mkId = (_b = (_a = k.matakuliah) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : k.matakuliah;
                const ta = k.tahunAkademik;
                const sem = k.semester;
                // Cek apakah mahasiswa sudah punya nilai final untuk matakuliah ini
                const nilaiFinal = await strapi.db.query('plugin::siakad.nilai').findOne({
                    where: {
                        mahasiswa: { documentId },
                        matakuliah: mkId,
                        tahunAkademik: ta,
                        semester: sem,
                        statusNilai: 'final',
                    },
                });
                if (nilaiFinal)
                    continue; // Sembunyikan jadwal jika nilai sudah final
                // Sembunyikan jadwal jika semester sudah lewat
                const semesterService = strapi.plugin('siakad').service('semester');
                const semInfo = await semesterService.getSemesterInfoAsync(ta, sem);
                if (semInfo === null || semInfo === void 0 ? void 0 : semInfo.isSemesterBerakhir)
                    continue;
                jadwalList.push({
                    ...krs.jadwal,
                    matakuliah: krs.matakuliah,
                    krsId: krs.id,
                });
            }
            ctx.body = { data: jadwalList };
        }
        catch (error) {
            strapi.log.error('[siakad:jadwal] Error getting jadwal by mahasiswa:', error);
            ctx.throw(500, error.message || 'Gagal mengambil jadwal kuliah');
        }
    },
    /**
     * GET /siakad/jadwal/dosen/:dosenId
     * Dapatkan jadwal mengajar dosen
     * Query params: tahunAkademik, semester, includeEnded (untuk Input Nilai - tampilkan jadwal semester lama agar bisa lihat history)
     */
    async byDosen(ctx) {
        var _a, _b, _c, _d;
        const { dosenId } = ctx.params;
        const { tahunAkademik, semester, includeEnded } = ctx.query;
        const skipSemesterEndedFilter = includeEnded === 'true' || includeEnded === true;
        try {
            let documentId = String(dosenId);
            let dosenVersions = await strapi.db.query('plugin::siakad.dosen').findMany({
                where: { documentId },
                select: ['id'],
            });
            if (dosenVersions.length === 0 && !isNaN(Number(dosenId))) {
                const dosenNode = await strapi.db.query('plugin::siakad.dosen').findOne({
                    where: { id: dosenId },
                    select: ['documentId'],
                });
                if (dosenNode)
                    documentId = dosenNode.documentId;
            }
            const filters = {
                dosen: { documentId: { $eq: documentId } },
                statusJadwal: 'aktif',
            };
            if (tahunAkademik)
                filters.tahunAkademik = tahunAkademik;
            if (semester)
                filters.semester = semester;
            const rawList = await strapi.documents('plugin::siakad.jadwal').findMany({
                filters,
                status: 'published',
                populate: ['matakuliah', 'dosen'],
                sort: ['hari:asc', 'jamMulai:asc'],
            });
            const jadwalList = [];
            for (const jadwal of rawList) {
                const j = jadwal;
                const jadwalId = j.id;
                const mkId = (_b = (_a = j.matakuliah) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : j.matakuliah;
                const ta = j.tahunAkademik;
                const sem = j.semester;
                // Ambil semua mahasiswa di jadwal ini (KRS approved)
                const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
                    where: { jadwal: jadwalId, statusKrs: 'approved' },
                    populate: ['mahasiswa'],
                });
                const semesterService = strapi.plugin('siakad').service('semester');
                const semInfo = await semesterService.getSemesterInfoAsync(ta, sem);
                if (krsList.length === 0) {
                    if (skipSemesterEndedFilter || !(semInfo === null || semInfo === void 0 ? void 0 : semInfo.isSemesterBerakhir))
                        jadwalList.push(jadwal);
                    continue;
                }
                let semuaFinal = true;
                for (const krs of krsList) {
                    const mhsId = (_d = (_c = krs.mahasiswa) === null || _c === void 0 ? void 0 : _c.id) !== null && _d !== void 0 ? _d : krs.mahasiswa;
                    const nilai = await strapi.db.query('plugin::siakad.nilai').findOne({
                        where: {
                            mahasiswa: mhsId,
                            matakuliah: mkId,
                            tahunAkademik: ta,
                            semester: sem,
                            statusNilai: 'final',
                        },
                    });
                    if (!nilai) {
                        semuaFinal = false;
                        break;
                    }
                }
                const tampilkan = skipSemesterEndedFilter
                    ? true
                    : !semuaFinal && !(semInfo === null || semInfo === void 0 ? void 0 : semInfo.isSemesterBerakhir);
                if (tampilkan)
                    jadwalList.push(jadwal);
            }
            ctx.body = { data: jadwalList };
        }
        catch (error) {
            strapi.log.error('[siakad:jadwal] Error getting jadwal by dosen:', error);
            ctx.throw(500, error.message || 'Gagal mengambil jadwal mengajar');
        }
    },
    /**
     * GET /siakad/jadwal
     * List semua jadwal (untuk monitoring admin) dengan deteksi konflik
     */
    async listAll(ctx) {
        const { tahunAkademik, semester } = ctx.query;
        try {
            const filters = {};
            if (tahunAkademik)
                filters.tahunAkademik = tahunAkademik;
            if (semester)
                filters.semester = semester;
            const results = await strapi.documents('plugin::siakad.jadwal').findMany({
                filters,
                status: 'published',
                populate: ['matakuliah', 'dosen', 'matakuliah.program'],
                sort: ['hari:asc', 'jamMulai:asc'],
            });
            // Deteksi Konflik (Physical & human resources)
            const enhancedResults = results.map((j, index, fullList) => {
                const conflicts = [];
                // Helper untuk cek overlap (jam)
                const isOverlap = (s1, e1, s2, e2) => {
                    return (s1 < e2 && e1 > s2);
                };
                const normalizeSesi = (s) => {
                    if (s === 'sesi_2' || s === '2')
                        return 'sesi_2';
                    if (s === 'penuh')
                        return 'penuh';
                    return 'sesi_1';
                };
                const isSameSession = (s1, s2) => {
                    const sess1 = normalizeSesi(s1);
                    const sess2 = normalizeSesi(s2);
                    return sess1 === sess2 || sess1 === 'penuh' || sess2 === 'penuh';
                };
                fullList.forEach((other, otherIdx) => {
                    var _a, _b, _c, _d;
                    if (index === otherIdx)
                        return;
                    if (j.hari !== other.hari)
                        return;
                    if (!isSameSession(j.sesi, other.sesi))
                        return; // Beda sesi tidak saling bentrok
                    const overlapping = isOverlap(j.jamMulai, j.jamSelesai, other.jamMulai, other.jamSelesai);
                    if (overlapping) {
                        // Konflik Ruangan
                        if (j.ruangan && j.ruangan === other.ruangan) {
                            conflicts.push(`Bentrok Ruangan: ${j.ruangan} digunakan bersama ${(_a = other.matakuliah) === null || _a === void 0 ? void 0 : _a.nama}`);
                        }
                        // Konflik Dosen
                        if (((_b = j.dosen) === null || _b === void 0 ? void 0 : _b.documentId) && j.dosen.documentId === ((_c = other.dosen) === null || _c === void 0 ? void 0 : _c.documentId)) {
                            conflicts.push(`Bentrok Dosen: ${j.dosen.nama} mengajar bersamaan di ${(_d = other.matakuliah) === null || _d === void 0 ? void 0 : _d.nama}`);
                        }
                    }
                });
                return {
                    ...j,
                    conflicts: Array.from(new Set(conflicts)),
                    isFull: (j.terisi || 0) >= (j.kapasitas || 40),
                    utilization: j.kapasitas ? Math.round(((j.terisi || 0) / j.kapasitas) * 100) : 0
                };
            });
            ctx.body = { data: enhancedResults };
        }
        catch (error) {
            strapi.log.error('[siakad:jadwal] Error listing all jadwal:', error);
            ctx.throw(500, error.message || 'Gagal mengambil data monitoring jadwal');
        }
    },
});
