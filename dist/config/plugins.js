"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ env }) => ({
    'users-permissions': {
        config: {
            jwtSecret: env('JWT_SECRET'),
        },
    },
    siakad: {
        enabled: true,
        resolve: './dist/src/plugins/siakad',
        config: {
            tahunAkademik: '2025/2026',
            semesterAktif: 2, // 1 = ganjil, 2 = genap
        },
    },
});
