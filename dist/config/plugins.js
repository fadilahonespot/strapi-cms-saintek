"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ env }) => ({
    'users-permissions': {
        config: {
            jwtSecret: env('JWT_SECRET'),
        },
    },
    upload: {
        config: {
            provider: 'cloudinary',
            providerOptions: {
                cloud_name: env('CLOUDINARY_NAME'),
                api_key: env('CLOUDINARY_KEY'),
                api_secret: env('CLOUDINARY_SECRET'),
            },
            actionOptions: {
                upload: {
                    folder: 'saintek',
                },
                delete: {},
            },
        },
    },
    siakad: {
        enabled: true,
        resolve: './dist/src/plugins/siakad',
        // config: {
        //   tahunAkademik: '2025/2026',
        //   semesterAktif: 2, // 1 = ganjil, 2 = genap
        // },
    },
});
