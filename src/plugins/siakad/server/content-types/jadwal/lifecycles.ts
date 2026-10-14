/**
 * Lifecycle Hooks untuk Jadwal
 * Otomatis mengisi displayName dengan format "[MK Nama] - [Kelas] | [Hari], [JamMulai]-[JamSelesai]"
 */

type JadwalEvent = {
    result?: any;
    params?: { data?: Record<string, unknown>; where?: Record<string, unknown> };
};

async function generateDisplayName(data: any, currentId?: number) {
    // Ambil data dari params atau dari database jika sedang update
    let mkId = data?.matakuliah;
    let kelas = data?.kelas;
    let hari = data?.hari;
    let jamMulai = data?.jamMulai;
    let jamSelesai = data?.jamSelesai;
    let sesi = data?.sesi;

    // Jika update dan beberapa field tidak ada, ambil dari database
    if (currentId && (mkId === undefined || kelas === undefined || hari === undefined || jamMulai === undefined || jamSelesai === undefined || sesi === undefined)) {
        const existing = await strapi.db.query('plugin::siakad.jadwal').findOne({
            where: { id: currentId },
            populate: ['matakuliah'],
        });

        if (existing) {
            mkId = mkId ?? existing.matakuliah;
            kelas = kelas ?? existing.kelas;
            hari = hari ?? existing.hari;
            jamMulai = jamMulai ?? existing.jamMulai;
            jamSelesai = jamSelesai ?? existing.jamSelesai;
            sesi = sesi ?? existing.sesi;
        }
    }

    if (!mkId || !hari || !jamMulai || !jamSelesai) return null;

    // Ambil data matakuliah untuk mendapatkan namanya
    let mkName = '';
    if (typeof mkId === 'object' && mkId?.nama) {
        mkName = mkId.nama;
    } else {
        // mkId bisa berupa id (number), connect object, atau documentId
        let targetId: any = mkId;
        if (typeof mkId === 'object' && mkId !== null) {
            if (mkId.id) targetId = mkId.id;
            else if (mkId.documentId) targetId = mkId.documentId;
            else if (mkId.connect && Array.isArray(mkId.connect) && mkId.connect.length > 0) {
                const connectObj = mkId.connect[0];
                targetId = typeof connectObj === 'object' ? (connectObj.documentId || connectObj.id) : connectObj;
            } else if (mkId.set && Array.isArray(mkId.set) && mkId.set.length > 0) {
                const setObj = mkId.set[0];
                targetId = typeof setObj === 'object' ? (setObj.documentId || setObj.id) : setObj;
            } else if (mkId.set && !Array.isArray(mkId.set)) {
                targetId = typeof mkId.set === 'object' ? (mkId.set.documentId || mkId.set.id) : mkId.set;
            }
        }

        if (targetId && typeof targetId !== 'object') {
            const where = typeof targetId === 'number' ? { id: targetId } : { documentId: targetId };
            const mk = await strapi.db.query('plugin::siakad.matakuliah').findOne({ where });
            if (mk) mkName = mk.nama;
        }
    }

    if (!mkName) return null;

    const hariLabel = String(hari).charAt(0).toUpperCase() + String(hari).slice(1);
    const kelasLabel = kelas || 'A';
    const sesiLabel = (sesi === 'sesi_2' || sesi === '2') ? ' [Sesi 2]' : sesi === 'penuh' ? ' [Penuh]' : ' [Sesi 1]';

    // Format: "Nama MK - Kelas [Sesi X] | Hari, JamMulai-JamSelesai"
    return `${mkName} - ${kelasLabel}${sesiLabel} | ${hariLabel}, ${jamMulai}-${jamSelesai}`;
}

export default {
    async beforeCreate(event: JadwalEvent) {
        const { params } = event;
        const data = params?.data ?? {};
        try {
            const displayName = await generateDisplayName(data);
            if (displayName) {
                (data as any).displayName = displayName;
            }
        } catch (err: any) {
            strapi.log.warn(`[siakad:jadwal] Error in beforeCreate displayName: ${err.message}`);
        }
    },

    async beforeUpdate(event: JadwalEvent) {
        const { params } = event;
        const data = params?.data ?? {};
        const where = params?.where as any;

        try {
            // Dapatkan ID yang sedang diupdate
            let currentId = where?.id;
            if (!currentId && where?.documentId) {
                const entity = await strapi.db.query('plugin::siakad.jadwal').findOne({ where: { documentId: where.documentId } });
                currentId = entity?.id;
            }

            const displayName = await generateDisplayName(data, currentId);
            if (displayName) {
                (data as any).displayName = displayName;
            }
        } catch (err: any) {
            strapi.log.warn(`[siakad:jadwal] Error in beforeUpdate displayName: ${err.message}`);
        }
    },
};
