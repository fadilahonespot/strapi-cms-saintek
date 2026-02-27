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
    items: Schema.Attribute.JSON;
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
    limit: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<6>;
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
    items: Schema.Attribute.Component<'elements.faq-item', true>;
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
    limit: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<3>;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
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
    ctaText: Schema.Attribute.String;
    ctaUrl: Schema.Attribute.String;
    description: Schema.Attribute.Text;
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
    stats: Schema.Attribute.JSON;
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
    name: Schema.Attribute.String;
    position: Schema.Attribute.String;
    quote: Schema.Attribute.Text;
    showTitle: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    title: Schema.Attribute.String;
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
      'sections.contact': SectionsContact;
      'sections.cta': SectionsCta;
      'sections.faq': SectionsFaq;
      'sections.features': SectionsFeatures;
      'sections.gallery': SectionsGallery;
      'sections.hero': SectionsHero;
      'sections.news': SectionsNews;
      'sections.pmb': SectionsPmb;
      'sections.programs-list': SectionsProgramsList;
      'sections.stats': SectionsStats;
      'sections.video': SectionsVideo;
      'sections.welcome': SectionsWelcome;
    }
  }
}
