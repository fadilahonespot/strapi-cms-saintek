/**
 * Controller Materi Ajar Comment
 * Komentar dan diskusi per materi ajar (mention + notifikasi balasan/mention)
 */

import type { Core } from '@strapi/strapi';

const COMMENT_UID = 'plugin::siakad.materi-ajar-comment';
const NOTIF_UID = 'plugin::siakad.siakad-notification';

function createNotifications(
  strapi: Core.Strapi,
  payload: {
    type: 'comment_reply' | 'comment_mention';
    materiAjarId: number;
    commentId: number;
    actorMahasiswaId?: number;
    actorDosenId?: number;
    recipientMahasiswaIds?: number[];
    recipientDosenIds?: number[];
  }
) {
  const {
    type,
    materiAjarId,
    commentId,
    actorMahasiswaId,
    actorDosenId,
    recipientMahasiswaIds = [],
    recipientDosenIds = [],
  } = payload;

  const promises: Promise<unknown>[] = [];
  for (const rid of recipientMahasiswaIds) {
    promises.push(
      strapi.db.query(NOTIF_UID).create({
        data: {
          type,
          materiAjar: materiAjarId,
          comment: commentId,
          recipientMahasiswa: rid,
          actorMahasiswa: actorMahasiswaId || undefined,
          actorDosen: actorDosenId || undefined,
        },
      })
    );
  }
  for (const rid of recipientDosenIds) {
    promises.push(
      strapi.db.query(NOTIF_UID).create({
        data: {
          type,
          materiAjar: materiAjarId,
          comment: commentId,
          recipientDosen: rid,
          actorMahasiswa: actorMahasiswaId || undefined,
          actorDosen: actorDosenId || undefined,
        },
      })
    );
  }
  return Promise.all(promises).catch((err) => strapi.log.warn('[siakad:comment] createNotifications:', err));
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * GET /siakad/materi-ajar/:materiAjarId/comments
   * List komentar untuk satu materi ajar (flat dengan parentComment + mentionedMahasiswa/Dosen)
   */
  async list(ctx: any) {
    const { materiAjarId } = ctx.params;

    try {
      const materiAjar = await strapi.db.query('plugin::siakad.materi-ajar').findOne({
        where: { id: materiAjarId },
      });
      if (!materiAjar) {
        return ctx.notFound('Materi ajar tidak ditemukan');
      }

      const comments = await strapi.db.query(COMMENT_UID).findMany({
        where: { materiAjar: materiAjarId },
        populate: [
          'mahasiswa',
          'mahasiswa.foto',
          'dosen',
          'dosen.foto',
          'parentComment',
          'parentComment.mahasiswa',
          'parentComment.mahasiswa.foto',
          'parentComment.dosen',
          'parentComment.dosen.foto',
          'mentionedMahasiswa',
          'mentionedDosen',
        ],
        orderBy: [{ createdAt: 'asc' }],
      });

      ctx.body = { data: comments };
    } catch (error: any) {
      strapi.log.error('[siakad:materi-ajar-comment] Error list:', error);
      ctx.throw(500, error.message || 'Gagal mengambil komentar');
    }
  },

  /**
   * POST /siakad/mahasiswa/:mahasiswaId/materi-ajar/:materiAjarId/comments
   * Body: content, parentCommentId?, mentionedMahasiswaIds?, mentionedDosenIds?
   */
  async createByMahasiswa(ctx: any) {
    const { mahasiswaId, materiAjarId } = ctx.params;
    const { content, parentCommentId, mentionedMahasiswaIds, mentionedDosenIds } = ctx.request.body || {};

    if (!content || !String(content).trim()) {
      return ctx.badRequest('Konten komentar wajib diisi');
    }

    try {
      const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
        where: { id: mahasiswaId },
      });
      if (!mahasiswa) return ctx.notFound('Mahasiswa tidak ditemukan');

      const materiAjar = await strapi.db.query('plugin::siakad.materi-ajar').findOne({
        where: { id: materiAjarId },
      });
      if (!materiAjar) return ctx.notFound('Materi ajar tidak ditemukan');

      const data: any = {
        materiAjar: materiAjarId,
        mahasiswa: mahasiswaId,
        content: String(content).trim(),
      };
      let parent: any = null;
      if (parentCommentId) {
        parent = await strapi.db.query(COMMENT_UID).findOne({
          where: { id: parentCommentId, materiAjar: materiAjarId },
          populate: ['mahasiswa', 'dosen'],
        });
        if (parent) data.parentComment = parentCommentId;
      }

      const mhsIds = Array.isArray(mentionedMahasiswaIds) ? mentionedMahasiswaIds.filter((id: any) => Number(id) > 0) : [];
      const dosenIds = Array.isArray(mentionedDosenIds) ? mentionedDosenIds.filter((id: any) => Number(id) > 0) : [];
      if (mhsIds.length) data.mentionedMahasiswa = mhsIds;
      if (dosenIds.length) data.mentionedDosen = dosenIds;

      const created = await strapi.db.query(COMMENT_UID).create({
        data,
      });

      // Notifikasi: balasan → author parent
      if (parent && (parent.mahasiswa || parent.dosen)) {
        const replyRecipientMhs = parent.mahasiswa?.id ?? parent.mahasiswa;
        const replyRecipientDosen = parent.dosen?.id ?? parent.dosen;
        const skipSelfMhs = replyRecipientMhs && Number(replyRecipientMhs) === Number(mahasiswaId);
        const skipSelfDosen = false;
        createNotifications(strapi, {
          type: 'comment_reply',
          materiAjarId: Number(materiAjarId),
          commentId: created.id,
          actorMahasiswaId: Number(mahasiswaId),
          recipientMahasiswaIds: replyRecipientMhs && !skipSelfMhs ? [Number(replyRecipientMhs)] : [],
          recipientDosenIds: replyRecipientDosen && !skipSelfDosen ? [Number(replyRecipientDosen)] : [],
        });
      }

      // Notifikasi: mention
      const mentionMhs = mhsIds.map(Number).filter((id) => id !== Number(mahasiswaId));
      const mentionDosen = dosenIds.map(Number);
      if (mentionMhs.length || mentionDosen.length) {
        createNotifications(strapi, {
          type: 'comment_mention',
          materiAjarId: Number(materiAjarId),
          commentId: created.id,
          actorMahasiswaId: Number(mahasiswaId),
          recipientMahasiswaIds: mentionMhs,
          recipientDosenIds: mentionDosen,
        });
      }

      const populated = await strapi.db.query(COMMENT_UID).findOne({
        where: { id: created.id },
        populate: ['mahasiswa', 'dosen', 'parentComment', 'mentionedMahasiswa', 'mentionedDosen'],
      });

      ctx.body = { data: populated, message: 'Komentar berhasil ditambahkan' };
    } catch (error: any) {
      strapi.log.error('[siakad:materi-ajar-comment] Error createByMahasiswa:', error);
      ctx.throw(500, error.message || 'Gagal menambah komentar');
    }
  },

  /**
   * POST /siakad/dosen/:dosenId/materi-ajar/:materiAjarId/comments
   * Body: content, parentCommentId?, mentionedMahasiswaIds?, mentionedDosenIds?
   */
  async createByDosen(ctx: any) {
    const { dosenId, materiAjarId } = ctx.params;
    const { content, parentCommentId, mentionedMahasiswaIds, mentionedDosenIds } = ctx.request.body || {};

    if (!content || !String(content).trim()) {
      return ctx.badRequest('Konten komentar wajib diisi');
    }

    try {
      const dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
        where: { id: dosenId },
      });
      if (!dosen) return ctx.notFound('Dosen tidak ditemukan');

      const materiAjar = await strapi.db.query('plugin::siakad.materi-ajar').findOne({
        where: { id: materiAjarId },
      });
      if (!materiAjar) return ctx.notFound('Materi ajar tidak ditemukan');

      const data: any = {
        materiAjar: materiAjarId,
        dosen: dosenId,
        content: String(content).trim(),
      };
      let parent: any = null;
      if (parentCommentId) {
        parent = await strapi.db.query(COMMENT_UID).findOne({
          where: { id: parentCommentId, materiAjar: materiAjarId },
          populate: ['mahasiswa', 'dosen'],
        });
        if (parent) data.parentComment = parentCommentId;
      }

      const mhsIds = Array.isArray(mentionedMahasiswaIds) ? mentionedMahasiswaIds.filter((id: any) => Number(id) > 0) : [];
      const dosenIds = Array.isArray(mentionedDosenIds) ? mentionedDosenIds.filter((id: any) => Number(id) > 0) : [];
      if (mhsIds.length) data.mentionedMahasiswa = mhsIds;
      if (dosenIds.length) data.mentionedDosen = dosenIds;

      const created = await strapi.db.query(COMMENT_UID).create({
        data,
      });

      if (parent && (parent.mahasiswa || parent.dosen)) {
        const replyRecipientMhs = parent.mahasiswa?.id ?? parent.mahasiswa;
        const replyRecipientDosen = parent.dosen?.id ?? parent.dosen;
        const skipSelfDosen = replyRecipientDosen && Number(replyRecipientDosen) === Number(dosenId);
        createNotifications(strapi, {
          type: 'comment_reply',
          materiAjarId: Number(materiAjarId),
          commentId: created.id,
          actorDosenId: Number(dosenId),
          recipientMahasiswaIds: replyRecipientMhs ? [Number(replyRecipientMhs)] : [],
          recipientDosenIds: replyRecipientDosen && !skipSelfDosen ? [Number(replyRecipientDosen)] : [],
        });
      }

      const mentionMhs = mhsIds.map(Number);
      const mentionDosen = dosenIds.map(Number).filter((id) => id !== Number(dosenId));
      if (mentionMhs.length || mentionDosen.length) {
        createNotifications(strapi, {
          type: 'comment_mention',
          materiAjarId: Number(materiAjarId),
          commentId: created.id,
          actorDosenId: Number(dosenId),
          recipientMahasiswaIds: mentionMhs,
          recipientDosenIds: mentionDosen,
        });
      }

      const populated = await strapi.db.query(COMMENT_UID).findOne({
        where: { id: created.id },
        populate: ['mahasiswa', 'dosen', 'parentComment', 'mentionedMahasiswa', 'mentionedDosen'],
      });

      ctx.body = { data: populated, message: 'Komentar berhasil ditambahkan' };
    } catch (error: any) {
      strapi.log.error('[siakad:materi-ajar-comment] Error createByDosen:', error);
      ctx.throw(500, error.message || 'Gagal menambah komentar');
    }
  },
});
