/**
 * Recipe Labs Official Brand Configuration
 * =========================================
 * This configuration enforces brand consistency for all AI-generated assets.
 * All colors, typography, and design specifications are official brand guidelines.
 *
 * Company: Recipe Labs (RCPE LAB)
 * Tagline: "We Transform Brands Into Market Leaders"
 * Established: 2024, New England
 * Website: madebyrecipe.com
 */

const RECIPE_LABS_BRAND = {
  // Company Information
  company: {
    name: 'Recipe Labs',
    stylized: 'RCPE LAB',
    tagline: 'We Transform Brands Into Market Leaders',
    mission: 'Recipe Labs engineer growth systems for brands ready to dominate—not just compete.',
    location: 'New England, USA',
    established: 2024,
    website: 'madebyrecipe.com'
  },

  // Official Brand Colors (EXACT HEX CODES - NEVER DEVIATE)
  colors: {
    // Primary Brand Colors
    primary: {
      lemon: '#F5D547',           // Vibrant Lemon Yellow - Primary Accent
      lemonLight: '#F7E07A',      // Light Lemon - Hover States
      lemonDark: '#D4B83A',       // Dark Lemon/Gold - Secondary Accent
      forest: '#4A7C4E',          // Forest Green - Tertiary Accent
      mint: '#9AA590',            // Mint Green - Supporting
      sage: '#6B8E6B'             // Sage Green - Supporting
    },
    // Background Colors (Dark Mode Only)
    backgrounds: {
      primary: '#0f1410',         // Primary Dark Background
      secondary: '#141a16',       // Secondary Dark Background
      tertiary: '#1a211c'         // Tertiary Dark Background
    },
    // Text Colors
    text: {
      primary: '#ffffff',         // White
      muted: '#a8b4a4',           // Light Sage
      dim: '#5a685a'              // Dark Sage
    },
    // Border Colors
    borders: {
      primary: '#1f2a1f',
      light: '#2d3a2d'
    }
  },

  // Brand Gradients
  gradients: {
    primary: 'linear-gradient(135deg, #F5D547 0%, #D4B83A 50%, #4A7C4E 100%)',
    reverse: 'linear-gradient(135deg, #4A7C4E 0%, #D4B83A 50%, #F5D547 100%)',
    spectrum: 'linear-gradient(90deg, #F5D547, #D4B83A, #4A7C4E, #6B8E6B, #0f1410)',
    logo: 'diagonal gradient from #F5D547 (bright golden yellow) to #4A7C4E (olive green)'
  },

  // Typography
  typography: {
    display: {
      family: 'Orbitron',
      weight: 700,
      usage: 'Headings, Branding, Hero text - Futuristic, Tech-forward'
    },
    body: {
      family: 'Montserrat',
      weights: [400, 500, 700],
      usage: 'Body text, UI elements - Clean, Modern'
    },
    technical: {
      family: 'Rajdhani',
      weights: [400, 500],
      usage: 'Technical content, Data, Metrics - Monospace feel'
    }
  },

  // Logo Specifications
  logo: {
    mark: 'Stylized uppercase letter "R"',
    style: 'Modern, geometric, minimalist',
    gradient: 'Diagonal gradient from #F5D547 to #4A7C4E',
    shape: 'Square icon with rounded corners',
    characteristics: [
      'Clean, bold, contemporary',
      'Left vertical stem is straight and solid',
      'Upper loop resembles a closed "D" shape',
      'Sharp, angular leg extends from bottom right',
      'Dynamic triangular/pointed segment for modern feel',
      'White or light-colored "R" against gradient background'
    ],
    variations: {
      full: '"RCPE LAB" or "RECIPE LABS" text with "R" mark',
      icon: '"R" mark in gradient only',
      monochromatic: 'Single brand color when needed'
    }
  },

  // Design Aesthetic
  aesthetic: {
    style: 'Premium, luxury, dark mode, modern tech',
    characteristics: [
      'Glassmorphic design with translucent surfaces',
      'Dark mode first - all interfaces use dark backgrounds',
      'Premium luxury - gold/yellow accents create premium feel',
      'Modern tech - clean lines, geometric shapes, futuristic elements',
      'Minimalist - clean, uncluttered layouts'
    ],
    principles: [
      'Always start with dark backgrounds (#0f1410, #141a16)',
      'Use vibrant lemon yellow (#F5D547) for highlights and CTAs',
      'Use forest green (#4A7C4E) to balance and complement yellow',
      'Translucent surfaces with backdrop blur and brand-tinted glows',
      'Subtle gradients using brand colors for depth',
      'High contrast - white text on dark backgrounds',
      'Generous whitespace and breathing room',
      'Smooth transitions and hover effects'
    ],
    effects: {
      glow: 'rgba(245, 213, 71, 0.4) for lemon-yellow glows',
      borders: 'Subtle borders (#1f2a1f, #2d3a2d) for depth',
      shadows: 'Dark shadows with slight brand color tint',
      overlays: 'Tech grid patterns, scanlines, vignettes (subtle)'
    }
  },

  // Brand Values
  values: [
    'Growth Engineering',
    'Enterprise-Level Solutions',
    'Results-Driven',
    'Market Leadership',
    'Premium Quality',
    'Innovation'
  ],

  // Services
  services: [
    'Social Media Marketing',
    'Brand Identity & Redesign',
    'Pitching & Presentations',
    'Event Curation',
    'Business Services',
    'SEO & Digital Growth'
  ],

  // Industries Served
  industries: [
    'Law',
    'Entertainment',
    'Sports',
    'Real Estate',
    'Medical',
    'Finance',
    'Marketing'
  ]
};

/**
 * Generate brand-compliant prompt enhancement for AI image generation
 * @param {string} userPrompt - The user's original prompt
 * @param {string} assetType - Type of asset being generated
 * @param {object} options - Additional options
 * @returns {string} Enhanced prompt with brand specifications
 */
function generateBrandPrompt(userPrompt, assetType = 'design', options = {}) {
  const { colors, typography, logo, aesthetic } = RECIPE_LABS_BRAND;

  const brandColorSpec = `
EXACT BRAND COLORS (use these specific hex codes):
- Primary Accent: ${colors.primary.lemon} (Vibrant Lemon Yellow) - for highlights, CTAs, key elements
- Secondary Accent: ${colors.primary.lemonDark} (Dark Lemon/Gold) - for depth, shadows, secondary elements
- Tertiary Accent: ${colors.primary.forest} (Forest Green) - for balance, tertiary elements
- Background: ${colors.backgrounds.primary} or ${colors.backgrounds.secondary} (Dark mode only)
- Text: ${colors.text.primary} (White) for primary content`;

  const designSpec = `
DESIGN REQUIREMENTS:
- Premium, luxury aesthetic with high-end feel
- Dark mode interface (NEVER use white/light backgrounds)
- Modern, clean design with geometric shapes
- Bold typography: ${typography.display.family} for headings, ${typography.body.family} for body
- High contrast: white text on dark backgrounds
- Professional, enterprise-level quality`;

  const logoSpec = `
LOGO SPECIFICATION:
- Stylized "R" mark with gradient from ${colors.primary.lemon} to ${colors.primary.forest}
- Modern, geometric, minimalist design
- Square format with rounded corners
- ${logo.characteristics.join(', ')}`;

  const styleSpec = `
STYLE CHARACTERISTICS:
- Glassmorphic elements with translucent surfaces
- Subtle brand-colored glows and shadows
- Tech-forward, futuristic elements when appropriate
- Clean lines and generous whitespace
- Gradient overlays using brand colors (${colors.primary.lemon} → ${colors.primary.lemonDark} → ${colors.primary.forest})`;

  // Build the enhanced prompt based on asset type
  let enhancedPrompt = `Create a ${assetType} for Recipe Labs (RCPE LAB) - a premium marketing agency.

${brandColorSpec}

${designSpec}

${logoSpec}

${styleSpec}

SPECIFIC REQUEST:
${userPrompt}

IMPORTANT:
- Use ONLY the exact hex colors specified above
- ALWAYS use dark backgrounds (${colors.backgrounds.primary}, ${colors.backgrounds.secondary})
- Maintain premium, luxury aesthetic throughout
- Ensure high contrast for readability
- The image must look professional and enterprise-level`;

  return enhancedPrompt;
}

/**
 * Brand-compliant style presets for Media Center
 */
const BRAND_PRESETS = {
  'recipe-labs-premium': {
    name: 'Recipe Labs Premium',
    description: 'Official Recipe Labs brand design with gold and green accents',
    colors: {
      primary: '#F5D547',
      secondary: '#D4B83A',
      tertiary: '#4A7C4E',
      background: '#0f1410'
    },
    style: 'premium luxury dark mode with glassmorphic elements',
    promptSuffix: 'Premium luxury aesthetic with lemon yellow (#F5D547) and forest green (#4A7C4E) on dark background (#0f1410). Modern, clean, enterprise-level design.'
  },
  'corporate-gold': {
    name: 'Corporate Gold',
    description: 'Professional business design with gold emphasis',
    colors: {
      primary: '#D4B83A',
      secondary: '#F5D547',
      tertiary: '#4A7C4E',
      background: '#141a16'
    },
    style: 'corporate professional with gold accents',
    promptSuffix: 'Corporate professional design with dark gold (#D4B83A) and lemon yellow (#F5D547) accents. Dark background (#141a16), sophisticated business aesthetic.'
  },
  'tech-noir': {
    name: 'Tech Noir',
    description: 'Dark tech-forward design with subtle brand accents',
    colors: {
      primary: '#4A7C4E',
      secondary: '#F5D547',
      tertiary: '#D4B83A',
      background: '#0f1410'
    },
    style: 'dark tech futuristic with minimal accents',
    promptSuffix: 'Tech noir aesthetic with forest green (#4A7C4E) primary and subtle lemon yellow (#F5D547) accents. Very dark background (#0f1410), futuristic minimalist design.'
  },
  'forest-elegance': {
    name: 'Forest Elegance',
    description: 'Nature-inspired design with green emphasis',
    colors: {
      primary: '#4A7C4E',
      secondary: '#6B8E6B',
      tertiary: '#F5D547',
      background: '#0f1410'
    },
    style: 'elegant nature-inspired with green tones',
    promptSuffix: 'Elegant nature-inspired design with forest green (#4A7C4E) and sage green (#6B8E6B). Gold accents (#F5D547), dark background (#0f1410), organic luxury feel.'
  },
  'golden-hour': {
    name: 'Golden Hour',
    description: 'Warm golden design with premium feel',
    colors: {
      primary: '#F5D547',
      secondary: '#F7E07A',
      tertiary: '#D4B83A',
      background: '#1a211c'
    },
    style: 'warm golden premium with light accents',
    promptSuffix: 'Golden hour aesthetic with vibrant lemon yellow (#F5D547) and light lemon (#F7E07A). Dark olive background (#1a211c), warm premium luxury design.'
  },
  'midnight-lemon': {
    name: 'Midnight Lemon',
    description: 'High contrast dark design with vibrant yellow',
    colors: {
      primary: '#F5D547',
      secondary: '#0f1410',
      tertiary: '#4A7C4E',
      background: '#0f1410'
    },
    style: 'high contrast dark with vibrant yellow accents',
    promptSuffix: 'High contrast midnight design with vibrant lemon yellow (#F5D547) on ultra-dark background (#0f1410). Bold, striking, premium modern aesthetic.'
  }
};

/**
 * Get prompt for specific use case
 */
function getUseCasePrompt(useCase, content) {
  const { colors, typography } = RECIPE_LABS_BRAND;

  const useCases = {
    logo: `Generate Recipe Labs logo: Stylized "R" with gradient from ${colors.primary.lemon} to ${colors.primary.forest}, dark background ${colors.backgrounds.primary}, modern geometric design, premium aesthetic. ${content || ''}`,

    social: `Create social media graphic for Recipe Labs: Brand colors (${colors.primary.lemon}, ${colors.primary.lemonDark}, ${colors.primary.forest}), dark background ${colors.backgrounds.primary}, bold ${typography.display.family} headline, ${typography.body.family} body text, premium attention-grabbing design. ${content || ''}`,

    marketing: `Design marketing asset for Recipe Labs: Primary colors lemon yellow (${colors.primary.lemon}) and forest green (${colors.primary.forest}), dark mode aesthetic, premium brand identity, modern professional design. ${content || ''}`,

    presentation: `Create presentation slide for Recipe Labs: Dark background ${colors.backgrounds.primary}, ${typography.display.family} headings in white, ${colors.primary.lemon} accent highlights, professional enterprise design. ${content || ''}`,

    icon: `Design icon for Recipe Labs: Gradient from ${colors.primary.lemon} to ${colors.primary.forest}, minimalist geometric style, dark background optional, premium quality. ${content || ''}`,

    banner: `Create banner for Recipe Labs: Full brand gradient (${colors.primary.lemon} → ${colors.primary.lemonDark} → ${colors.primary.forest}), dark background ${colors.backgrounds.primary}, bold ${typography.display.family} text, premium luxury aesthetic. ${content || ''}`
  };

  return useCases[useCase] || generateBrandPrompt(content, useCase);
}

/**
 * Validation function to check brand compliance
 */
function validateBrandCompliance(prompt) {
  const { colors } = RECIPE_LABS_BRAND;
  const issues = [];

  // Check for white/light background mentions
  if (/white\s+background|light\s+background|#fff|#ffffff.*background/i.test(prompt)) {
    issues.push('Warning: White/light backgrounds are not brand-compliant. Use dark backgrounds (#0f1410, #141a16).');
  }

  // Check for non-brand colors
  const nonBrandColors = /#(?![Ff]5[Dd]547|[Dd]4[Bb]83[Aa]|4[Aa]7[Cc]4[Ee]|[Ff]7[Ee]07[Aa]|9[Aa][Aa]590|6[Bb]8[Ee]6[Bb]|0[Ff]1410|141[Aa]16|1[Aa]211[Cc]|[Ff]{6}|[Aa]8[Bb]4[Aa]4|5[Aa]685[Aa])[0-9A-Fa-f]{6}/g;
  const matches = prompt.match(nonBrandColors);
  if (matches && matches.length > 0) {
    issues.push(`Warning: Non-brand colors detected: ${matches.join(', ')}. Use official brand colors only.`);
  }

  return {
    compliant: issues.length === 0,
    issues
  };
}

module.exports = {
  RECIPE_LABS_BRAND,
  BRAND_PRESETS,
  generateBrandPrompt,
  getUseCasePrompt,
  validateBrandCompliance
};
