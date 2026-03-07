"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    admin: {
        type: 'admin',
        routes: [
            {
                method: 'POST',
                path: '/chat/stream',
                handler: 'chat.stream',
                config: { policies: [] }, // Default is admin restricted
            },
        ],
    },
    'content-api': {
        type: 'content-api',
        routes: [
            {
                method: 'POST',
                path: '/chat',
                handler: 'chat.ask',
                config: { policies: [], auth: false },
            },
        ],
    },
};
