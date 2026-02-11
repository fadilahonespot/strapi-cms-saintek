/**
 * Auth controller - ganti password untuk user yang login
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async changePassword(ctx: any) {
    const { currentPassword, password, passwordConfirmation } = ctx.request.body || {};

    if (!currentPassword || !password || !passwordConfirmation) {
      return ctx.badRequest('currentPassword, password, dan passwordConfirmation wajib diisi');
    }
    if (password !== passwordConfirmation) {
      return ctx.badRequest('Password baru dan konfirmasi tidak sama');
    }
    if (password.length < 6) {
      return ctx.badRequest('Password baru minimal 6 karakter');
    }

    let user = ctx.state.user;
    if (!user) {
      const authHeader = ctx.request.header?.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return ctx.unauthorized('Token tidak ditemukan');
      }
      const token = authHeader.replace('Bearer ', '');
      try {
        const jwtService = strapi.plugin('users-permissions').service('jwt') as { verify: (t: string) => Promise<{ id: number }> };
        const decoded = await jwtService.verify(token);
        user = await strapi.db.query('plugin::users-permissions.user').findOne({
          where: { id: decoded.id },
        });
        if (!user) return ctx.unauthorized('User tidak ditemukan');
      } catch (e: unknown) {
        return ctx.unauthorized('Token tidak valid');
      }
    }

    const userId = user.id;
    let passwordHash: string | null = null;
    try {
      const u = await strapi.db.query('plugin::users-permissions.user').findOne({
        where: { id: userId },
      });
      passwordHash = (u as any)?.password ?? null;
    } catch {
      // ignore
    }
    if (!passwordHash) {
      try {
        const conn = strapi.db.connection;
        const raw = await conn.raw('SELECT password FROM up_users WHERE id = ? LIMIT 1', [userId]);
        const row = raw?.[0]?.[0] ?? raw?.[0];
        passwordHash = row?.password ?? null;
      } catch {
        // ignore
      }
    }
    if (!passwordHash) {
      return ctx.badRequest('Tidak dapat memverifikasi password lama');
    }

    const userService = strapi.plugin('users-permissions').service('user') as {
      validatePassword: (password: string, hash: string) => Promise<boolean>;
      edit: (id: number, params: { password: string }) => Promise<unknown>;
    };
    const valid = await userService.validatePassword(currentPassword, passwordHash);
    if (!valid) {
      return ctx.badRequest('Password lama salah');
    }

    await userService.edit(userId, { password });
    ctx.body = { data: { message: 'Password berhasil diubah' } };
  },
});
