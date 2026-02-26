"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    async find(ctx) {
        try {
            const data = await strapi
                .plugin('siakad')
                .service('siakad-krs-pengaturan')
                .getPengaturan();
            ctx.body = data;
        }
        catch (err) {
            strapi.log.error('[SIAKAD:KRS-PENGATURAN] Error Find Controller:', err);
            console.error('[KRS Pengaturan Error]', err);
            ctx.throw(500, err);
        }
    },
    async update(ctx) {
        try {
            const { body } = ctx.request;
            const data = await strapi
                .plugin('siakad')
                .service('siakad-krs-pengaturan')
                .updatePengaturan(body);
            ctx.body = data;
        }
        catch (err) {
            if (err.name === 'ValidationError') {
                ctx.throw(400, err.message);
            }
            ctx.throw(500, err);
        }
    },
});
