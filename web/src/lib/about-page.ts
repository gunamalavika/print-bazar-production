export interface AboutHighlightItem {
  id: string;
  title: string;
  description: string;
  icon: 'zap' | 'shield' | 'star' | 'clock' | 'award' | 'truck';
  isActive: boolean;
}

export interface AboutTeamMember {
  id: string;
  name: string;
  designation: string;
  imageUrl: string;
  imageAlt: string;
  isActive: boolean;
}

export interface AboutStatItem {
  id: string;
  value: string;
  label: string;
}

export interface AboutEnquiryCategory {
  id: string;
  name: string;
  isActive: boolean;
}

export interface AboutPageConfig {
  general: {
    pageHeading: string;
    breadcrumbLabel: string;
    isVisible: boolean;
  };
  banner: {
    isEnabled: boolean;
    desktopImageUrl: string;
    mobileImageUrl: string;
    desktopAlt: string;
    mobileAlt: string;
  };
  companyIntro: {
    isVisible: boolean;
    heading: string;
    imageUrl: string;
    imageAlt: string;
    points: string[];
  };
  creativeSolutions: {
    isVisible: boolean;
    heading: string;
    imageUrl: string;
    imageAlt: string;
    points: string[];
  };
  highlights: {
    isVisible: boolean;
    items: AboutHighlightItem[];
  };
  teams: {
    isVisible: boolean;
    heading: string;
    members: AboutTeamMember[];
  };
  support: {
    isVisible: boolean;
    smallHeading: string;
    mainHeading: string;
    paragraphs: string[];
    backgroundImageUrl: string;
    backgroundImageAlt: string;
    stats: AboutStatItem[];
  };
  enquiryForm: {
    isVisible: boolean;
    heading: string;
    nameLabel: string;
    namePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    categoryLabel: string;
    messageLabel: string;
    messagePlaceholder: string;
    submitButtonText: string;
    successMessage: string;
    categories: AboutEnquiryCategory[];
  };
  seo: {
    metaTitle: string;
    metaDescription: string;
    ogTitle: string;
    ogDescription: string;
    ogImageUrl: string;
  };
}

export const DEFAULT_ABOUT_PAGE_CONFIG: AboutPageConfig = {
  general: {
    pageHeading: 'About Our Company',
    breadcrumbLabel: 'About Us',
    isVisible: true,
  },
  banner: {
    isEnabled: false,
    desktopImageUrl: '',
    mobileImageUrl: '',
    desktopAlt: 'About Print Bazzar',
    mobileAlt: 'About Print Bazzar',
  },
  companyIntro: {
    isVisible: true,
    heading: 'Print Bazzar',
    imageUrl: '',
    imageAlt: 'Print Bazzar commercial printing facility',
    points: [
      'High-quality custom printing services for business cards, flyers, brochures, and more.',
      'Creative and innovative graphic designing for logos, banners, packaging, and branding.',
      'Tailored solutions to meet your unique printing and design requirements.',
      'Quick turnaround times with a commitment to exceptional quality and precision.',
      'Over 5 years of expertise delivering outstanding results for businesses and individuals.',
      'Customer-focused approach with reliable support and consultation.',
    ],
  },
  creativeSolutions: {
    isVisible: true,
    heading: 'Creative Solutions',
    imageUrl: '',
    imageAlt: 'Creative printing and graphic design solutions',
    points: [
      'Expert team specializing in modern and visually appealing design concepts.',
      'Wide range of services, from digital printing to large-format designs for events and promotions.',
      'Use of cutting-edge technology and premium materials for superior results.',
      'Customized solutions to help your brand stand out and leave a lasting impression.',
      'Trusted by clients across industries for delivering consistent quality and innovation.',
    ],
  },
  highlights: {
    isVisible: true,
    items: [
      {
        id: 'hl-fast',
        title: 'Super Fast',
        description: 'Great service with quick delivery.',
        icon: 'zap',
        isActive: true,
      },
      {
        id: 'hl-trusted',
        title: 'Trusted',
        description: 'Quality built over 5+ years.',
        icon: 'shield',
        isActive: true,
      },
      {
        id: 'hl-rating',
        title: 'Star Rating',
        description: 'Over 4.8 star ratings on Google.',
        icon: 'star',
        isActive: true,
      },
    ],
  },
  teams: {
    isVisible: true,
    heading: 'Our Teams',
    members: [
      {
        id: 'tm-1',
        name: 'Abdul Rajak',
        designation: 'CEO & Founder',
        imageUrl: '',
        imageAlt: 'Abdul Rajak — CEO & Founder',
        isActive: true,
      },
      {
        id: 'tm-2',
        name: 'Vignesh Prem',
        designation: 'Graphic Designer',
        imageUrl: '',
        imageAlt: 'Vignesh Prem — Graphic Designer',
        isActive: true,
      },
      {
        id: 'tm-3',
        name: 'Javith',
        designation: 'Production Manager',
        imageUrl: '',
        imageAlt: 'Javith — Production Manager',
        isActive: true,
      },
    ],
  },
  support: {
    isVisible: true,
    smallHeading: 'Free 24/7 Support',
    mainHeading: 'Receive Expert Guidance Anytime',
    paragraphs: [
      'Have a question or need more information? Our team is ready to provide expert advice tailored to your printing and designing needs.',
      "Whether you need assistance with custom prints, creative designs, or just a quick quote, we're here to ensure your vision comes to life with precision.",
    ],
    backgroundImageUrl: '',
    backgroundImageAlt: 'Expert printing support',
    stats: [
      { id: 'st-1', value: '100%', label: 'Satisfaction' },
      { id: 'st-2', value: '24/7', label: 'Expert Support' },
    ],
  },
  enquiryForm: {
    isVisible: true,
    heading: 'Enquire Now',
    nameLabel: 'Your Name *',
    namePlaceholder: 'Enter Name',
    emailLabel: 'Your Email *',
    emailPlaceholder: 'Enter Email',
    categoryLabel: 'Enquiry About *',
    messageLabel: 'Your Message (Optional)',
    messagePlaceholder: 'How can we help?',
    submitButtonText: 'Send Message',
    successMessage: 'Thank you! Your enquiry has been submitted. Our team will get back to you shortly.',
    categories: [
      { id: 'cat-design', name: 'Designing', isActive: true },
      { id: 'cat-printing', name: 'Custom Printing', isActive: true },
      { id: 'cat-bulk', name: 'Bulk / Corporate Orders', isActive: true },
    ],
  },
  seo: {
    metaTitle: 'About Us | Print Bazzar',
    metaDescription:
      'Learn about Print Bazzar — custom commercial printing, creative design solutions, and expert 24/7 support.',
    ogTitle: 'About Us | Print Bazzar',
    ogDescription:
      'High-quality custom printing and creative design solutions tailored for businesses and individuals.',
    ogImageUrl: '',
  },
};

export function resolveAboutPageConfig(raw?: Partial<AboutPageConfig> | null): AboutPageConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_ABOUT_PAGE_CONFIG;
  return {
    general: { ...DEFAULT_ABOUT_PAGE_CONFIG.general, ...(raw.general || {}) },
    banner: { ...DEFAULT_ABOUT_PAGE_CONFIG.banner, ...(raw.banner || {}) },
    companyIntro: {
      ...DEFAULT_ABOUT_PAGE_CONFIG.companyIntro,
      ...(raw.companyIntro || {}),
      points: Array.isArray(raw.companyIntro?.points)
        ? raw.companyIntro.points
        : DEFAULT_ABOUT_PAGE_CONFIG.companyIntro.points,
    },
    creativeSolutions: {
      ...DEFAULT_ABOUT_PAGE_CONFIG.creativeSolutions,
      ...(raw.creativeSolutions || {}),
      points: Array.isArray(raw.creativeSolutions?.points)
        ? raw.creativeSolutions.points
        : DEFAULT_ABOUT_PAGE_CONFIG.creativeSolutions.points,
    },
    highlights: {
      ...DEFAULT_ABOUT_PAGE_CONFIG.highlights,
      ...(raw.highlights || {}),
      items: Array.isArray(raw.highlights?.items)
        ? raw.highlights.items
        : DEFAULT_ABOUT_PAGE_CONFIG.highlights.items,
    },
    teams: {
      ...DEFAULT_ABOUT_PAGE_CONFIG.teams,
      ...(raw.teams || {}),
      members: Array.isArray(raw.teams?.members)
        ? raw.teams.members
        : DEFAULT_ABOUT_PAGE_CONFIG.teams.members,
    },
    support: {
      ...DEFAULT_ABOUT_PAGE_CONFIG.support,
      ...(raw.support || {}),
      paragraphs: Array.isArray(raw.support?.paragraphs)
        ? raw.support.paragraphs
        : DEFAULT_ABOUT_PAGE_CONFIG.support.paragraphs,
      stats: Array.isArray(raw.support?.stats)
        ? raw.support.stats
        : DEFAULT_ABOUT_PAGE_CONFIG.support.stats,
    },
    enquiryForm: {
      ...DEFAULT_ABOUT_PAGE_CONFIG.enquiryForm,
      ...(raw.enquiryForm || {}),
      categories: Array.isArray(raw.enquiryForm?.categories)
        ? raw.enquiryForm.categories
        : DEFAULT_ABOUT_PAGE_CONFIG.enquiryForm.categories,
    },
    seo: { ...DEFAULT_ABOUT_PAGE_CONFIG.seo, ...(raw.seo || {}) },
  };
}
