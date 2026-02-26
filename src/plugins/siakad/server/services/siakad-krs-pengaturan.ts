import { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
    async getPengaturan() {
        return await strapi.db.query('plugin::siakad.siakad-krs-pengaturan').findOne({});
    },

    async updatePengaturan(data: any) {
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
