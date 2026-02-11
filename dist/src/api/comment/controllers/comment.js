"use strict";
/**
 * comment controller
 * Override create: komentar dari tamu selalu dibuat sebagai DRAFT (belum publish).
 * Admin harus menyetujui (Publish) di Content Manager agar komentar tampil di frontend.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const strapi_1 = require("@strapi/strapi");
exports.default = strapi_1.factories.createCoreController('api::comment.comment', ({ strapi }) => ({
    async create(ctx) {
        const { data } = ctx.request.body;
        if (!(data === null || data === void 0 ? void 0 : data.article) || !(data === null || data === void 0 ? void 0 : data.authorName) || !(data === null || data === void 0 ? void 0 : data.authorEmail) || !(data === null || data === void 0 ? void 0 : data.content)) {
            return ctx.badRequest('Data tidak lengkap: article, authorName, authorEmail, content wajib.');
        }
        // Buat komentar sebagai DRAFT (tanpa status: 'published') agar hanya tampil setelah admin approve
        const doc = await strapi.documents('api::comment.comment').create({
            data: {
                article: data.article,
                authorName: data.authorName.trim().slice(0, 200),
                authorEmail: data.authorEmail.trim().slice(0, 254),
                content: data.content.trim().slice(0, 2000),
            },
            // Tidak pass status: 'published' → tetap draft sampai admin publish
        });
        ctx.body = { data: doc };
        ctx.status = 201;
    },
}));
