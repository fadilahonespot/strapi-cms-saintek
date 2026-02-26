"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    async getPengaturan() {
        return await strapi.db.query('plugin::siakad.siakad-krs-pengaturan').findOne({});
    },
    async updatePengaturan(data) {
        const existing = await this.getPengaturan();
        if (!existing) {
            return await strapi.db.query('plugin::siakad.siakad-krs-pengaturan').create({
                data,
            });
        }
        return await strapi.db.query('plugin::siakad.siakad-krs-pengaturan').update({
            where: { id: existing.id },
            data,
        });
    },
});
