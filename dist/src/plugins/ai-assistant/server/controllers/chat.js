"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    async ask(ctx) {
        const { message, history } = ctx.request.body;
        if (!message)
            return ctx.badRequest('Message is required');
        try {
            const response = await strapi
                .plugin('ai-assistant')
                .service('chat')
                .processMessage(message, history, ctx);
            ctx.body = { data: response };
        }
        catch (err) {
            ctx.body = { error: err.message };
        }
    },
    async stream(ctx) {
        const { message, history } = ctx.request.body;
        if (!message)
            return ctx.badRequest('Message is required');
        // Delegate ke service — service yang handle SSE headers dan response
        await strapi
            .plugin('ai-assistant')
            .service('chat')
            .processMessageStream(message, history || [], ctx);
        // Pastikan Koa tidak override response setelah SSE selesai
        ctx.respond = false;
    },
});
