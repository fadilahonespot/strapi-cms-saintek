import type { Schema, Struct } from '@strapi/strapi';

export interface ElementsFaqItem extends Struct.ComponentSchema {
  collectionName: 'components_elements_faq_items';
  info: {
    description: 'Item pertanyaan dan jawaban untuk FAQ';
    displayName: 'FAQ Item';
    icon: 'question';
  };
  attributes: {
    answer: Schema.Attribute.Text & Schema.Attribute.Required;
    question: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ElementsFeatureItem extends Struct.ComponentSchema {
  collectionName: 'components_elements_feature_items';
  info: {
    description: '';
    displayName: 'Feature Item';
    icon: 'check';
  };
  attributes: {
    ctaUrl: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    gradient: Schema.Attribute.String;
    icon: Schema.Attribute.String;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ElementsHeroBadge extends Struct.ComponentSchema {
  collectionName: 'components_elements_hero_badges';
  info: {
    displayName: 'Hero Badge';
    icon: 'tag';
  };
  attributes: {
    icon: Schema.Attribute.String;
    label: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsAbout extends Struct.ComponentSchema {
  collectionName: 'components_sections_abouts';
  info: {
    description: 'Blok visi misi dan tentang kampus';
    displayName: 'About Section (Tentang)';
    icon: 'info';
  };
  attributes: {
    description: Schema.Attribute.Text;
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    mission: Schema.Attribute.JSON;
    showVisionMission: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<true>;
    title: Schema.Attribute.String;
    vision: Schema.Attribute.Text;
  };
}

export interface SectionsAchievements extends Struct.ComponentSchema {
  collectionName: 'components_sections_achievements';
  info: {
    description: 'Menampilkan prestasi mahasiswa dan kampus';
    displayName: 'Achievements Section (Prestasi)';
    icon: 'award';
  };
  attributes: {
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    showSubtitle: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface SectionsAgenda extends Struct.ComponentSchema {
  collectionName: 'components_sections_agendas';
  info: {
    description: 'Daftar agenda kegiatan mendatang';
    displayName: 'Agenda Section';
    icon: 'calendar';
  };
  attributes: {
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    limit: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<6>;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface SectionsBlog extends Struct.ComponentSchema {
  collectionName: 'components_sections_blogs';
  info: {
    description: 'Daftar artikel dan berita terbaru dari kampus';
    displayName: 'Blog Section (Berita & Artikel)';
    icon: 'file-text';
  };
  attributes: {
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    limit: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<3>;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface SectionsContact extends Struct.ComponentSchema {
  collectionName: 'components_sections_contacts';
  info: {
    description: 'Menampilkan informasi kontak dan peta lokasi';
    displayName: 'Contact Section';
    icon: 'phone';
  };
  attributes: {
    address: Schema.Attribute.Text;
    email: Schema.Attribute.String;
    hours: Schema.Attribute.String;
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    mapEmbedUrl: Schema.Attribute.Text;
    phone: Schema.Attribute.String;
    showSocials: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    title: Schema.Attribute.String & Schema.Attribute.DefaultTo<'Hubungi Kami'>;
  };
}

export interface SectionsCta extends Struct.ComponentSchema {
  collectionName: 'components_sections_ctas';
  info: {
    description: 'Call to action dengan latar belakang kontras';
    displayName: 'CTA Section';
    icon: 'mouse-pointer';
  };
  attributes: {
    buttonLabel: Schema.Attribute.String;
    buttonUrl: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsFaq extends Struct.ComponentSchema {
  collectionName: 'components_sections_faqs';
  info: {
    description: 'Bagian Tanya Jawab (FAQ)';
    displayName: 'FAQ Section';
    icon: 'question';
  };
  attributes: {
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    subtitle: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'Temukan jawaban cepat untuk pertanyaan umum seputar kampus kami.'>;
    title: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'Pertanyaan yang Sering Diajukan'>;
  };
}

export interface SectionsFeatures extends Struct.ComponentSchema {
  collectionName: 'components_sections_features';
  info: {
    description: 'Daftar fitur atau layanan dengan icon';
    displayName: 'Features Section';
    icon: 'list';
  };
  attributes: {
    description: Schema.Attribute.Text;
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    items: Schema.Attribute.Component<'elements.feature-item', true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsGallery extends Struct.ComponentSchema {
  collectionName: 'components_sections_galleries';
  info: {
    description: 'Menampilkan galeri foto kampus';
    displayName: 'Gallery Section (Galeri)';
    icon: 'images';
  };
  attributes: {
    images: Schema.Attribute.Media<'images', true>;
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    title: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'Kehidupan Kampus'>;
  };
}

export interface SectionsHero extends Struct.ComponentSchema {
  collectionName: 'components_sections_heroes';
  info: {
    description: 'Bagian utama di paling atas halaman';
    displayName: 'Hero Section';
    icon: 'layout';
  };
  attributes: {
    badges: Schema.Attribute.Component<'elements.hero-badge', true>;
    bgImage: Schema.Attribute.Media<'images'>;
    ctaLabel: Schema.Attribute.String;
    ctaUrl: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    secondaryCtaLabel: Schema.Attribute.String;
    secondaryCtaUrl: Schema.Attribute.String;
    subtitle: Schema.Attribute.Text;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsNews extends Struct.ComponentSchema {
  collectionName: 'components_sections_news';
  info: {
    description: 'Daftar pengumuman terbaru';
    displayName: 'News Section (Pengumuman)';
    icon: 'megaphone';
  };
  attributes: {
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    limit: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<3>;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface SectionsPartners extends Struct.ComponentSchema {
  collectionName: 'components_sections_partners';
  info: {
    description: 'Menampilkan logo mitra kerjasama kampus';
    displayName: 'Partners Section (Mitra)';
    icon: 'handshake';
  };
  attributes: {
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'Mitra Kerjasama'>;
  };
}

export interface SectionsPmb extends Struct.ComponentSchema {
  collectionName: 'components_sections_pmbs';
  info: {
    description: 'Menampilkan blok pendaftaran mahasiswa baru';
    displayName: 'PMB Section (Pendaftaran)';
    icon: 'user-plus';
  };
  attributes: {
    bgImage: Schema.Attribute.Media<'images'>;
    ctaSecondaryText: Schema.Attribute.String;
    ctaSecondaryUrl: Schema.Attribute.String;
    ctaText: Schema.Attribute.String;
    ctaUrl: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    period: Schema.Attribute.String;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface SectionsProgramsList extends Struct.ComponentSchema {
  collectionName: 'components_sections_programs_lists';
  info: {
    description: 'Daftar program studi unggulan';
    displayName: 'Programs Section (Prodi)';
    icon: 'graduation-cap';
  };
  attributes: {
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    limit: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<6>;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface SectionsStats extends Struct.ComponentSchema {
  collectionName: 'components_sections_stats';
  info: {
    description: 'Menampilkan angka statistik kampus';
    displayName: 'Stats Section (Statistik)';
    icon: 'hash';
  };
  attributes: {
    bgImage: Schema.Attribute.Media<'images'>;
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    stats: Schema.Attribute.JSON;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface SectionsTestimonials extends Struct.ComponentSchema {
  collectionName: 'components_sections_testimonials';
  info: {
    description: 'Slider testimoni dari alumni atau mahasiswa';
    displayName: 'Testimonials Section';
    icon: 'message';
  };
  attributes: {
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    limit: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<10>;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface SectionsVideo extends Struct.ComponentSchema {
  collectionName: 'components_sections_videos';
  info: {
    description: 'Menampilkan video profil atau promosi';
    displayName: 'Video Section';
    icon: 'play';
  };
  attributes: {
    embedUrl: Schema.Attribute.String;
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    title: Schema.Attribute.String;
  };
}

export interface SectionsWelcome extends Struct.ComponentSchema {
  collectionName: 'components_sections_welcomes';
  info: {
    description: 'Blok sambutan pimpinan kampus';
    displayName: 'Welcome Section (Sambutan)';
    icon: 'message-circle';
  };
  attributes: {
    image: Schema.Attribute.Media<'images'>;
    isHidden: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    name: Schema.Attribute.String;
    position: Schema.Attribute.String;
    quote: Schema.Attribute.Text;
    showTitle: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    title: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        'content-manager': {
          metadata: {
            description: 'Judul blok sambutan (contoh: Sambutan Rektor)';
          };
        };
      }>;
  };
}

declare module '@strapi/strapi' {
  export module Public {
    export interface ComponentSchemas {
      'elements.faq-item': ElementsFaqItem;
      'elements.feature-item': ElementsFeatureItem;
      'elements.hero-badge': ElementsHeroBadge;
      'sections.about': SectionsAbout;
      'sections.achievements': SectionsAchievements;
      'sections.agenda': SectionsAgenda;
      'sections.blog': SectionsBlog;
      'sections.contact': SectionsContact;
      'sections.cta': SectionsCta;
      'sections.faq': SectionsFaq;
      'sections.features': SectionsFeatures;
      'sections.gallery': SectionsGallery;
      'sections.hero': SectionsHero;
      'sections.news': SectionsNews;
      'sections.partners': SectionsPartners;
      'sections.pmb': SectionsPmb;
      'sections.programs-list': SectionsProgramsList;
      'sections.stats': SectionsStats;
      'sections.testimonials': SectionsTestimonials;
      'sections.video': SectionsVideo;
      'sections.welcome': SectionsWelcome;
    }
  }
}
