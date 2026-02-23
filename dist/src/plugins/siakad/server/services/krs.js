"use strict";
/**
 * Service KRS (Kartu Rencana Studi)
 * Business logic untuk pengambilan mata kuliah
 */
Object.defineProperty(exports, "__esModule", { value: true });
// Batas SKS berdasarkan IPK
const BATAS_SKS = {
    'ipk_0_2': 16, // IPK < 2.0
    'ipk_2_25': 18, // IPK 2.0 - 2.49
    'ipk_25_3': 20, // IPK 2.5 - 2.99
    'ipk_3_35': 22, // IPK 3.0 - 3.49
    'ipk_35_4': 24, // IPK >= 3.5
};
// Grade minimal untuk lulus prerequisite
const GRADE_LULUS = ['A', 'A_MINUS', 'B_PLUS', 'B', 'B_MINUS', 'C_PLUS', 'C'];
exports.default = ({ strapi }) => ({
    /**
     * Hitung batas SKS berdasarkan IPK
     */
    hitungBatasSks(ipk) {
        if (ipk >= 3.5)
            return BATAS_SKS['ipk_35_4'];
        if (ipk >= 3.0)
            return BATAS_SKS['ipk_3_35'];
        if (ipk >= 2.5)
            return BATAS_SKS['ipk_25_3'];
        if (ipk >= 2.0)
            return BATAS_SKS['ipk_2_25'];
        return BATAS_SKS['ipk_0_2'];
    },
    /**
     * Validasi pengambilan KRS
     */
    async validateKRS(mahasiswaId, matakuliahIds, tahunAkademik, semester) {
        const errors = [];
        const warnings = [];
        // Ambil data mahasiswa
        const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
            where: { id: mahasiswaId },
            populate: ['program'],
        });
        if (!mahasiswa) {
            return { valid: false, errors: ['Mahasiswa tidak ditemukan'], warnings };
        }
        // Cek status mahasiswa
        if (mahasiswa.statusMahasiswa !== 'aktif') {
            errors.push(`Mahasiswa tidak aktif (status: ${mahasiswa.statusMahasiswa})`);
        }
        // Hitung batas SKS
        const ipk = mahasiswa.ipk || 0;
        const batasSks = this.hitungBatasSks(ipk);
        // Ambil data mata kuliah yang akan diambil
        const matakuliahList = await strapi.db.query('plugin::siakad.matakuliah').findMany({
            where: { id: { $in: matakuliahIds } },
            populate: ['prerequisite'],
        });
        // Hitung total SKS yang akan diambil
        const totalSksAmbil = matakuliahList.reduce((sum, mk) => sum + (mk.sks || 0), 0);
        if (totalSksAmbil > batasSks) {
            errors.push(`Total SKS (${totalSksAmbil}) melebihi batas (${batasSks}) berdasarkan IPK ${ipk}`);
        }
        // Cek setiap mata kuliah
        for (const mk of matakuliahList) {
            // Cek status mata kuliah
            if (mk.statusMatakuliah !== 'aktif') {
                errors.push(`Mata kuliah "${mk.nama}" tidak aktif`);
                continue;
            }
            // Cek kuota
            const enrolled = await strapi.db.query('plugin::siakad.krs').count({
                where: {
                    matakuliah: mk.id,
                    tahunAkademik,
                    semester,
                    statusKrs: { $in: ['pending', 'approved'] },
                },
            });
            if (enrolled >= (mk.kuota || 40)) {
                errors.push(`Kuota mata kuliah "${mk.nama}" sudah penuh (${enrolled}/${mk.kuota})`);
            }
            // Cek prerequisite
            if (mk.prerequisite) {
                const prerequisiteId = mk.prerequisite.id || mk.prerequisite;
                const nilaiPrereq = await strapi.db.query('plugin::siakad.nilai').findOne({
                    where: {
                        mahasiswa: mahasiswaId,
                        matakuliah: prerequisiteId,
                        statusNilai: 'final',
                    },
                });
                if (!nilaiPrereq) {
                    const prereqMk = await strapi.db.query('plugin::siakad.matakuliah').findOne({
                        where: { id: prerequisiteId },
                    });
                    errors.push(`Belum mengambil prerequisite "${prereqMk === null || prereqMk === void 0 ? void 0 : prereqMk.nama}" untuk "${mk.nama}"`);
                }
                else if (!GRADE_LULUS.includes(nilaiPrereq.grade)) {
                    errors.push(`Belum lulus prerequisite untuk "${mk.nama}" (grade: ${nilaiPrereq.grade})`);
                }
            }
            // Cek apakah sudah pernah lulus
            const nilaiExisting = await strapi.db.query('plugin::siakad.nilai').findOne({
                where: {
                    mahasiswa: mahasiswaId,
                    matakuliah: mk.id,
                    statusNilai: 'final',
                },
            });
            if (nilaiExisting && GRADE_LULUS.includes(nilaiExisting.grade)) {
                warnings.push(`Mata kuliah "${mk.nama}" sudah lulus dengan grade ${nilaiExisting.grade}`);
            }
            // Cek apakah sudah ada di KRS semester ini
            const krsExisting = await strapi.db.query('plugin::siakad.krs').findOne({
                where: {
                    mahasiswa: mahasiswaId,
                    matakuliah: mk.id,
                    tahunAkademik,
                    semester,
                    statusKrs: { $in: ['pending', 'approved'] },
                },
            });
            if (krsExisting) {
                errors.push(`Mata kuliah "${mk.nama}" sudah ada di KRS semester ini`);
            }
        }
        return {
            valid: errors.length === 0,
            errors,
            warnings,
            summary: {
                totalSksAmbil,
                batasSks,
                ipk,
                jumlahMatakuliah: matakuliahList.length,
            },
        };
    },
    /**
     * Ajukan KRS
     */
    async ajukanKRS(mahasiswaId, matakuliahIds, tahunAkademik, semester) {
        // Validasi dulu
        const validation = await this.validateKRS(mahasiswaId, matakuliahIds, tahunAkademik, semester);
        if (!validation.valid) {
            return {
                success: false,
                errors: validation.errors,
                warnings: validation.warnings,
            };
        }
        // Buat KRS entries dengan mencari jadwal yang sesuai
        const krsEntries = [];
        for (const mkId of matakuliahIds) {
            // Pastikan matakuliah ID adalah number
            const matakuliahId = Number(mkId);
            strapi.log.info(`[SIAKAD] Creating KRS for matakuliah ${matakuliahId}, mahasiswa ${mahasiswaId}, tahun ${tahunAkademik}, semester ${semester}`);
            // Cari jadwal yang sesuai dengan matakuliah, tahun akademik, dan semester
            const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
                where: {
                    matakuliah: matakuliahId,
                    tahunAkademik,
                    semester,
                    statusJadwal: 'aktif',
                    publishedAt: { $notNull: true },
                },
                orderBy: [{ createdAt: 'desc' }], // Ambil yang terbaru jika ada beberapa
            });
            const jadwalId = jadwal ? jadwal.id : null;
            if (jadwal) {
                strapi.log.info(`[SIAKAD] Found jadwal ${jadwalId} for matakuliah ${matakuliahId}`);
            }
            else {
                strapi.log.warn(`[SIAKAD] No active jadwal found for matakuliah ${matakuliahId}, tahun ${tahunAkademik}, semester ${semester}`);
            }
            // Pastikan data yang akan di-create lengkap
            const krsData = {
                mahasiswa: Number(mahasiswaId),
                matakuliah: matakuliahId, // PASTIKAN matakuliah selalu terisi
                tahunAkademik,
                semester,
                statusKrs: 'pending',
                tanggalPengajuan: new Date(),
            };
            // Hanya tambahkan jadwal jika ditemukan (tidak null)
            if (jadwalId) {
                krsData.jadwal = jadwalId;
            }
            strapi.log.info(`[SIAKAD] Creating KRS with data:`, {
                mahasiswa: krsData.mahasiswa,
                matakuliah: krsData.matakuliah,
                jadwal: krsData.jadwal || 'null',
                tahunAkademik: krsData.tahunAkademik,
                semester: krsData.semester,
            });
            // JANGAN disable lifecycle - biarkan lifecycle hooks bekerja untuk memastikan data lengkap
            // Lifecycle hooks akan memastikan matakuliah dan jadwal terisi dengan benar
            const entry = await strapi.db.query('plugin::siakad.krs').create({
                data: krsData,
            });
            // Verifikasi bahwa entry berhasil dibuat dengan data lengkap
            const verified = await strapi.db.query('plugin::siakad.krs').findOne({
                where: { id: entry.id },
                populate: ['matakuliah', 'jadwal'],
            });
            strapi.log.info(`[SIAKAD] KRS ${entry.id} created. Verified:`, {
                hasMatakuliah: !!(verified === null || verified === void 0 ? void 0 : verified.matakuliah),
                hasJadwal: !!(verified === null || verified === void 0 ? void 0 : verified.jadwal),
                matakuliahId: (verified === null || verified === void 0 ? void 0 : verified.matakuliah) ? (typeof verified.matakuliah === 'object' ? verified.matakuliah.id : verified.matakuliah) : null,
                jadwalId: (verified === null || verified === void 0 ? void 0 : verified.jadwal) ? (typeof verified.jadwal === 'object' ? verified.jadwal.id : verified.jadwal) : null,
            });
            krsEntries.push(verified || entry);
        }
        strapi.log.info(`[SIAKAD] KRS submitted for mahasiswa ${mahasiswaId}: ${matakuliahIds.length} mata kuliah`);
        return {
            success: true,
            krsEntries,
            warnings: validation.warnings,
            summary: validation.summary,
        };
    },
    /**
     * Approve KRS
     */
    async approveKRS(krsId, dosenId, catatan) {
        var _a;
        // Query dengan populate lengkap untuk debugging
        const krs = await strapi.db.query('plugin::siakad.krs').findOne({
            where: { id: krsId },
            populate: ['matakuliah', 'jadwal'],
        });
        if (!krs) {
            throw new Error('KRS tidak ditemukan');
        }
        const krsData = krs;
        strapi.log.info(`[SIAKAD] Approving KRS ${krsId}`, {
            currentStatus: krsData.statusKrs,
            hasMatakuliah: !!krsData.matakuliah,
            matakuliahValue: krsData.matakuliah,
            hasJadwal: !!krsData.jadwal,
            jadwalValue: krsData.jadwal,
            tahunAkademik: krsData.tahunAkademik,
            semester: krsData.semester,
        });
        if (krsData.statusKrs !== 'pending') {
            throw new Error(`KRS sudah ${krsData.statusKrs}`);
        }
        // Extract matakuliah ID - coba berbagai cara
        let matakuliahId = null;
        if (krsData.matakuliah) {
            if (typeof krsData.matakuliah === 'number') {
                matakuliahId = krsData.matakuliah;
            }
            else if (typeof krsData.matakuliah === 'object' && krsData.matakuliah.id) {
                matakuliahId = krsData.matakuliah.id;
            }
            else if (typeof krsData.matakuliah === 'object' && krsData.matakuliah.documentId) {
                // Jika hanya ada documentId, query untuk mendapatkan id
                const mk = await strapi.db.query('plugin::siakad.matakuliah').findOne({
                    where: { documentId: krsData.matakuliah.documentId },
                });
                if (mk)
                    matakuliahId = mk.id;
            }
        }
        // Jika masih belum dapat, coba query langsung dari database
        if (!matakuliahId) {
            try {
                const rawKrs = await strapi.db.connection.raw(`SELECT matakuliah_id FROM siakad_krs WHERE id = ? LIMIT 1`, [krsId]);
                if (rawKrs && Array.isArray(rawKrs) && rawKrs[0] && rawKrs[0].length > 0) {
                    const fkValue = (_a = rawKrs[0][0]) === null || _a === void 0 ? void 0 : _a.matakuliah_id;
                    if (fkValue)
                        matakuliahId = Number(fkValue);
                }
            }
            catch (rawErr) {
                strapi.log.warn(`[SIAKAD] Raw query failed:`, rawErr.message);
            }
        }
        if (!matakuliahId) {
            strapi.log.error(`[SIAKAD] Cannot find matakuliah ID for KRS ${krsId}. KRS data:`, {
                id: krsData.id,
                matakuliah: krsData.matakuliah,
                keys: Object.keys(krsData),
            });
            throw new Error('Mata kuliah tidak ditemukan di KRS. Pastikan KRS memiliki relasi ke mata kuliah.');
        }
        strapi.log.info(`[SIAKAD] Extracted matakuliah ID: ${matakuliahId} for KRS ${krsId}`);
        // Extract atau cari jadwal ID
        let jadwalId = null;
        // Cek apakah jadwal sudah ada
        if (krsData.jadwal) {
            if (typeof krsData.jadwal === 'number') {
                jadwalId = krsData.jadwal;
            }
            else if (typeof krsData.jadwal === 'object' && krsData.jadwal.id) {
                jadwalId = krsData.jadwal.id;
            }
        }
        // Jika belum ada jadwal, cari yang sesuai
        if (!jadwalId) {
            strapi.log.info(`[SIAKAD] Searching for jadwal for matakuliah ${matakuliahId}, tahun ${krsData.tahunAkademik}, semester ${krsData.semester}`);
            const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
                where: {
                    matakuliah: matakuliahId,
                    tahunAkademik: krsData.tahunAkademik,
                    semester: krsData.semester,
                    statusJadwal: 'aktif',
                    publishedAt: { $notNull: true },
                },
                orderBy: [{ createdAt: 'desc' }],
            });
            if (jadwal) {
                jadwalId = jadwal.id;
                strapi.log.info(`[SIAKAD] Found jadwal ${jadwalId} for KRS ${krsId}`);
            }
            else {
                strapi.log.warn(`[SIAKAD] No active jadwal found for matakuliah ${matakuliahId}, tahun ${krsData.tahunAkademik}, semester ${krsData.semester}`);
            }
        }
        else {
            strapi.log.info(`[SIAKAD] Using existing jadwal ${jadwalId} for KRS ${krsId}`);
        }
        // Build update data - selalu pastikan matakuliah dan jadwal terisi
        const updateData = {
            statusKrs: 'approved',
            tanggalApproval: new Date(),
            approvedBy: dosenId,
        };
        // Selalu update matakuliah jika belum terisi atau berbeda
        if (matakuliahId) {
            updateData.matakuliah = matakuliahId;
        }
        // Update jadwal jika ditemukan
        if (jadwalId) {
            updateData.jadwal = jadwalId;
        }
        // Update catatan jika ada
        if (catatan !== undefined) {
            updateData.catatan = catatan;
        }
        strapi.log.info(`[SIAKAD] Updating KRS ${krsId} with data:`, updateData);
        // Gunakan entityService untuk memastikan lifecycle hooks dipanggil
        // Tapi jika tidak tersedia, gunakan db.query dengan disable lifecycle untuk menghindari loop
        let updated;
        try {
            // Coba gunakan entityService jika tersedia (Strapi 4 style)
            if (strapi.entityService) {
                strapi.db.lifecycles.disable();
                updated = await strapi.entityService.update('plugin::siakad.krs', krsId, {
                    data: updateData,
                });
                strapi.db.lifecycles.enable();
            }
            else {
                // Gunakan db.query dengan disable lifecycle untuk menghindari infinite loop
                strapi.db.lifecycles.disable();
                updated = await strapi.db.query('plugin::siakad.krs').update({
                    where: { id: krsId },
                    data: updateData,
                });
                strapi.db.lifecycles.enable();
            }
        }
        catch (updateError) {
            strapi.db.lifecycles.enable();
            strapi.log.error(`[SIAKAD] Error updating KRS ${krsId}:`, updateError);
            throw updateError;
        }
        // Verifikasi bahwa update berhasil dengan populate
        const verified = await strapi.db.query('plugin::siakad.krs').findOne({
            where: { id: krsId },
            populate: ['matakuliah', 'jadwal', 'mahasiswa', 'approvedBy'],
        });
        strapi.log.info(`[SIAKAD] Successfully approved KRS ${krsId}`, {
            matakuliahId,
            jadwalId,
            verifiedMatakuliah: !!(verified === null || verified === void 0 ? void 0 : verified.matakuliah),
            verifiedJadwal: !!(verified === null || verified === void 0 ? void 0 : verified.jadwal),
            updateData: updateData,
        });
        // Jika masih kosong setelah update, coba update langsung ke database menggunakan raw query
        if ((!(verified === null || verified === void 0 ? void 0 : verified.matakuliah) && matakuliahId) || (!(verified === null || verified === void 0 ? void 0 : verified.jadwal) && jadwalId)) {
            strapi.log.warn(`[SIAKAD] Relations still empty after update, trying raw query update...`);
            try {
                const rawUpdates = [];
                const rawParams = [];
                if (!(verified === null || verified === void 0 ? void 0 : verified.matakuliah) && matakuliahId) {
                    rawUpdates.push('matakuliah_id = ?');
                    rawParams.push(matakuliahId);
                }
                if (!(verified === null || verified === void 0 ? void 0 : verified.jadwal) && jadwalId) {
                    rawUpdates.push('jadwal_id = ?');
                    rawParams.push(jadwalId);
                }
                if (rawUpdates.length > 0) {
                    rawParams.push(krsId);
                    const rawSql = `UPDATE siakad_krs SET ${rawUpdates.join(', ')} WHERE id = ?`;
                    await strapi.db.connection.raw(rawSql, rawParams);
                    strapi.log.info(`[SIAKAD] Updated KRS ${krsId} directly in database using raw query`);
                    // Query ulang setelah raw update
                    const rawVerified = await strapi.db.query('plugin::siakad.krs').findOne({
                        where: { id: krsId },
                        populate: ['matakuliah', 'jadwal', 'mahasiswa', 'approvedBy'],
                    });
                    return rawVerified || verified || updated;
                }
            }
            catch (rawErr) {
                strapi.log.error(`[SIAKAD] Raw query update failed:`, rawErr.message);
            }
        }
        return verified || updated;
    },
    /**
     * Reject KRS
     */
    async rejectKRS(krsId, dosenId, catatan) {
        const krs = await strapi.db.query('plugin::siakad.krs').findOne({
            where: { id: krsId },
        });
        if (!krs) {
            throw new Error('KRS tidak ditemukan');
        }
        if (krs.statusKrs !== 'pending') {
            throw new Error(`KRS sudah ${krs.statusKrs}`);
        }
        return await strapi.db.query('plugin::siakad.krs').update({
            where: { id: krsId },
            data: {
                statusKrs: 'rejected',
                tanggalApproval: new Date(),
                approvedBy: dosenId,
                catatan,
            },
        });
    },
    /**
     * List semua KRS (untuk admin UI) dengan filter opsional
     */
    async listKRS(filters) {
        const where = {};
        if (filters === null || filters === void 0 ? void 0 : filters.tahunAkademik)
            where.tahunAkademik = filters.tahunAkademik;
        if (filters === null || filters === void 0 ? void 0 : filters.semester)
            where.semester = filters.semester;
        if (filters === null || filters === void 0 ? void 0 : filters.statusKrs)
            where.statusKrs = filters.statusKrs;
        if (filters === null || filters === void 0 ? void 0 : filters.mahasiswaId)
            where.mahasiswa = filters.mahasiswaId;
        return await strapi.db.query('plugin::siakad.krs').findMany({
            where,
            populate: ['mahasiswa', 'matakuliah', 'jadwal', 'approvedBy'], // PASTIKAN populate relasi lengkap
            orderBy: [
                { tahunAkademik: 'desc' },
                { semester: 'desc' },
                { tanggalPengajuan: 'desc' },
            ],
        });
    },
    /**
     * Dapatkan KRS mahasiswa per semester
     */
    async getKRSMahasiswa(mahasiswaIdentifier, tahunAkademik, semester) {
        let documentId = String(mahasiswaIdentifier);
        // Mengecek apakah identifier adalah documentId (ada hasil di DB)
        let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({
            where: { documentId },
            select: ['id'],
        });
        // Fallback jika identifier adalah ID numeric
        if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaIdentifier))) {
            const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
                where: { id: mahasiswaIdentifier },
                select: ['documentId']
            });
            if (mhs) {
                documentId = mhs.documentId;
            }
        }
        const where = { mahasiswa: { documentId } };
        if (tahunAkademik)
            where.tahunAkademik = tahunAkademik;
        if (semester)
            where.semester = semester;
        return await strapi.db.query('plugin::siakad.krs').findMany({
            where,
            populate: ['mahasiswa', 'matakuliah', 'jadwal', 'approvedBy'],
            orderBy: [
                { tahunAkademik: 'desc' },
                { semester: 'desc' },
                { createdAt: 'desc' }, // Terbaru ke terlama berdasarkan tanggal pengajuan
            ],
        });
    },
    /**
     * KRS dengan status pending untuk mahasiswa yang dosen walinya = dosenId
     */
    async getKRSByDosenWali(dosenIdentifier, tahunAkademik, semester) {
        strapi.log.info(`[SIAKAD:KRS] getKRSByDosenWali (Identifier: ${dosenIdentifier})`);
        let documentId = String(dosenIdentifier);
        // 1. Dapatkan SEMUA ID versi dosen ini (draf & publik)
        let dosenVersions = await strapi.db.query('plugin::siakad.dosen').findMany({
            where: { documentId },
            select: ['id'],
        });
        // Fallback jika identifier adalah ID numeric
        if (dosenVersions.length === 0 && !isNaN(Number(dosenIdentifier))) {
            const dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
                where: { id: dosenIdentifier },
                select: ['documentId'],
            });
            if (!dosen)
                return [];
            documentId = dosen.documentId;
            dosenVersions = await strapi.db.query('plugin::siakad.dosen').findMany({
                where: { documentId },
                select: ['id'],
            });
        }
        if (dosenVersions.length === 0)
            return [];
        const dosenIds = dosenVersions.map(v => v.id);
        // 3. Dapatkan Document ID dari semua mahasiswa bimbingan dosen ini
        const mahasiswas = await strapi.db.query('plugin::siakad.mahasiswa').findMany({
            where: { dosenWali: { $in: dosenIds } },
            select: ['documentId'],
        });
        const mhsDocIds = [...new Set(mahasiswas.map(m => m.documentId).filter(Boolean))];
        if (mhsDocIds.length === 0)
            return [];
        // 4. Cari KRS yang berafiliasi dengan Mahasiswa tersebut
        const where = {
            statusKrs: 'pending',
            mahasiswa: { documentId: { $in: mhsDocIds } },
        };
        if (tahunAkademik)
            where.tahunAkademik = tahunAkademik;
        if (semester)
            where.semester = semester;
        const result = await strapi.db.query('plugin::siakad.krs').findMany({
            where,
            populate: ['mahasiswa', 'matakuliah', 'jadwal'],
            orderBy: [
                { tahunAkademik: 'desc' },
                { semester: 'desc' },
                { tanggalPengajuan: 'desc' },
            ],
        });
        strapi.log.info(`[SIAKAD:KRS] Found ${result.length} entries for Dosen DocID ${documentId}`);
        return result;
    },
});
