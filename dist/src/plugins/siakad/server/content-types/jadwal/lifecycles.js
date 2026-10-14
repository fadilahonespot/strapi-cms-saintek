"use strict";
/**
 * Lifecycle Hooks untuk Jadwal
 * Otomatis mengisi displayName dengan format "[MK Nama] - [Kelas] | [Hari], [JamMulai]-[JamSelesai]"
 */
Object.defineProperty(exports, "__esModule", { value: true });
async function generateDisplayName(data, currentId) {
    // Ambil data dari params atau dari database jika sedang update
    let mkId = data === null || data === void 0 ? void 0 : data.matakuliah;
    let kelas = data === null || data === void 0 ? void 0 : data.kelas;
    let hari = data === null || data === void 0 ? void 0 : data.hari;
    let jamMulai = data === null || data === void 0 ? void 0 : data.jamMulai;
    let jamSelesai = data === null || data === void 0 ? void 0 : data.jamSelesai;
    let sesi = data === null || data === void 0 ? void 0 : data.sesi;
    // Jika update dan beberapa field tidak ada, ambil dari database
    if (currentId && (mkId === undefined || kelas === undefined || hari === undefined || jamMulai === undefined || jamSelesai === undefined || sesi === undefined)) {
        const existing = await strapi.db.query('plugin::siakad.jadwal').findOne({
            where: { id: currentId },
            populate: ['matakuliah'],
        });
        if (existing) {
            mkId = mkId !== null && mkId !== void 0 ? mkId : existing.matakuliah;
            kelas = kelas !== null && kelas !== void 0 ? kelas : existing.kelas;
            hari = hari !== null && hari !== void 0 ? hari : existing.hari;
            jamMulai = jamMulai !== null && jamMulai !== void 0 ? jamMulai : existing.jamMulai;
            jamSelesai = jamSelesai !== null && jamSelesai !== void 0 ? jamSelesai : existing.jamSelesai;
            sesi = sesi !== null && sesi !== void 0 ? sesi : existing.sesi;
        }
    }
    if (!mkId || !hari || !jamMulai || !jamSelesai)
        return null;
    // Ambil data matakuliah untuk mendapatkan namanya
    let mkName = '';
    if (typeof mkId === 'object' && (mkId === null || mkId === void 0 ? void 0 : mkId.nama)) {
        mkName = mkId.nama;
    }
    else {
        // mkId bisa berupa id (number), connect object, atau documentId
        let targetId = mkId;
        if (typeof mkId === 'object' && mkId !== null) {
            if (mkId.id)
                targetId = mkId.id;
            else if (mkId.documentId)
                targetId = mkId.documentId;
            else if (mkId.connect && Array.isArray(mkId.connect) && mkId.connect.length > 0) {
                const connectObj = mkId.connect[0];
                targetId = typeof connectObj === 'object' ? (connectObj.documentId || connectObj.id) : connectObj;
            }
            else if (mkId.set && Array.isArray(mkId.set) && mkId.set.length > 0) {
                const setObj = mkId.set[0];
                targetId = typeof setObj === 'object' ? (setObj.documentId || setObj.id) : setObj;
            }
            else if (mkId.set && !Array.isArray(mkId.set)) {
                targetId = typeof mkId.set === 'object' ? (mkId.set.documentId || mkId.set.id) : mkId.set;
            }
        }
        if (targetId && typeof targetId !== 'object') {
            const where = typeof targetId === 'number' ? { id: targetId } : { documentId: targetId };
            const mk = await strapi.db.query('plugin::siakad.matakuliah').findOne({ where });
            if (mk)
                mkName = mk.nama;
        }
    }
    if (!mkName)
        return null;
    const hariLabel = String(hari).charAt(0).toUpperCase() + String(hari).slice(1);
    const kelasLabel = kelas || 'A';
    const sesiLabel = (sesi === 'sesi_2' || sesi === '2') ? ' [Sesi 2]' : sesi === 'penuh' ? ' [Penuh]' : ' [Sesi 1]';
    // Format: "Nama MK - Kelas [Sesi X] | Hari, JamMulai-JamSelesai"
    return `${mkName} - ${kelasLabel}${sesiLabel} | ${hariLabel}, ${jamMulai}-${jamSelesai}`;
}
exports.default = {
    async beforeCreate(event) {
        var _a;
        const { params } = event;
        const data = (_a = params === null || params === void 0 ? void 0 : params.data) !== null && _a !== void 0 ? _a : {};
        try {
            const displayName = await generateDisplayName(data);
            if (displayName) {
                data.displayName = displayName;
            }
        }
        catch (err) {
            strapi.log.warn(`[siakad:jadwal] Error in beforeCreate displayName: ${err.message}`);
        }
    },
    async beforeUpdate(event) {
        var _a;
        const { params } = event;
        const data = (_a = params === null || params === void 0 ? void 0 : params.data) !== null && _a !== void 0 ? _a : {};
        const where = params === null || params === void 0 ? void 0 : params.where;
        try {
            // Dapatkan ID yang sedang diupdate
            let currentId = where === null || where === void 0 ? void 0 : where.id;
            if (!currentId && (where === null || where === void 0 ? void 0 : where.documentId)) {
                const entity = await strapi.db.query('plugin::siakad.jadwal').findOne({ where: { documentId: where.documentId } });
                currentId = entity === null || entity === void 0 ? void 0 : entity.id;
            }
            const displayName = await generateDisplayName(data, currentId);
            if (displayName) {
                data.displayName = displayName;
            }
        }
        catch (err) {
            strapi.log.warn(`[siakad:jadwal] Error in beforeUpdate displayName: ${err.message}`);
        }
    },
};
