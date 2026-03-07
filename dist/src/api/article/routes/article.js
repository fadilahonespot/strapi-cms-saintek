"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'POST',
            path: '/articles/:documentId/view',
            handler: 'api::article.article.incrementView',
        },
        {
            method: 'GET',
            path: '/articles',
            handler: 'api::article.article.find',
        },
        {
            method: 'GET',
            path: '/articles/:documentId',
            handler: 'api::article.article.findOne',
        },
        {
            method: 'POST',
            path: '/articles',
            handler: 'api::article.article.create',
        },
        {
            method: 'PUT',
            path: '/articles/:documentId',
            handler: 'api::article.article.update',
        },
        {
            method: 'DELETE',
            path: '/articles/:documentId',
            handler: 'api::article.article.delete',
        }
    ],
};
