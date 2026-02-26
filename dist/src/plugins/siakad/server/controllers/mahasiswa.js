"use strict";
/**
 * Controller Mahasiswa
 * Handler untuk API endpoint mahasiswa
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * GET /siakad/mahasiswa/statistik
     * Dapatkan statistik mahasiswa
     */
    async statistik(ctx) {
        try {
            const stats = await strapi.plugin('siakad').service('mahasiswa').getStatistik();
            ctx.body = { data: stats };
        }
        catch (error) {
            ctx.throw(500, error.message);
        }
    },
    /**
     * GET /siakad/mahasiswa/by-nim/:nim
     * Cari mahasiswa berdasarkan NIM
     */
    async findByNim(ctx) {
        const { nim } = ctx.params;
        try {
            const mahasiswa = await strapi.plugin('siakad').service('mahasiswa').findByNim(nim);
            if (!mahasiswa) {
                return ctx.notFound('Mahasiswa tidak ditemukan');
            }
            ctx.body = { data: mahasiswa };
        }
        catch (error) {
            strapi.log.error(`[SIAKAD:mahasiswa] Error on findByNim (${nim}): ${error.message}`);
            ctx.throw(500, error.message);
        }
    },
    /**
     * GET /siakad/mahasiswa/by-program/:programId
     * Dapatkan mahasiswa per program studi
     */
    async byProgram(ctx) {
        const { programId } = ctx.params;
        const { status } = ctx.query;
        try {
            const mahasiswaList = await strapi.plugin('siakad').service('mahasiswa').getByProgram(programId, status || 'aktif');
            ctx.body = { data: mahasiswaList };
        }
        catch (error) {
            ctx.throw(500, error.message);
        }
    },
    /**
     * POST /siakad/mahasiswa/:id/naik-semester
     * Naikkan semester mahasiswa
     */
    async naikSemester(ctx) {
        const { id } = ctx.params;
        try {
            const result = await strapi.plugin('siakad').service('mahasiswa').naikSemester(id);
            ctx.body = { data: result, message: 'Semester berhasil dinaikkan' };
        }
        catch (error) {
            ctx.throw(400, error.message);
        }
    },
    /**
     * POST /siakad/mahasiswa/generate-nim
     * Generate NIM baru
     */
    async generateNim(ctx) {
        const { programId, tahunMasuk } = ctx.request.body;
        if (!programId || !tahunMasuk) {
            return ctx.badRequest('programId dan tahunMasuk wajib diisi');
        }
        try {
            const nim = await strapi.plugin('siakad').service('mahasiswa').generateNim(programId, tahunMasuk);
            ctx.body = { data: { nim } };
        }
        catch (error) {
            ctx.throw(400, error.message);
        }
    },
    /**
     * GET /siakad/mahasiswa/me
     * Dapatkan data mahasiswa dari user yang sedang login
     */
    async getMe(ctx) {
        try {
            strapi.log.info('[siakad:mahasiswa] getMe called');
            let user = ctx.state.user;
            // Jika ctx.state.user tidak ada, coba decode JWT dari header
            if (!user) {
                const authHeader = ctx.request.header.authorization;
                strapi.log.info('[siakad:mahasiswa] No ctx.state.user, checking header:', { hasAuthHeader: !!authHeader });
                if (!authHeader || !authHeader.startsWith('Bearer ')) {
                    strapi.log.warn('[siakad:mahasiswa] No Bearer token in header');
                    return ctx.unauthorized('Token tidak ditemukan');
                }
                const token = authHeader.replace('Bearer ', '');
                strapi.log.info('[siakad:mahasiswa] Token extracted, length:', token.length);
                try {
                    // Decode JWT token menggunakan Strapi's jwt service
                    const jwtService = strapi.plugin('users-permissions').service('jwt');
                    if (!jwtService) {
                        strapi.log.error('[siakad:mahasiswa] JWT service not found');
                        return ctx.unauthorized('JWT service tidak tersedia');
                    }
                    const decoded = await jwtService.verify(token);
                    strapi.log.info('[siakad:mahasiswa] JWT decoded:', { id: decoded.id });
                    // Get user dari database
                    user = await strapi.db.query('plugin::users-permissions.user').findOne({
                        where: { id: decoded.id },
                    });
                    if (!user) {
                        strapi.log.warn('[siakad:mahasiswa] User not found in database:', decoded.id);
                        return ctx.unauthorized('User tidak ditemukan');
                    }
                    strapi.log.info('[siakad:mahasiswa] User found:', { id: user.id, username: user.username, email: user.email });
                }
                catch (jwtError) {
                    strapi.log.error('[siakad:mahasiswa] JWT decode error:', jwtError);
                    strapi.log.error('[siakad:mahasiswa] JWT error details:', { message: jwtError.message, stack: jwtError.stack });
                    return ctx.unauthorized('Token tidak valid: ' + jwtError.message);
                }
            }
            if (!user) {
                strapi.log.error('[siakad:mahasiswa] User still null after all attempts');
                return ctx.unauthorized('User tidak terautentikasi');
            }
            strapi.log.info('[siakad:mahasiswa] Getting mahasiswa for user:', { userId: user.id, username: user.username, email: user.email });
            // Cari mahasiswa berdasarkan NIM (username) atau email
            let mahasiswa = null;
            // Coba dengan NIM dulu (username biasanya adalah NIM)
            if (user.username) {
                try {
                    mahasiswa = await strapi.plugin('siakad').service('mahasiswa').findByNim(user.username);
                    if (mahasiswa) {
                        strapi.log.info('[siakad:mahasiswa] Found mahasiswa by NIM:', mahasiswa.id);
                        ctx.body = { data: mahasiswa };
                        return;
                    }
                }
                catch (err) {
                    strapi.log.warn('[siakad:mahasiswa] Error finding by NIM:', err.message);
                }
            }
            // Coba dengan email
            if (user.email && !mahasiswa) {
                try {
                    const mahasiswaList = await strapi.documents('plugin::siakad.mahasiswa').findMany({
                        filters: {
                            email: user.email,
                        },
                        status: 'published',
                        limit: 1,
                    });
                    if (mahasiswaList.length > 0) {
                        mahasiswa = mahasiswaList[0];
                        strapi.log.info('[siakad:mahasiswa] Found mahasiswa by email:', mahasiswa.id);
                        ctx.body = { data: mahasiswa };
                        return;
                    }
                }
                catch (err) {
                    strapi.log.warn('[siakad:mahasiswa] Error finding by email:', err.message);
                }
            }
            // Tidak ditemukan
            strapi.log.warn('[siakad:mahasiswa] Mahasiswa not found for user:', { userId: user.id, username: user.username });
            return ctx.notFound('Data mahasiswa tidak ditemukan');
        }
        catch (error) {
            strapi.log.error('[siakad:mahasiswa] Error in getMe:', error);
            ctx.throw(500, error.message || 'Gagal mengambil data mahasiswa');
        }
    },
    /**
     * PUT /siakad/mahasiswa/update-profile
     * Update profil mahasiswa (foto, telepon, alamat, jenisKelamin, tempatLahir, tanggalLahir)
     * Hanya untuk mahasiswa yang login (identifikasi via JWT).
     */
    async updateProfile(ctx) {
        var _a;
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
            catch {
                return ctx.unauthorized('Token tidak valid');
            }
        }
        let mahasiswa = null;
        if (user.username) {
            mahasiswa = await strapi.plugin('siakad').service('mahasiswa').findByNim(user.username);
        }
        if (!mahasiswa) {
            return ctx.notFound('Data mahasiswa tidak ditemukan');
        }
        const body = ctx.request.body || {};
        const allowed = {};
        if (body.telepon !== undefined)
            allowed.telepon = body.telepon;
        if (body.alamat !== undefined)
            allowed.alamat = body.alamat;
        if (body.jenisKelamin !== undefined)
            allowed.jenisKelamin = body.jenisKelamin;
        if (body.tempatLahir !== undefined)
            allowed.tempatLahir = body.tempatLahir;
        if (body.tanggalLahir !== undefined)
            allowed.tanggalLahir = body.tanggalLahir;
        if (body.foto !== undefined)
            allowed.foto = body.foto;
        if (Object.keys(allowed).length === 0) {
            return ctx.badRequest('Tidak ada field yang diubah');
        }
        try {
            const updated = await strapi.documents('plugin::siakad.mahasiswa').update({
                documentId: mahasiswa.documentId,
                data: allowed,
                status: 'published',
            });
            ctx.body = { data: updated };
        }
        catch (error) {
            ctx.throw(400, error.message || 'Gagal mengubah profil');
        }
    },
});
