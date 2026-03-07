import React from 'react';
import type { StrapiApp } from '@strapi/strapi/admin';
import { Book } from '@strapi/icons';
import { setPluginConfig, defaultTheme } from '@_sh/strapi-plugin-ckeditor';
import { NilaiRealtimePanel } from './extensions/nilai-realtime';
import { Chatbot } from '../plugins/ai-assistant/admin/src/components/Chatbot/Chatbot';
import { createRoot } from 'react-dom/client';

export default {
  config: {
    locales: [],
  },
  register(app: StrapiApp) {
    // Custom UI SIAKAD di sidebar admin
    app.addMenuLink({
      to: '/siakad',
      icon: Book,
      intlLabel: { id: 'siakad.menu', defaultMessage: 'SIAKAD' },
      Component: () => import('./pages/siakad/SiakadPage'),
      permissions: [],
    });

    // Konfigurasi CKEditor: tinggi editor lebih besar & jarak paragraf lebih kecil
    setPluginConfig({
      theme: {
        ...defaultTheme,
        additional: `
          /* Tinggi editor lebih besar agar nyaman mengetik */
          .ck.ck-editor__main { min-height: 400px; }
          .ck.ck-content { min-height: 400px; }
          
          /* Jarak paragraf lebih kecil (spasi 2x enter tidak terlalu lebar) */
          .ck.ck-content p { margin-top: 0.35em; margin-bottom: 0.35em; }
          .ck.ck-content p:first-child { margin-top: 0; }
          .ck.ck-content p:last-child { margin-bottom: 0; }
        `,
      },
    });
  },
  bootstrap(app: StrapiApp) {
    // Panel perhitungan nilai real-time (hanya untuk Siakad - Nilai)
    const cmApis = app.getPlugin('content-manager')?.apis as
      | { addEditViewSidePanel: (panels: Array<(props: { model: string }) => { title: string; content: React.ReactNode }>) => void }
      | undefined;
    if (cmApis?.addEditViewSidePanel) {
      cmApis.addEditViewSidePanel([
        (props) => ({
          title: props.model === 'plugin::siakad.nilai' ? 'Perhitungan Nilai (realtime)' : '',
          content:
            props.model === 'plugin::siakad.nilai' ? (
              <NilaiRealtimePanel model={props.model} />
            ) : (
              <span style={{ display: 'none' }} />
            ),
        }),
      ]);
    }

    // AI Chatbot Global - Direct DOM mounting for guaranteed visibility 
    if (typeof document !== 'undefined') {
      try {
        const container = document.createElement('div');
        container.id = 'strapi-ai-chatbot-root';
        document.body.appendChild(container);
        const root = createRoot(container);
        root.render(<Chatbot />);
        console.log('[SIAKAD] AI Assistant Chatbot mounted directly to document.body');
      } catch (err) {
        console.error('[SIAKAD] Error mounting Chatbot:', err);
      }
    }
  },
};
