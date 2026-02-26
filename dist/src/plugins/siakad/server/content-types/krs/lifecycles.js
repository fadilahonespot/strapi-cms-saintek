"use strict";
/**
 * Lifecycle hooks untuk KRS
 * Memastikan matakuliah dan jadwal selalu terisi
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    /**
     * Before create - Pastikan matakuliah terisi dan cari jadwal jika belum ada
     */
    async beforeCreate(event) {
        const { data } = event.params;
        if (!data)
            return;
        strapi.log.info('[KRS Lifecycle] beforeCreate', {
            hasMatakuliah: !!data.matakuliah,
            hasJadwal: !!data.jadwal,
            tahunAkademik: data.tahunAkademik,
            semester: data.semester,
            matakuliahValue: data.matakuliah,
            jadwalValue: data.jadwal,
        });
        // PASTIKAN matakuliah selalu terisi - ini wajib!
        if (!data.matakuliah) {
            strapi.log.error('[KRS Lifecycle] ERROR: Matakuliah is missing in beforeCreate!');
            throw new Error('Mata kuliah wajib diisi saat pengajuan KRS');
        }
        // Normalize matakuliah ID
        let matakuliahId;
        if (typeof data.matakuliah === 'object' && data.matakuliah.id) {
            matakuliahId = Number(data.matakuliah.id);
            data.matakuliah = matakuliahId; // Pastikan menggunakan ID number
        }
        else {
            matakuliahId = Number(data.matakuliah);
            data.matakuliah = matakuliahId; // Pastikan format number
        }
        strapi.log.info(`[KRS Lifecycle] Normalized matakuliah ID: ${matakuliahId}`);
        // Jika jadwal belum terisi, cari jadwal yang sesuai
        if (!data.jadwal && data.tahunAkademik && data.semester) {
            try {
                const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
                    where: {
                        matakuliah: matakuliahId,
                        tahunAkademik: data.tahunAkademik,
                        semester: data.semester,
                        statusJadwal: 'aktif',
                        publishedAt: { $notNull: true },
                    },
                    orderBy: [{ createdAt: 'desc' }],
                });
                if (jadwal) {
                    const jadwalId = jadwal.id;
                    data.jadwal = jadwalId;
                    strapi.log.info(`[KRS Lifecycle] Found and set jadwal ${jadwalId} for matakuliah ${matakuliahId}`);
                }
                else {
                    strapi.log.warn(`[KRS Lifecycle] No active jadwal found for matakuliah ${matakuliahId}, tahun ${data.tahunAkademik}, semester ${data.semester}`);
                }
            }
            catch (error) {
                strapi.log.error('[KRS Lifecycle] Error finding jadwal in beforeCreate:', error.message);
            }
        }
        else if (data.jadwal) {
            // Normalize jadwal ID jika sudah ada
            if (typeof data.jadwal === 'object' && data.jadwal.id) {
                data.jadwal = Number(data.jadwal.id);
            }
            else {
                data.jadwal = Number(data.jadwal);
            }
        }
        strapi.log.info('[KRS Lifecycle] beforeCreate final data:', {
            matakuliah: data.matakuliah,
            jadwal: data.jadwal || 'null',
            tahunAkademik: data.tahunAkademik,
            semester: data.semester,
        });
    },
    /**
     * After create - Verifikasi dan perbaiki jika perlu
     */
    async afterCreate(event) {
        var _a, _b;
        const { result } = event;
        if (!(result === null || result === void 0 ? void 0 : result.id))
            return;
        // Query ulang dengan populate untuk mendapatkan relasi lengkap
        let krsData;
        try {
            krsData = await strapi.db.query('plugin::siakad.krs').findOne({
                where: { id: result.id },
                populate: ['matakuliah', 'jadwal'],
            });
        }
        catch (queryErr) {
            strapi.log.error('[KRS Lifecycle] Error querying KRS in afterCreate:', queryErr.message);
            return;
        }
        if (!krsData) {
            strapi.log.error(`[KRS Lifecycle] KRS ${result.id} not found after create`);
            return;
        }
        strapi.log.info('[KRS Lifecycle] afterCreate', {
            krsId: krsData.id,
            hasMatakuliah: !!krsData.matakuliah,
            hasJadwal: !!krsData.jadwal,
            matakuliahValue: krsData.matakuliah,
            jadwalValue: krsData.jadwal,
        });
        // Extract matakuliah ID - coba berbagai cara
        let matakuliahId = null;
        // Dari populated result
        if (krsData.matakuliah) {
            if (typeof krsData.matakuliah === 'number') {
                matakuliahId = krsData.matakuliah;
            }
            else if (typeof krsData.matakuliah === 'object' && krsData.matakuliah.id) {
                matakuliahId = Number(krsData.matakuliah.id);
            }
        }
        // Jika masih belum dapat, coba dari raw query
        if (!matakuliahId) {
            try {
                const rawKrs = await strapi.db.connection.raw(`SELECT matakuliah_id FROM siakad_krs WHERE id = ? LIMIT 1`, [krsData.id]);
                if (rawKrs && Array.isArray(rawKrs) && rawKrs[0] && rawKrs[0].length > 0) {
                    const fkValue = (_a = rawKrs[0][0]) === null || _a === void 0 ? void 0 : _a.matakuliah_id;
                    if (fkValue) {
                        matakuliahId = Number(fkValue);
                        strapi.log.info(`[KRS Lifecycle] Found matakuliah ID ${matakuliahId} from raw query`);
                    }
                }
            }
            catch (rawErr) {
                strapi.log.warn('[KRS Lifecycle] Raw query failed:', rawErr.message);
            }
        }
        // Jika matakuliah kosong, ini ERROR - harusnya tidak terjadi
        if (!matakuliahId) {
            strapi.log.error(`[KRS Lifecycle] ERROR: KRS ${krsData.id} created without matakuliah!`);
            return;
        }
        // Extract jadwal ID - coba berbagai cara
        let jadwalId = null;
        // Dari populated result
        if (krsData.jadwal) {
            if (typeof krsData.jadwal === 'number') {
                jadwalId = krsData.jadwal;
            }
            else if (typeof krsData.jadwal === 'object' && krsData.jadwal.id) {
                jadwalId = Number(krsData.jadwal.id);
            }
        }
        // Jika masih belum dapat, coba dari raw query
        if (!jadwalId) {
            try {
                const rawKrs = await strapi.db.connection.raw(`SELECT jadwal_id FROM siakad_krs WHERE id = ? LIMIT 1`, [krsData.id]);
                if (rawKrs && Array.isArray(rawKrs) && rawKrs[0] && rawKrs[0].length > 0) {
                    const fkValue = (_b = rawKrs[0][0]) === null || _b === void 0 ? void 0 : _b.jadwal_id;
                    if (fkValue) {
                        jadwalId = Number(fkValue);
                        strapi.log.info(`[KRS Lifecycle] Found jadwal ID ${jadwalId} from raw query`);
                    }
                }
            }
            catch (rawErr) {
                strapi.log.warn('[KRS Lifecycle] Raw query for jadwal failed:', rawErr.message);
            }
        }
        if (!jadwalId && krsData.tahunAkademik && krsData.semester) {
            try {
                strapi.log.info(`[KRS Lifecycle] Searching for jadwal for KRS ${result.id}...`);
                const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
                    where: {
                        matakuliah: matakuliahId,
                        tahunAkademik: result.tahunAkademik,
                        semester: result.semester,
                        statusJadwal: 'aktif',
                        publishedAt: { $notNull: true },
                    },
                    orderBy: [{ createdAt: 'desc' }],
                });
                if (jadwal) {
                    jadwalId = jadwal.id;
                    // Disable lifecycle untuk menghindari infinite loop
                    strapi.db.lifecycles.disable();
                    await strapi.db.query('plugin::siakad.krs').update({
                        where: { id: krsData.id },
                        data: { jadwal: jadwalId },
                    });
                    strapi.db.lifecycles.enable();
                    strapi.log.info(`[KRS Lifecycle] Updated jadwal ${jadwalId} for KRS ${krsData.id} after create`);
                }
                else {
                    strapi.log.warn(`[KRS Lifecycle] No jadwal found for KRS ${krsData.id} after create`);
                }
            }
            catch (error) {
                strapi.db.lifecycles.enable();
                strapi.log.error('[KRS Lifecycle] Error updating jadwal in afterCreate:', error.message);
            }
        }
        // Final verification dengan populate
        const verified = await strapi.db.query('plugin::siakad.krs').findOne({
            where: { id: krsData.id },
            populate: ['matakuliah', 'jadwal'],
        });
        if (verified) {
            const verifiedMatakuliahId = verified.matakuliah
                ? (typeof verified.matakuliah === 'object' ? verified.matakuliah.id : verified.matakuliah)
                : null;
            const verifiedJadwalId = verified.jadwal
                ? (typeof verified.jadwal === 'object' ? verified.jadwal.id : verified.jadwal)
                : null;
            strapi.log.info(`[KRS Lifecycle] Final verification for KRS ${krsData.id}:`, {
                hasMatakuliah: !!verified.matakuliah,
                hasJadwal: !!verified.jadwal,
                matakuliahId: verifiedMatakuliahId,
                jadwalId: verifiedJadwalId,
            });
            // AUTO QUOTA SYSTEM: Jika jadwal sudah berhasil diassign, tambahkan angka terisi
            if (verifiedJadwalId) {
                try {
                    await strapi.db.connection.raw('UPDATE siakad_jadwals SET terisi = COALESCE(terisi, 0) + 1 WHERE id = ?', [verifiedJadwalId]);
                    strapi.log.info(`[KRS Lifecycle] Tambah kuota otomatis (terisi +1) pada Jadwal ID ${verifiedJadwalId} untuk KRS ${krsData.id}`);
                }
                catch (err) {
                    strapi.log.error(`[KRS Lifecycle] Gagal menambah kuota secara otomatis:`, err.message);
                }
            }
        }
        else {
            strapi.log.warn(`[KRS Lifecycle] Could not verify KRS ${krsData.id} after create`);
        }
    },
    /**
     * Before update - Pastikan matakuliah dan jadwal terisi saat approval
     */
    async beforeUpdate(event) {
        const { data, where } = event.params;
        // Ambil KRS yang akan di-update untuk mendapatkan data lengkap dan simpan di state
        let existingKRS = null;
        try {
            existingKRS = await strapi.db.query('plugin::siakad.krs').findOne({
                where: { id: where.id },
                populate: ['matakuliah', 'jadwal'],
            });
            if (existingKRS) {
                event.state.set('previousKrs', existingKRS);
            }
        }
        catch (e) { }
        // Jika statusKrs berubah menjadi approved, pastikan matakuliah dan jadwal terisi
        if (data.statusKrs === 'approved') {
            strapi.log.info('[KRS Lifecycle] beforeUpdate - Approving KRS', {
                krsId: where.id,
                hasMatakuliah: !!data.matakuliah,
                hasJadwal: !!data.jadwal,
            });
            if (!existingKRS) {
                return;
            }
            const krsData = existingKRS;
            // Extract matakuliah ID
            let matakuliahId = null;
            if (krsData.matakuliah) {
                if (typeof krsData.matakuliah === 'number') {
                    matakuliahId = krsData.matakuliah;
                }
                else if (krsData.matakuliah.id) {
                    matakuliahId = krsData.matakuliah.id;
                }
            }
            // Jika matakuliah belum terisi di data update, gunakan dari existing
            if (!data.matakuliah && matakuliahId) {
                data.matakuliah = matakuliahId;
                strapi.log.info(`[KRS Lifecycle] Set matakuliah ${matakuliahId} from existing KRS`);
            }
            // Jika jadwal belum terisi, cari yang sesuai
            if (!data.jadwal && matakuliahId && krsData.tahunAkademik && krsData.semester) {
                try {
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
                        data.jadwal = jadwal.id;
                        strapi.log.info(`[KRS Lifecycle] Found and set jadwal ${jadwal.id} for KRS ${where.id}`);
                    }
                    else {
                        strapi.log.warn(`[KRS Lifecycle] No active jadwal found for matakuliah ${matakuliahId}`);
                    }
                }
                catch (error) {
                    strapi.log.error('[KRS Lifecycle] Error finding jadwal in beforeUpdate:', error.message);
                }
            }
        }
        // Jika matakuliah di-update tapi jadwal belum, cari jadwal yang sesuai
        if (data.matakuliah && !data.jadwal && data.tahunAkademik && data.semester) {
            try {
                const matakuliahId = typeof data.matakuliah === 'object' ? data.matakuliah.id : data.matakuliah;
                const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
                    where: {
                        matakuliah: matakuliahId,
                        tahunAkademik: data.tahunAkademik,
                        semester: data.semester,
                        statusJadwal: 'aktif',
                        publishedAt: { $notNull: true },
                    },
                    orderBy: [{ createdAt: 'desc' }],
                });
                if (jadwal) {
                    data.jadwal = jadwal.id;
                    strapi.log.info(`[KRS Lifecycle] Found jadwal ${jadwal.id} for updated matakuliah ${matakuliahId}`);
                }
            }
            catch (error) {
                strapi.log.error('[KRS Lifecycle] Error finding jadwal for updated matakuliah:', error.message);
            }
        }
    },
    /**
     * After update - Verifikasi dan perbaiki jika perlu
     */
    async afterUpdate(event) {
        const { result } = event;
        strapi.log.info('[KRS Lifecycle] afterUpdate', {
            krsId: result.id,
            statusKrs: result.statusKrs,
            hasMatakuliah: !!result.matakuliah,
            hasJadwal: !!result.jadwal,
        });
        // Jika setelah update masih belum ada jadwal dan status approved, coba cari lagi
        if (result.statusKrs === 'approved' && result.matakuliah && !result.jadwal && result.tahunAkademik && result.semester) {
            try {
                const matakuliahId = typeof result.matakuliah === 'object' ? result.matakuliah.id : result.matakuliah;
                const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
                    where: {
                        matakuliah: matakuliahId,
                        tahunAkademik: result.tahunAkademik,
                        semester: result.semester,
                        statusJadwal: 'aktif',
                        publishedAt: { $notNull: true },
                    },
                    orderBy: [{ createdAt: 'desc' }],
                });
                if (jadwal) {
                    await strapi.db.query('plugin::siakad.krs').update({
                        where: { id: result.id },
                        data: { jadwal: jadwal.id },
                    });
                    strapi.log.info(`[KRS Lifecycle] Updated jadwal ${jadwal.id} for KRS ${result.id} after update`);
                    // Reassign result.jadwal so the next quota block works properly
                    result.jadwal = jadwal.id;
                }
            }
            catch (error) {
                strapi.log.error('[KRS Lifecycle] Error updating jadwal in afterUpdate:', error.message);
            }
        }
        // AUTO QUOTA SYSTEM: Handle perubahan status (Reject -> kembalikan kuota)
        const previousKrs = event.state.get('previousKrs');
        if (previousKrs && result.statusKrs && result.statusKrs !== previousKrs.statusKrs) {
            const jadwalIdToUpdate = result.jadwal ? (typeof result.jadwal === 'object' ? result.jadwal.id : result.jadwal) :
                (previousKrs.jadwal ? (typeof previousKrs.jadwal === 'object' ? previousKrs.jadwal.id : previousKrs.jadwal) : null);
            if (jadwalIdToUpdate) {
                try {
                    const isPreviouslyActive = ['pending', 'approved'].includes(previousKrs.statusKrs);
                    const isNowInactive = ['rejected', 'dibatalkan'].includes(result.statusKrs);
                    if (isPreviouslyActive && isNowInactive) {
                        // KRS Ditolak / Dibatalkan: Kembalikan kuota kursi (terisi -1)
                        await strapi.db.connection.raw('UPDATE siakad_jadwals SET terisi = GREATEST(COALESCE(terisi, 1) - 1, 0) WHERE id = ?', [jadwalIdToUpdate]);
                        strapi.log.info(`[KRS Lifecycle] Kuota dikembalikan (terisi -1) untuk Jadwal ID ${jadwalIdToUpdate} karena KRS menjadi ${result.statusKrs}`);
                    }
                    else if (!isPreviouslyActive && !isNowInactive) {
                        // Bisa saja dari rejected kembali ke pending/approved
                        await strapi.db.connection.raw('UPDATE siakad_jadwals SET terisi = COALESCE(terisi, 0) + 1 WHERE id = ?', [jadwalIdToUpdate]);
                        strapi.log.info(`[KRS Lifecycle] Kuota ditambah kembali (terisi +1) untuk Jadwal ID ${jadwalIdToUpdate} karena KRS menjadi ${result.statusKrs}`);
                    }
                }
                catch (err) {
                    strapi.log.error(`[KRS Lifecycle] Gagal menyesuaikan kuota saat perubahan status KRS:`, err.message);
                }
            }
        }
    },
    /**
     * Before Delete - Ambil data KRS beserta jadwal sebelum terhapus untuk mengembalikan kuota
     */
    async beforeDelete(event) {
        const { where } = event.params;
        try {
            const existingKrs = await strapi.db.query('plugin::siakad.krs').findOne({
                where: { id: where.id },
                populate: ['jadwal']
            });
            if (existingKrs) {
                event.state.set('krsToDelete', existingKrs);
            }
        }
        catch (e) { }
    },
    /**
     * After Delete - Kembalikan kuota karena KRS telah di-cancel/delete
     */
    async afterDelete(event) {
        const krsToDelete = event.state.get('krsToDelete');
        if (krsToDelete && krsToDelete.jadwal) {
            // Jika statusnya pending/approved, berarti kuota sempat diambil
            if (['pending', 'approved'].includes(krsToDelete.statusKrs)) {
                const jadwalIdToUpdate = typeof krsToDelete.jadwal === 'object' ? krsToDelete.jadwal.id : krsToDelete.jadwal;
                try {
                    await strapi.db.connection.raw('UPDATE siakad_jadwals SET terisi = GREATEST(COALESCE(terisi, 1) - 1, 0) WHERE id = ?', [jadwalIdToUpdate]);
                    strapi.log.info(`[KRS Lifecycle] Kuota dikembalikan otomatis (terisi -1) untuk Jadwal ID ${jadwalIdToUpdate} karena entri KRS telah di-delete`);
                }
                catch (err) {
                    strapi.log.error(`[KRS Lifecycle] Gagal mengembalikan kuota setelah KRS di-delete:`, err.message);
                }
            }
        }
    },
};
