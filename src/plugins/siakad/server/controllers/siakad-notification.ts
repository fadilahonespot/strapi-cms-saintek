/**
 * Controller Siakad Notifikasi
 * Notifikasi balasan komentar & mention
 */

import type { Core } from '@strapi/strapi';

const UID = 'plugin::siakad.siakad-notification' as const;

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * GET /siakad/mahasiswa/:mahasiswaId/notifications
   * Query: limit (default 20), unreadOnly (default false)
   */
  async listForMahasiswa(ctx: any) {
    const { mahasiswaId } = ctx.params;
    const limit = Math.min(Number(ctx.query?.limit) || 20, 50);
    const unreadOnly = ctx.query?.unreadOnly === 'true' || ctx.query?.unreadOnly === true;

    try {
      const list = await strapi.db.query(UID).findMany({
        where: { recipientMahasiswa: mahasiswaId, ... (unreadOnly ? { read: false } : {}) },
        populate: ['materiAjar', 'materiAjar.jadwal', 'comment', 'comment.mahasiswa', 'comment.dosen', 'actorMahasiswa', 'actorDosen', 'bimbingan'],
        orderBy: [{ createdAt: 'desc' }],
        limit,
      });

      const countUnread = await strapi.db.query(UID).count({
        where: { recipientMahasiswa: mahasiswaId, read: false },
      });

      ctx.body = { data: list, unreadCount: countUnread };
    } catch (error: any) {
      strapi.log.error('[siakad:notification] Error listForMahasiswa:', error);
      ctx.throw(500, error.message || 'Gagal mengambil notifikasi');
    }
  },

  /**
   * GET /siakad/dosen/:dosenId/notifications
   */
  async listForDosen(ctx: any) {
    const { dosenId } = ctx.params;
    const limit = Math.min(Number(ctx.query?.limit) || 20, 50);
    const unreadOnly = ctx.query?.unreadOnly === 'true' || ctx.query?.unreadOnly === true;

    try {
      const where: any = { recipientDosen: dosenId };
      if (unreadOnly) where.read = false;

      const list = await strapi.db.query(UID).findMany({
        where,
        populate: ['materiAjar', 'materiAjar.jadwal', 'comment', 'comment.mahasiswa', 'comment.dosen', 'actorMahasiswa', 'actorDosen', 'bimbingan'],
        orderBy: [{ createdAt: 'desc' }],
        limit,
      });

      const countUnread = await strapi.db.query(UID).count({
        where: { recipientDosen: dosenId, read: false },
      });

      ctx.body = { data: list, unreadCount: countUnread };
    } catch (error: any) {
      strapi.log.error('[siakad:notification] Error listForDosen:', error);
      ctx.throw(500, error.message || 'Gagal mengambil notifikasi');
    }
  },

  /**
   * PATCH /siakad/mahasiswa/:mahasiswaId/notifications/:id/read
   */
  async markReadMahasiswa(ctx: any) {
    const { mahasiswaId, id } = ctx.params;
    try {
      const notif = await strapi.db.query(UID).findOne({
        where: { id, recipientMahasiswa: mahasiswaId },
      });
      if (!notif) return ctx.notFound('Notifikasi tidak ditemukan');

      await strapi.db.query(UID).update({
        where: { id },
        data: { read: true },
      });
      ctx.body = { data: { read: true }, message: 'Notifikasi ditandai dibaca' };
    } catch (error: any) {
      strapi.log.error('[siakad:notification] Error markReadMahasiswa:', error);
      ctx.throw(500, error.message || 'Gagal memperbarui notifikasi');
    }
  },

  /**
   * PATCH /siakad/dosen/:dosenId/notifications/:id/read
   */
  async markReadDosen(ctx: any) {
    const { dosenId, id } = ctx.params;
    try {
      const notif = await strapi.db.query(UID).findOne({
        where: { id, recipientDosen: dosenId },
      });
      if (!notif) return ctx.notFound('Notifikasi tidak ditemukan');

      await strapi.db.query(UID).update({
        where: { id },
        data: { read: true },
      });
      ctx.body = { data: { read: true }, message: 'Notifikasi ditandai dibaca' };
    } catch (error: any) {
      strapi.log.error('[siakad:notification] Error markReadDosen:', error);
      ctx.throw(500, error.message || 'Gagal memperbarui notifikasi');
    }
  },

  /**
   * PATCH /siakad/mahasiswa/:mahasiswaId/notifications/read-all
   */
  async markAllReadMahasiswa(ctx: any) {
    const { mahasiswaId } = ctx.params;
    try {
      const list = await strapi.db.query(UID).findMany({
        where: { recipientMahasiswa: mahasiswaId, read: false },
      });
      for (const n of list as any[]) {
        await strapi.db.query(UID).update({
          where: { id: n.id },
          data: { read: true },
        });
      }
      ctx.body = { data: { read: true }, message: 'Semua notifikasi ditandai dibaca' };
    } catch (error: any) {
      strapi.log.error('[siakad:notification] Error markAllReadMahasiswa:', error);
      ctx.throw(500, error.message || 'Gagal memperbarui notifikasi');
    }
  },

  /**
   * PATCH /siakad/dosen/:dosenId/notifications/read-all
   */
  async markAllReadDosen(ctx: any) {
    const { dosenId } = ctx.params;
    try {
      const list = await strapi.db.query(UID).findMany({
        where: { recipientDosen: dosenId, read: false },
      });
      for (const n of list as any[]) {
        await strapi.db.query(UID).update({
          where: { id: n.id },
          data: { read: true },
        });
      }
      ctx.body = { data: { read: true }, message: 'Semua notifikasi ditandai dibaca' };
    } catch (error: any) {
      strapi.log.error('[siakad:notification] Error markAllReadDosen:', error);
      ctx.throw(500, error.message || 'Gagal memperbarui notifikasi');
    }
  },
});
