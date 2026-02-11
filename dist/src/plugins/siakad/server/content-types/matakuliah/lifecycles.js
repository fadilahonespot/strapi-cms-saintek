"use strict";
/**
 * Lifecycle Hooks untuk Mata Kuliah
 * Otomatis mengisi displayName dengan format "kode - nama"
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    async beforeCreate(event) {
        var _a;
        const { params } = event;
        const data = (_a = params === null || params === void 0 ? void 0 : params.data) !== null && _a !== void 0 ? _a : {};
        const kode = data === null || data === void 0 ? void 0 : data.kode;
        const nama = data === null || data === void 0 ? void 0 : data.nama;
        if (kode && nama) {
            data.displayName = `${kode} - ${nama}`;
        }
    },
    async beforeUpdate(event) {
        var _a;
        const { params } = event;
        const data = (_a = params === null || params === void 0 ? void 0 : params.data) !== null && _a !== void 0 ? _a : {};
        const kode = data === null || data === void 0 ? void 0 : data.kode;
        const nama = data === null || data === void 0 ? void 0 : data.nama;
        // Jika kode atau nama diupdate, update juga displayName
        if (kode !== undefined || nama !== undefined) {
            const result = event.result;
            const finalKode = kode !== null && kode !== void 0 ? kode : result === null || result === void 0 ? void 0 : result.kode;
            const finalNama = nama !== null && nama !== void 0 ? nama : result === null || result === void 0 ? void 0 : result.nama;
            if (finalKode && finalNama) {
                data.displayName = `${finalKode} - ${finalNama}`;
            }
        }
    },
    async afterCreate(event) {
        var _a, _b, _c;
        const { result, params } = event;
        if (!(result === null || result === void 0 ? void 0 : result.id))
            return;
        const data = (_a = params === null || params === void 0 ? void 0 : params.data) !== null && _a !== void 0 ? _a : result;
        const kode = ((_b = data === null || data === void 0 ? void 0 : data.kode) !== null && _b !== void 0 ? _b : result === null || result === void 0 ? void 0 : result.kode);
        const nama = ((_c = data === null || data === void 0 ? void 0 : data.nama) !== null && _c !== void 0 ? _c : result === null || result === void 0 ? void 0 : result.nama);
        // Update displayName jika belum diisi
        if (kode && nama && !result.displayName) {
            try {
                strapi.db.lifecycles.disable();
                await strapi.db.query('plugin::siakad.matakuliah').update({
                    where: { id: result.id },
                    data: { displayName: `${kode} - ${nama}` },
                });
            }
            catch (err) {
                const errorMsg = err instanceof Error ? err.message : String(err);
                strapi.log.warn(`[siakad:matakuliah] Error saat update displayName: ${errorMsg}`);
            }
            finally {
                strapi.db.lifecycles.enable();
            }
        }
    },
    async afterUpdate(event) {
        var _a, _b, _c;
        const { result, params } = event;
        if (!(result === null || result === void 0 ? void 0 : result.id))
            return;
        const data = (_a = params === null || params === void 0 ? void 0 : params.data) !== null && _a !== void 0 ? _a : {};
        const kode = ((_b = data === null || data === void 0 ? void 0 : data.kode) !== null && _b !== void 0 ? _b : result === null || result === void 0 ? void 0 : result.kode);
        const nama = ((_c = data === null || data === void 0 ? void 0 : data.nama) !== null && _c !== void 0 ? _c : result === null || result === void 0 ? void 0 : result.nama);
        // Update displayName jika kode atau nama diupdate
        if ((kode !== undefined || nama !== undefined) && kode && nama) {
            try {
                strapi.db.lifecycles.disable();
                await strapi.db.query('plugin::siakad.matakuliah').update({
                    where: { id: result.id },
                    data: { displayName: `${kode} - ${nama}` },
                });
            }
            catch (err) {
                const errorMsg = err instanceof Error ? err.message : String(err);
                strapi.log.warn(`[siakad:matakuliah] Error saat update displayName: ${errorMsg}`);
            }
            finally {
                strapi.db.lifecycles.enable();
            }
        }
    },
};
