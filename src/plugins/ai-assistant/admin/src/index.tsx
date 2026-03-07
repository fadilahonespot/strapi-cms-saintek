import { Chatbot } from './components/Chatbot/Chatbot';

export default {
    register(app: any) {
        // Register phase
    },

    bootstrap(app: any) {
        // Inject chatbot to a global zone if available, or register it for global use.
        // In Strapi 5, we can use global components registration.
        app.getPlugin('admin')?.apis?.addGlobalComponent?.(Chatbot);

        console.log('[AI-ASSISTANT] Admin chatbot registered');
    },
};
