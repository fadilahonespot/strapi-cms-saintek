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
                    resource_type: 'auto',
                },
                delete: {},
            },
        },
    },
    siakad: {
        enabled: true,
        resolve: './dist/src/plugins/siakad',
    },
    documentation: {
        enabled: true,
        config: {
            openapi: '3.0.0',
            info: {
                version: '1.0.0',
                title: 'Saintek CMS + SIAKAD API',
                description: 'Dokumentasi API untuk sistem CMS Kampus dan Plugin SIAKAD',
                contact: {
                    name: 'Ahmad Fadilah',
                },
                license: {
                    name: 'MIT',
                },
            },
            'x-strapi-config': {
                // Hanya izinkan akses jika bukan di environment produksi
                enabled: env('NODE_ENV') !== 'production',
                alwaysGenerate: true,
                generateDefaultResponse: true,
            },
        },
    },
    mcp: {
        enabled: env.bool('ENABLE_MCP', env('NODE_ENV') !== 'production'),
        config: {
            storage: 'memory', // In-memory session management
        },
    },
    'ai-assistant': {
        enabled: true,
        resolve: './dist/src/plugins/ai-assistant',
    },
});
