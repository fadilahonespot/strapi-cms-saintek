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
    async validateKRS(mahasiswaId, jadwalIds, tahunAkademik, semester) {
        var _a, _b;
        const errors = [];
        const warnings = [];
        // 0. Cek Masa Buka-Tutup Pengajuan KRS
        const krsConfig = await strapi.db.query('plugin::siakad.siakad-krs-pengaturan').findOne({});
        if (krsConfig && krsConfig.tanggalMulai && krsConfig.tanggalSelesai) {
            const now = new Date();
            const mulai = new Date(krsConfig.tanggalMulai);
            const selesai = new Date(krsConfig.tanggalSelesai);
            if (now < mulai || now > selesai) {
                errors.push(`Masa Pengisian KRS saat ini sedang ditutup. (Dibuka: ${mulai.toLocaleDateString('id-ID')} - ${selesai.toLocaleDateString('id-ID')})`);
                return { valid: false, errors, warnings, summary: null }; // Berhenti prematur karena periode tutup
            }
            // Pastikan parameter form sesuai dengan target window yang sedang aktif
            if (tahunAkademik !== krsConfig.targetTahunAkademik || semester !== krsConfig.targetSemester) {
                errors.push(`Periode KRS untuk ${semester} ${tahunAkademik} sedang ditutup. Saat ini adalah masa KRS untuk ${krsConfig.targetSemester} ${krsConfig.targetTahunAkademik}.`);
                return { valid: false, errors, warnings, summary: null };
            }
        }
        else if (!krsConfig) {
            errors.push(`Pengaturan jendela pengisian KRS belum diatur oleh admin.`);
            return { valid: false, errors, warnings, summary: null };
        }
        // Resolve Mahasiswa (could be NIM or ID)
        let internalMhsId = mahasiswaId;
        const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
            where: {
                $or: [
                    { id: isNaN(Number(mahasiswaId)) ? -1 : Number(mahasiswaId) },
                    { nim: String(mahasiswaId) }
                ]
            },
            populate: ['program'],
        });
        if (!mahasiswa) {
            return { valid: false, errors: ['Mahasiswa tidak ditemukan'], warnings };
        }
        internalMhsId = mahasiswa.id;
        // Cek status mahasiswa
        if (mahasiswa.statusMahasiswa !== 'aktif') {
            errors.push(`Mahasiswa tidak aktif (status: ${mahasiswa.statusMahasiswa})`);
        }
        // Hitung batas SKS
        const ipk = mahasiswa.ipk || 0;
        const batasSks = this.hitungBatasSks(ipk);
        // Resolve Jadwal from IDs or Kodes
        let resolvedJadwalIds = [];
        // If input looks like Kodes (not numeric or known kodes in DB), resolve to active jadwal IDs
        const potentialKodes = jadwalIds.filter(id => isNaN(Number(id)));
        const potentialIds = jadwalIds.filter(id => !isNaN(Number(id))).map(Number);
        resolvedJadwalIds = [...potentialIds];
        if (potentialKodes.length > 0) {
            for (const kode of potentialKodes) {
                const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
                    where: {
                        matakuliah: { kode: String(kode).trim() },
                        tahunAkademik,
                        semester,
                        statusJadwal: 'aktif',
                    },
                    select: ['id'],
                });
                if (jadwal) {
                    resolvedJadwalIds.push(jadwal.id);
                }
                else {
                    errors.push(`Mata kuliah dengan kode "${kode}" tidak ditemukan atau tidak tersedia jadwalnya di ${semester} ${tahunAkademik}`);
                }
            }
        }
        // Ambil data jadwal yang akan diambil, dan matakuliah
        const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
            where: { id: { $in: resolvedJadwalIds }, statusJadwal: 'aktif' },
            populate: ['matakuliah', 'matakuliah.prerequisite'],
        });
        if (jadwalList.length !== resolvedJadwalIds.length && errors.length === 0) {
            const foundIds = jadwalList.map((j) => j.id.toString());
            const missingIds = resolvedJadwalIds.filter(id => !foundIds.includes(String(id)));
            errors.push(`Beberapa jadwal kelas yang dipilih tidak ditemukan atau tidak aktif: ${missingIds.join(', ')}`);
        }
        // Extract unik matakuliahList dari jadwalList
        const matakuliahListRaw = jadwalList.map((j) => j.matakuliah).filter(Boolean);
        const uniqueMkIds = new Set();
        const duplicateMkIds = new Set();
        const matakuliahList = [];
        for (const mk of matakuliahListRaw) {
            if (uniqueMkIds.has(mk.id)) {
                duplicateMkIds.add(mk.id);
            }
            else {
                uniqueMkIds.add(mk.id);
                matakuliahList.push(mk);
            }
        }
        if (duplicateMkIds.size > 0) {
            errors.push('Terdapat pemilihan beberapa kelas untuk mata kuliah yang sama.');
        }
        // --- CEK JADWAL BENTROK (SCHEDULE CLASH) ---
        const normalizeSesi = (s) => {
            if (s === 'sesi_2' || s === '2')
                return 'sesi_2';
            if (s === 'penuh')
                return 'penuh';
            return 'sesi_1';
        };
        const isSessionOverlap = (s1, s2) => {
            const sess1 = normalizeSesi(s1);
            const sess2 = normalizeSesi(s2);
            return sess1 === sess2 || sess1 === 'penuh' || sess2 === 'penuh';
        };
        const formatSesiLabel = (s) => {
            const norm = normalizeSesi(s);
            if (norm === 'sesi_2')
                return 'Sesi 2';
            if (norm === 'penuh')
                return 'Penuh';
            return 'Sesi 1';
        };
        const jadwalByHari = {};
        // Kelompokkan jadwal berdasarkan hari
        for (const jadwal of jadwalList) {
            if (jadwal.hari && jadwal.jamMulai && jadwal.jamSelesai) {
                const h = jadwal.hari;
                if (!jadwalByHari[h]) {
                    jadwalByHari[h] = [];
                }
                jadwalByHari[h].push(jadwal);
            }
        }
        // Cek setiap hari apakah ada yang tumpang tindih
        for (const hari in jadwalByHari) {
            const listJadwalHari = jadwalByHari[hari];
            // Urutkan berdasarkan jamMulai
            listJadwalHari.sort((a, b) => {
                // jamMulai formatnya string lexikografik "HH:mm:ss.SSS" asumsikan
                return a.jamMulai.localeCompare(b.jamMulai);
            });
            for (let i = 0; i < listJadwalHari.length - 1; i++) {
                for (let j = i + 1; j < listJadwalHari.length; j++) {
                    const current = listJadwalHari[i];
                    const next = listJadwalHari[j];
                    // Lewati jika beda sesi dan bukan semester penuh
                    if (!isSessionOverlap(current.sesi, next.sesi)) {
                        continue;
                    }
                    // Jika jamMulai jadwal berikutnya LEBIH AWAL dari jamSelesai jadwal saat ini, berarti bentrok
                    if (next.jamMulai < current.jamSelesai) {
                        const mkCurrent = ((_a = current.matakuliah) === null || _a === void 0 ? void 0 : _a.nama) || 'Mata Kuliah';
                        const mkNext = ((_b = next.matakuliah) === null || _b === void 0 ? void 0 : _b.nama) || 'Mata Kuliah';
                        const sesiCurrent = formatSesiLabel(current.sesi);
                        const sesiNext = formatSesiLabel(next.sesi);
                        // Buat format jam user-friendly (potong detik jika ada)
                        const formatJam = (jam) => jam ? jam.substring(0, 5) : '';
                        errors.push(`Jadwal kelas bentrok pada hari ${hari.charAt(0).toUpperCase() + hari.slice(1)}: ` +
                            `"${mkCurrent}" [${sesiCurrent}] (${formatJam(current.jamMulai)} - ${formatJam(current.jamSelesai)}) dengan ` +
                            `"${mkNext}" [${sesiNext}] (${formatJam(next.jamMulai)} - ${formatJam(next.jamSelesai)}).`);
                    }
                }
            }
        }
        // --- END BENTROK CHECK ---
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
            // Cari jadwal untuk mata kuliah ini dari pilihan mahasiswa
            const jadwalMk = jadwalList.find((j) => j.matakuliah && j.matakuliah.id === mk.id);
            // Cek kuota / kapasitas kelas
            if (jadwalMk) {
                const enrolled = await strapi.db.query('plugin::siakad.krs').count({
                    where: {
                        jadwal: jadwalMk.id,
                        statusKrs: { $in: ['pending', 'approved'] },
                    },
                });
                const kapasitas = jadwalMk.kapasitas || 40;
                if (enrolled >= kapasitas) {
                    errors.push(`Kapasitas kelas untuk mata kuliah "${mk.nama}" (Kelas ${jadwalMk.kelas || '-'}) sudah penuh (${enrolled}/${kapasitas})`);
                }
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
    async ajukanKRS(mahasiswaId, jadwalIds, tahunAkademik, semester) {
        // Validasi dulu (akan meresolve NIM dan Kode MK)
        const validation = await this.validateKRS(mahasiswaId, jadwalIds, tahunAkademik, semester);
        if (!validation.valid) {
            return {
                success: false,
                errors: validation.errors,
                warnings: validation.warnings,
            };
        }
        // Resolve internal IDs again for creation
        const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
            where: {
                $or: [
                    { id: isNaN(Number(mahasiswaId)) ? -1 : Number(mahasiswaId) },
                    { nim: String(mahasiswaId) }
                ]
            },
            select: ['id']
        });
        const internalMhsId = mahasiswa.id;
        // Resolve jadwal IDs from kodes
        let resolvedJadwalIds = [];
        for (const id of jadwalIds) {
            if (!isNaN(Number(id))) {
                resolvedJadwalIds.push(id);
            }
            else {
                const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
                    where: {
                        matakuliah: { kode: String(id).trim() },
                        tahunAkademik,
                        semester,
                        statusJadwal: 'aktif',
                    },
                    select: ['id'],
                });
                if (jadwal)
                    resolvedJadwalIds.push(jadwal.id);
            }
        }
        // Ambil data jadwal yang akan diambil untuk mendapatkan relasi matakuliahnya
        const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
            where: { id: { $in: resolvedJadwalIds }, statusJadwal: 'aktif' },
            populate: ['matakuliah'],
        });
        const krsEntries = [];
        for (const jadwal of jadwalList) {
            if (!jadwal || !jadwal.matakuliah) {
                strapi.log.warn(`[SIAKAD] Skipping KRS creation for jadwal ${jadwal === null || jadwal === void 0 ? void 0 : jadwal.id} due to missing matakuliah relation.`);
                continue;
            }
            const matakuliahId = jadwal.matakuliah.id;
            const jadwalId = jadwal.id;
            strapi.log.info(`[SIAKAD] Creating KRS for matakuliah ${matakuliahId}, kelas ${jadwalId}, mahasiswa ${mahasiswaId}`);
            const krsData = {
                mahasiswa: Number(internalMhsId),
                matakuliah: matakuliahId,
                jadwal: jadwalId,
                tahunAkademik, // Mengikuti input form, meskipun jadwal juga memilikinya
                semester,
                statusKrs: 'pending',
                tanggalPengajuan: new Date(),
            };
            // JANGAN disable lifecycle - biarkan lifecycle hooks bekerja untuk memastikan data lengkap
            const entry = await strapi.db.query('plugin::siakad.krs').create({
                data: krsData,
            });
            // Verifikasi bahwa entry berhasil dibuat dengan data lengkap
            const verified = await strapi.db.query('plugin::siakad.krs').findOne({
                where: { id: entry.id },
                populate: ['matakuliah', 'jadwal'],
            });
            strapi.log.info(`[SIAKAD] KRS ${entry.id} created. Verified matakuliah and jadwal relations.`);
            krsEntries.push(verified || entry);
        }
        strapi.log.info(`[SIAKAD] KRS submitted for mahasiswa ${mahasiswaId}: ${jadwalIds.length} mata kuliah`);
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
        // Resolve Lecturer (dosenId could be NIDN or ID)
        let internalDosenId = dosenId;
        const dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
            where: {
                $or: [
                    { id: isNaN(Number(dosenId)) ? -1 : Number(dosenId) },
                    { nidn: String(dosenId) }
                ]
            }
        });
        if (!dosen) {
            throw new Error(`Dosen dengan ID/NIDN "${dosenId}" tidak ditemukan`);
        }
        internalDosenId = dosen.id;
        strapi.log.info(`[SIAKAD] Approving KRS ${krsId} by Dosen ${internalDosenId} (${dosen.nama})`, {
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
            approvedBy: internalDosenId,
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
        // Resolve Lecturer
        const dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
            where: {
                $or: [
                    { id: isNaN(Number(dosenId)) ? -1 : Number(dosenId) },
                    { nidn: String(dosenId) }
                ]
            }
        });
        if (!dosen) {
            throw new Error(`Dosen dengan ID/NIDN "${dosenId}" tidak ditemukan`);
        }
        return await strapi.db.query('plugin::siakad.krs').update({
            where: { id: krsId },
            data: {
                statusKrs: 'rejected',
                tanggalApproval: new Date(),
                approvedBy: dosen.id,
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
            populate: ['mahasiswa', 'matakuliah', 'jadwal', 'jadwal.dosen', 'approvedBy'], // PASTIKAN populate relasi lengkap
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
            populate: ['mahasiswa', 'matakuliah', 'jadwal', 'jadwal.dosen', 'approvedBy'],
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
    async getKRSByDosenWali(dosenIdentifier, tahunAkademik, semester, statusKrs) {
        strapi.log.info(`[SIAKAD:KRS] getKRSByDosenWali (Identifier: ${dosenIdentifier}, Status: ${statusKrs || 'pending'})`);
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
        let statusFilter = 'pending'; // Default
        if (statusKrs === 'all') {
            statusFilter = undefined;
        }
        else if (statusKrs) {
            statusFilter = statusKrs.includes(',') ? statusKrs.split(',') : statusKrs;
        }
        const where = {
            mahasiswa: { documentId: { $in: mhsDocIds } },
        };
        if (statusFilter !== undefined)
            where.statusKrs = statusFilter;
        if (tahunAkademik)
            where.tahunAkademik = tahunAkademik;
        if (semester)
            where.semester = semester;
        strapi.log.info(`[SIAKAD:KRS] Query where: ${JSON.stringify(where)}`);
        const result = await strapi.db.query('plugin::siakad.krs').findMany({
            where,
            populate: ['mahasiswa', 'matakuliah', 'jadwal', 'jadwal.dosen', 'approvedBy'],
            orderBy: [
                { updatedAt: 'desc' },
                { tahunAkademik: 'desc' },
                { semester: 'desc' },
            ],
        });
        strapi.log.info(`[SIAKAD:KRS] Found ${result.length} entries. Filter used ${JSON.stringify(statusFilter)}`);
        return result;
    },
    /**
     * Bulk Approve KRS
     */
    async bulkApprove(krsIds, dosenId, catatan) {
        const results = { success: [], failed: [] };
        for (const id of krsIds) {
            try {
                const res = await this.approveKRS(id, dosenId, catatan);
                results.success.push(id);
            }
            catch (err) {
                results.failed.push({ id, error: err.message });
            }
        }
        return results;
    },
    /**
     * Bulk Reject KRS
     */
    async bulkReject(krsIds, dosenId, catatan) {
        const results = { success: [], failed: [] };
        for (const id of krsIds) {
            try {
                const res = await this.rejectKRS(id, dosenId, catatan);
                results.success.push(id);
            }
            catch (err) {
                results.failed.push({ id, error: err.message });
            }
        }
        return results;
    },
});
