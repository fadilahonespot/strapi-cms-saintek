"use strict";
/**
 * Lifecycle Hooks untuk Mahasiswa
 * Otomatis membuat User (login) saat Mahasiswa dibuat/dipublish, dan mengaitkannya.
 * Otomatis menghapus User saat Mahasiswa dihapus.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const MAHASISWA_ROLE_NAMES = ['Mahasiswa', 'mahasiswa'];
const DEFAULT_PASSWORD_MIN_LENGTH = 6;
// Flag untuk mencegah infinite loop saat update internal
const updatingUser = new Set();
function getMahasiswaData(event) {
    var _a, _b, _c, _d;
    const { result, params } = event;
    if (!(result === null || result === void 0 ? void 0 : result.id))
        return null;
    const data = (_a = params === null || params === void 0 ? void 0 : params.data) !== null && _a !== void 0 ? _a : result;
    const nim = ((_b = data === null || data === void 0 ? void 0 : data.nim) !== null && _b !== void 0 ? _b : result === null || result === void 0 ? void 0 : result.nim);
    const email = ((_c = data === null || data === void 0 ? void 0 : data.email) !== null && _c !== void 0 ? _c : result === null || result === void 0 ? void 0 : result.email);
    const nama = ((_d = data === null || data === void 0 ? void 0 : data.nama) !== null && _d !== void 0 ? _d : result === null || result === void 0 ? void 0 : result.nama);
    return { id: result.id, documentId: result.documentId, nim, email, nama, user: result === null || result === void 0 ? void 0 : result.user };
}
/**
 * Update displayName untuk Mahasiswa dengan format "NIM - Nama"
 */
async function updateDisplayName(mahasiswaId, nim, nama, skipLifecycle = false) {
    if (updatingUser.has(mahasiswaId)) {
        return; // Skip jika sedang update user
    }
    try {
        // Ambil data lengkap jika nim/nama tidak diberikan
        let mahasiswaNim = nim;
        let mahasiswaNama = nama;
        if (!mahasiswaNim || !mahasiswaNama) {
            const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
                where: { id: mahasiswaId },
            });
            if (mahasiswa) {
                mahasiswaNim = mahasiswaNim || mahasiswa.nim;
                mahasiswaNama = mahasiswaNama || mahasiswa.nama;
            }
        }
        if (mahasiswaNim && mahasiswaNama) {
            const displayName = `${mahasiswaNim} - ${mahasiswaNama}`;
            if (skipLifecycle) {
                strapi.db.lifecycles.disable();
            }
            try {
                await strapi.db.query('plugin::siakad.mahasiswa').update({
                    where: { id: mahasiswaId },
                    data: { displayName },
                });
            }
            finally {
                if (skipLifecycle) {
                    strapi.db.lifecycles.enable();
                }
            }
        }
    }
    catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        strapi.log.warn(`[siakad:mahasiswa] Error saat update displayName: ${errorMsg}`);
    }
}
async function ensureUserForMahasiswa(mahasiswaId, data, skipLifecycle = false) {
    // Wrap seluruh fungsi dengan try-catch untuk memastikan tidak ada error yang throw
    try {
        const { nim, email, nama } = data;
        if (!email || !nim) {
            strapi.log.warn('[siakad:mahasiswa] ensureUserForMahasiswa: email atau nim kosong.');
            return;
        }
        // Cegah infinite loop
        if (updatingUser.has(mahasiswaId)) {
            strapi.log.warn(`[siakad:mahasiswa] Update untuk mahasiswa ${mahasiswaId} sedang diproses, skip.`);
            return;
        }
        updatingUser.add(mahasiswaId);
        try {
            let roles;
            try {
                roles = await strapi.db.query('plugin::users-permissions.role').findMany({
                    where: { name: { $in: MAHASISWA_ROLE_NAMES } },
                });
            }
            catch (roleErr) {
                const roleErrorMsg = roleErr instanceof Error ? roleErr.message : String(roleErr);
                strapi.log.error(`[siakad:mahasiswa] Error saat query role: ${roleErrorMsg}`);
                return;
            }
            const role = roles[0];
            if (!role) {
                strapi.log.warn('[siakad:mahasiswa] Role "Mahasiswa" tidak ditemukan. Buat role di Settings → Users & Permissions → Roles.');
                return;
            }
            let existing;
            try {
                existing = await strapi.db.query('plugin::users-permissions.user').findOne({
                    where: { $or: [{ email }, { username: String(nim) }] },
                });
            }
            catch (findErr) {
                const findErrorMsg = findErr instanceof Error ? findErr.message : String(findErr);
                strapi.log.error(`[siakad:mahasiswa] Error saat cari existing user: ${findErrorMsg}`);
                return;
            }
            if (existing) {
                // Disable lifecycle sementara untuk mencegah loop
                if (skipLifecycle) {
                    strapi.db.lifecycles.disable();
                }
                try {
                    await strapi.db.query('plugin::siakad.mahasiswa').update({
                        where: { id: mahasiswaId },
                        data: { user: existing.id },
                    });
                    strapi.log.info(`[siakad:mahasiswa] Mahasiswa ${nim} di-link ke user yang sudah ada (${existing.id}).`);
                }
                catch (updateErr) {
                    const updateErrorMsg = updateErr instanceof Error ? updateErr.message : String(updateErr);
                    strapi.log.error(`[siakad:mahasiswa] Error saat link mahasiswa ke existing user: ${updateErrorMsg}`);
                    // Jangan throw - biarkan proses tetap berjalan
                }
                finally {
                    if (skipLifecycle) {
                        strapi.db.lifecycles.enable();
                    }
                }
                return;
            }
            let userService;
            try {
                userService = strapi.plugin('users-permissions').service('user');
            }
            catch (serviceErr) {
                const serviceErrorMsg = serviceErr instanceof Error ? serviceErr.message : String(serviceErr);
                strapi.log.error(`[siakad:mahasiswa] Error saat get user service: ${serviceErrorMsg}`);
                return;
            }
            const rawPassword = String(nim).length >= DEFAULT_PASSWORD_MIN_LENGTH
                ? String(nim)
                : String(nim).padEnd(DEFAULT_PASSWORD_MIN_LENGTH, '0');
            const userData = {
                username: String(nim),
                email,
                password: rawPassword,
                provider: 'local',
                role: role.id,
                confirmed: true,
                blocked: false,
            };
            let newUser;
            try {
                newUser = await userService.add(userData);
            }
            catch (err) {
                const errorMsg = err instanceof Error ? err.message : String(err);
                const errorStack = err instanceof Error ? err.stack : undefined;
                strapi.log.error(`[siakad:mahasiswa] Error saat membuat user: ${errorMsg}`);
                if (errorStack) {
                    strapi.log.debug(`[siakad:mahasiswa] Stack trace: ${errorStack}`);
                }
                // Log error tapi jangan throw - biarkan publish tetap berhasil
                strapi.log.error(`[siakad:mahasiswa] Gagal membuat user, tetapi publish tetap dilanjutkan. Error: ${errorMsg}`);
                return;
            }
            if (!(newUser === null || newUser === void 0 ? void 0 : newUser.id)) {
                strapi.log.error('[siakad:mahasiswa] Gagal membuat user (newUser tidak memiliki id).');
                return;
            }
            // Pastikan password ter-hash dengan benar dengan edit() lagi
            // Ini penting karena userService.add() mungkin tidak hash password dengan benar di lifecycle
            try {
                await userService.edit(newUser.id, { password: rawPassword });
                strapi.log.info(`[siakad:mahasiswa] Password di-verifikasi/di-set ulang untuk user ${newUser.id} (memastikan hash benar)`);
            }
            catch (pwdErr) {
                const pwdErrorMsg = pwdErr instanceof Error ? pwdErr.message : String(pwdErr);
                strapi.log.warn(`[siakad:mahasiswa] Warning: Error saat verifikasi password: ${pwdErrorMsg}`);
                // Jangan return - user sudah dibuat
            }
            // Disable lifecycle sementara untuk mencegah loop
            if (skipLifecycle) {
                strapi.db.lifecycles.disable();
            }
            try {
                await strapi.db.query('plugin::siakad.mahasiswa').update({
                    where: { id: mahasiswaId },
                    data: { user: newUser.id },
                });
            }
            catch (updateErr) {
                const updateErrorMsg = updateErr instanceof Error ? updateErr.message : String(updateErr);
                strapi.log.error(`[siakad:mahasiswa] Error saat update mahasiswa dengan user: ${updateErrorMsg}`);
                // Jangan throw - biarkan proses tetap berjalan
            }
            finally {
                if (skipLifecycle) {
                    strapi.db.lifecycles.enable();
                }
            }
            strapi.log.info(`[siakad:mahasiswa] User otomatis dibuat untuk ${nama || nim} (${nim}). Login: username=${nim}, password=${rawPassword}`);
        }
        catch (innerErr) {
            // Catch semua error di dalam try block
            const innerErrorMsg = innerErr instanceof Error ? innerErr.message : String(innerErr);
            strapi.log.error(`[siakad:mahasiswa] Error di dalam ensureUserForMahasiswa: ${innerErrorMsg}`);
            // Jangan throw - biarkan publish tetap berhasil
        }
        finally {
            // Hapus flag setelah selesai
            updatingUser.delete(mahasiswaId);
        }
    }
    catch (outerErr) {
        // Catch semua error di level terluar
        const outerErrorMsg = outerErr instanceof Error ? outerErr.message : String(outerErr);
        strapi.log.error(`[siakad:mahasiswa] Error di level terluar ensureUserForMahasiswa: ${outerErrorMsg}`);
        // Pastikan flag dihapus meskipun ada error
        updatingUser.delete(mahasiswaId);
        // Jangan throw - biarkan publish tetap berhasil
    }
}
/**
 * Hapus user terkait ketika mahasiswa dihapus
 */
async function deleteUserForMahasiswa(mahasiswaId) {
    var _a;
    try {
        // Ambil data mahasiswa dengan relasi user sebelum dihapus
        const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
            where: { id: mahasiswaId },
            populate: ['user'],
        });
        if (!mahasiswa) {
            strapi.log.warn(`[siakad:mahasiswa] Mahasiswa dengan id ${mahasiswaId} tidak ditemukan.`);
            return;
        }
        // Jika mahasiswa punya user terkait, hapus user tersebut
        if ((_a = mahasiswa.user) === null || _a === void 0 ? void 0 : _a.id) {
            const userId = mahasiswa.user.id;
            try {
                await strapi.db.query('plugin::users-permissions.user').delete({
                    where: { id: userId },
                });
                strapi.log.info(`[siakad:mahasiswa] User dengan id ${userId} berhasil dihapus karena mahasiswa ${mahasiswaId} dihapus.`);
            }
            catch (deleteErr) {
                const deleteErrorMsg = deleteErr instanceof Error ? deleteErr.message : String(deleteErr);
                strapi.log.error(`[siakad:mahasiswa] Error saat hapus user ${userId}: ${deleteErrorMsg}`);
                // Jangan throw - biarkan proses delete mahasiswa tetap berjalan
            }
        }
        else {
            strapi.log.debug(`[siakad:mahasiswa] Mahasiswa ${mahasiswaId} tidak punya user terkait, skip hapus user.`);
        }
    }
    catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        strapi.log.error(`[siakad:mahasiswa] Error saat deleteUserForMahasiswa untuk mahasiswa ${mahasiswaId}: ${errorMsg}`);
        // Jangan throw - biarkan proses delete mahasiswa tetap berjalan
    }
}
exports.default = {
    async beforeCreate(event) {
        var _a;
        const { params } = event;
        const data = (_a = params === null || params === void 0 ? void 0 : params.data) !== null && _a !== void 0 ? _a : {};
        const nim = data === null || data === void 0 ? void 0 : data.nim;
        const nama = data === null || data === void 0 ? void 0 : data.nama;
        if (nim && nama) {
            data.displayName = `${nim} - ${nama}`;
        }
    },
    async beforeUpdate(event) {
        var _a, _b;
        const { params } = event;
        const data = (_a = params === null || params === void 0 ? void 0 : params.data) !== null && _a !== void 0 ? _a : {};
        const nim = data === null || data === void 0 ? void 0 : data.nim;
        const nama = data === null || data === void 0 ? void 0 : data.nama;
        // Jika nim atau nama diupdate, update juga displayName
        if (nim !== undefined || nama !== undefined) {
            let finalNim = nim;
            let finalNama = nama;
            // Di Strapi 5, result mungkin belum ada di beforeUpdate, ambil dari DB jika perlu
            if (finalNim === undefined || finalNama === undefined) {
                const id = (_b = params === null || params === void 0 ? void 0 : params.where) === null || _b === void 0 ? void 0 : _b.id;
                if (id) {
                    const current = await strapi.db.query('plugin::siakad.mahasiswa').findOne({ where: { id } });
                    if (finalNim === undefined)
                        finalNim = current === null || current === void 0 ? void 0 : current.nim;
                    if (finalNama === undefined)
                        finalNama = current === null || current === void 0 ? void 0 : current.nama;
                }
            }
            if (finalNim && finalNama) {
                data.displayName = `${finalNim} - ${finalNama}`;
            }
        }
    },
    async afterCreate(event) {
        var _a;
        const payload = getMahasiswaData(event);
        if (!payload || ((_a = payload.user) === null || _a === void 0 ? void 0 : _a.id))
            return;
        if (!payload.nim || !payload.email) {
            strapi.log.warn('[siakad:mahasiswa] afterCreate: email atau nim kosong, skip buat user.');
            return;
        }
        // Update displayName jika belum diisi
        if (payload.nim && payload.nama) {
            await updateDisplayName(payload.id, payload.nim, payload.nama, true);
        }
        try {
            await ensureUserForMahasiswa(payload.id, {
                nim: payload.nim,
                email: payload.email,
                nama: payload.nama,
            }, true); // Skip lifecycle untuk mencegah loop
        }
        catch (err) {
            strapi.log.error('[siakad:mahasiswa] Error saat buat user:', err instanceof Error ? err.message : err);
        }
    },
    async afterUpdate(event) {
        var _a;
        const { result, params } = event;
        if (!(result === null || result === void 0 ? void 0 : result.id))
            return;
        const data = (_a = params === null || params === void 0 ? void 0 : params.data) !== null && _a !== void 0 ? _a : {};
        strapi.log.info(`[siakad:mahasiswa] afterUpdate trigger for ID: ${result.id}. Params Data: ${JSON.stringify(data)}`);
        // Skip jika ini adalah update internal (hanya mengubah field user)
        if (updatingUser.has(result.id)) {
            strapi.log.debug(`[siakad:mahasiswa] Internal update detected for ${result.id}, skipping sync.`);
            return;
        }
        // Capture the NEWEST data, preferring params.data over result (which might be the old row state in some Strapi 5 flows)
        const nim = (data.nim !== undefined ? data.nim : result.nim);
        const nama = (data.nama !== undefined ? data.nama : result.nama);
        const email = (data.email !== undefined ? data.email : result.email);
        strapi.log.info(`[siakad:mahasiswa] sync data check - NIM: ${nim}, Nama: ${nama}, Email: ${email}`);
        // 1. Update displayName jika nim atau nama diupdate
        if (data.nim !== undefined || data.nama !== undefined) {
            if (nim && nama) {
                await updateDisplayName(result.id, nim, nama, true);
            }
        }
        // 2. Sinkronkan User
        // Jika update melibatkan field user (nim, email, nama), paksa sync ulang user terkait
        const isUpdatingUserFields = data.nim !== undefined || data.email !== undefined || data.nama !== undefined;
        if (isUpdatingUserFields && nim && email) {
            try {
                strapi.log.info(`[siakad:mahasiswa] Triggering ensureUserForMahasiswa for ${nim} with Name: ${nama}`);
                await ensureUserForMahasiswa(result.id, { nim, email, nama }, true);
            }
            catch (err) {
                strapi.log.error('[siakad:mahasiswa] afterUpdate error during user sync:', err instanceof Error ? err.message : err);
            }
        }
    },
    async beforeDelete(event) {
        const { params } = event;
        if (!(params === null || params === void 0 ? void 0 : params.where))
            return;
        try {
            // Ambil id mahasiswa yang akan dihapus
            const where = params.where;
            // Cek apakah single delete berdasarkan id
            if (where.id !== undefined) {
                if (typeof where.id === 'number') {
                    // Single delete
                    await deleteUserForMahasiswa(where.id);
                }
                else if (typeof where.id === 'object' && where.id !== null) {
                    // Bulk delete dengan $in
                    const idObj = where.id;
                    if ('$in' in idObj && Array.isArray(idObj.$in)) {
                        for (const mahasiswaId of idObj.$in) {
                            await deleteUserForMahasiswa(mahasiswaId);
                        }
                    }
                }
            }
            else {
                // Complex query atau kondisi lain - perlu ambil mahasiswa dulu
                const mahasiswas = await strapi.db.query('plugin::siakad.mahasiswa').findMany({
                    where: where,
                    populate: ['user'],
                });
                for (const mahasiswa of mahasiswas) {
                    if (mahasiswa.id) {
                        await deleteUserForMahasiswa(mahasiswa.id);
                    }
                }
            }
        }
        catch (err) {
            const errorMsg = err instanceof Error ? err.message : String(err);
            strapi.log.error(`[siakad:mahasiswa] beforeDelete: Error saat hapus user terkait: ${errorMsg}`);
            // Jangan throw - biarkan proses delete mahasiswa tetap berjalan
        }
    },
};
