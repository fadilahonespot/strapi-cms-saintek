"use strict";
/**
 * Auth controller - ganti password untuk user yang login
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    async changePassword(ctx) {
        var _a, _b, _c, _d, _e;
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
            const authHeader = (_a = ctx.request.header) === null || _a === void 0 ? void 0 : _a.authorization;
            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                return ctx.unauthorized('Token tidak ditemukan');
            }
            const token = authHeader.replace('Bearer ', '');
            try {
                const jwtService = strapi.plugin('users-permissions').service('jwt');
                const decoded = await jwtService.verify(token);
                user = await strapi.db.query('plugin::users-permissions.user').findOne({
                    where: { id: decoded.id },
                });
                if (!user)
                    return ctx.unauthorized('User tidak ditemukan');
            }
            catch (e) {
                return ctx.unauthorized('Token tidak valid');
            }
        }
        const userId = user.id;
        let passwordHash = null;
        try {
            const u = await strapi.db.query('plugin::users-permissions.user').findOne({
                where: { id: userId },
            });
            passwordHash = (_b = u === null || u === void 0 ? void 0 : u.password) !== null && _b !== void 0 ? _b : null;
        }
        catch {
            // ignore
        }
        if (!passwordHash) {
            try {
                const conn = strapi.db.connection;
                const raw = await conn.raw('SELECT password FROM up_users WHERE id = ? LIMIT 1', [userId]);
                const row = (_d = (_c = raw === null || raw === void 0 ? void 0 : raw[0]) === null || _c === void 0 ? void 0 : _c[0]) !== null && _d !== void 0 ? _d : raw === null || raw === void 0 ? void 0 : raw[0];
                passwordHash = (_e = row === null || row === void 0 ? void 0 : row.password) !== null && _e !== void 0 ? _e : null;
            }
            catch {
                // ignore
            }
        }
        if (!passwordHash) {
            return ctx.badRequest('Tidak dapat memverifikasi password lama');
        }
        const userService = strapi.plugin('users-permissions').service('user');
        const valid = await userService.validatePassword(currentPassword, passwordHash);
        if (!valid) {
            return ctx.badRequest('Password lama salah');
        }
        await userService.edit(userId, { password });
        ctx.body = { data: { message: 'Password berhasil diubah' } };
    },
});
