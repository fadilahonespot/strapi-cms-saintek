/**
 * comment controller
 * Override create: komentar dari tamu selalu dibuat sebagai DRAFT (belum publish).
 * Admin harus menyetujui (Publish) di Content Manager agar komentar tampil di frontend.
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::comment.comment', ({ strapi }) => ({
  async create(ctx) {
    const { data } = ctx.request.body as { data?: { article?: string; authorName?: string; authorEmail?: string; content?: string } };
    if (!data?.article || !data?.authorName || !data?.authorEmail || !data?.content) {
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
