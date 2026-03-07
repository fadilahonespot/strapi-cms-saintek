"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const strapi_1 = require("@strapi/strapi");
exports.default = strapi_1.factories.createCoreController('api::article.article', ({ strapi }) => ({
    async incrementView(ctx) {
        const { documentId } = ctx.params;
        try {
            // Find the article first to get current views
            const article = await strapi.documents('api::article.article').findOne({
                documentId: documentId,
                status: 'published'
            });
            if (!article) {
                return ctx.notFound('Article not found');
            }
            // Increment views
            // Note: We use documentId for Strapi 5 Documents API
            const updatedArticle = await strapi.documents('api::article.article').update({
                documentId: documentId,
                data: {
                    views: (article.views || 0) + 1
                },
                status: 'published'
            });
            return {
                data: updatedArticle
            };
        }
        catch (error) {
            ctx.throw(500, error);
        }
    }
}));
