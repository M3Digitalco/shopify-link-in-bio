import raw from '@config/site.json';

export type LinkStyle = 'primary' | 'default';

export interface SiteLink {
  id: string;
  label: string;
  sublabel?: string;
  href: string;
  icon?: string;
  style?: LinkStyle;
}

export interface BrandColors {
  brand: string;
  accent: string;
  surface: string;
  elevated: string;
  ink: string;
  muted: string;
  /** Hairline/border colour, used at low alpha. Defaults to `ink`. */
  line?: string;
  /** Text drawn on top of `brand`. Defaults to white. */
  onbrand?: string;
}

/** A typeface the page loads. `localWoff2`/`localWoff` self-host a file you
 *  hold a licence for; `googleHref` pulls a free face from Google Fonts.
 *  Set neither and the stack alone is used, which always renders. */
export interface BrandFont {
  family: string;
  /** Fallbacks, used verbatim after `family`. */
  stack: string;
  localWoff2?: string | null;
  localWoff?: string | null;
  googleHref?: string | null;
}

export interface BrandFonts {
  display: BrandFont;
  body: BrandFont;
}

export interface SiteConfig {
  brand: {
    name: string;
    tagline: string;
    logo?: string;
    domain?: string;
    colors: BrandColors;
    background?: 'aurora' | 'mesh' | 'none';
    /** Typefaces. Omit to fall back to the defaults in globals.css, which
     *  depend on no font file and so are safe to redistribute. */
    fonts?: BrandFonts;
    /** BCP-47 tag used to format prices. Fixed here rather than read from the
     *  browser so the server and client render the same string. */
    locale?: string;
    /** Currency for the public /products.json fallback, which returns bare
     *  price strings with no currency code. Ignored by the Storefront API. */
    currencyCode?: string;
  };
  utm: { enabled: boolean; source: string; medium: string; campaign: string };
  offer: { enabled: boolean; label: string; code?: string | null; endsAt?: string | null };
  links: SiteLink[];
  collections: { id: string; label: string; handle: string | null }[];
  carousel: { collectionHandle: string | null; limit: number };
  bundle: {
    enabled: boolean;
    title: string;
    slots: number;
    collectionHandle: string | null;
    discount: { code: string; percentOff: number };
  };
  quiz: {
    enabled: boolean;
    title: string;
    questions: {
      id: string;
      prompt: string;
      /** Relative influence of this question on the result (default 1). Later,
       *  more specific questions usually deserve more than an opening one. */
      weight?: number;
      /** Each option may steer by Shopify `tags`, by explicit product
       *  `handles`, or both. Handles are the reliable route on stores whose
       *  products are not tagged. */
      options: { label: string; tags?: string[]; handles?: string[] }[];
    }[];
  };
  email: {
    enabled: boolean;
    heading: string;
    subheading: string;
    cta: string;
    /** Public Klaviyo company id (the one their storefront already serves). */
    klaviyoCompanyId?: string;
    /** Discount revealed on successful signup; must exist in Shopify. */
    discountCode?: string;
  };
  socials: { label: string; href: string }[];
  footer: { credit: string; creditHref?: string };
  /** Every interface string, so wording is a content decision rather than a
   *  code change. `{n}`, `{slots}`, `{percent}` and `{code}` are substituted. */
  copy: {
    shopHeading: string;
    productCount: string;
    chooseOptions: string;
    soldOut: string;
    catalogueUnavailable: string;
    sheet: { options: string; quantity: string; addToCart: string; soldOut: string };
    cart: {
      miniLabel: string;
      title: string;
      close: string;
      empty: string;
      total: string;
      shippingNote: string;
      checkout: string;
      secureNote: string;
      discountApplied: string;
    };
    bundle: {
      intro: string;
      introNoDiscount: string;
      pickAny: string;
      save: string;
      picked: string;
      pickMore: string;
      add: string;
    };
    quiz: {
      done: string;
      match: string;
      addToCart: string;
      restart: string;
      noMatch: string;
    };
    email: { success: string; successNoCode: string; placeholder: string; codeNote?: string };
  };
}

/** Fills `{token}` placeholders in a copy string. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key) =>
    key in values ? String(values[key]) : whole
  );
}

/**
 * Minimal runtime validation. Throws at build/boot time with a readable message
 * rather than rendering a half-broken storefront.
 */
function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`[site.json] ${msg}`);
}

function validate(c: SiteConfig): SiteConfig {
  assert(c.brand?.name, 'brand.name is required');
  assert(c.brand?.colors, 'brand.colors is required');
  const required = ['brand', 'accent', 'surface', 'elevated', 'ink', 'muted'] as const;
  for (const key of [...required, 'line', 'onbrand'] as const) {
    const v = c.brand.colors[key];
    if (v === undefined && !(required as readonly string[]).includes(key)) continue;
    assert(
      typeof v === 'string' && /^\d{1,3} \d{1,3} \d{1,3}$/.test(v),
      `brand.colors.${key} must be "R G B" (space separated 0-255), got ${JSON.stringify(v)}`
    );
  }
  assert(c.copy?.cart && c.copy?.bundle, 'copy block is required');
  assert(Array.isArray(c.links), 'links must be an array');
  c.links.forEach((l, i) => {
    assert(l.id && l.label && l.href, `links[${i}] needs id, label and href`);
  });
  if (c.bundle?.enabled) {
    assert(c.bundle.slots >= 2, 'bundle.slots must be >= 2');
    assert(c.bundle.discount?.code, 'bundle.discount.code is required when bundle is enabled');
  }
  if (c.quiz?.enabled) {
    assert(c.quiz.questions?.length > 0, 'quiz.questions must not be empty when quiz is enabled');
  }
  return c;
}

export const siteConfig: SiteConfig = validate(raw as unknown as SiteConfig);

/** CSS custom properties derived from brand colours, applied on <html>. */
export function brandCssVars(c: SiteConfig = siteConfig): Record<string, string> {
  return {
    '--brand': c.brand.colors.brand,
    '--accent': c.brand.colors.accent,
    '--surface': c.brand.colors.surface,
    '--elevated': c.brand.colors.elevated,
    '--ink': c.brand.colors.ink,
    '--muted': c.brand.colors.muted,
    '--line': c.brand.colors.line ?? c.brand.colors.ink,
    '--onbrand': c.brand.colors.onbrand ?? '255 255 255',
    ...fontVars(c),
  };
}

function fontVars(c: SiteConfig): Record<string, string> {
  const f = c.brand.fonts;
  if (!f) return {};
  return {
    '--font-display': `'${f.display.family}', ${f.display.stack}`,
    '--font-body': `'${f.body.family}', ${f.body.stack}`,
  };
}

/** The `@font-face` rules for any self-hosted faces, or '' when there are
 *  none. Kept here so a pack that ships no font files renders unchanged. */
export function fontFaceCss(c: SiteConfig = siteConfig): string {
  const faces = [c.brand.fonts?.display, c.brand.fonts?.body].filter(Boolean) as BrandFont[];
  return faces
    .filter((f) => f.localWoff2 || f.localWoff)
    .map((f) => {
      const src = [
        f.localWoff2 && `url('${f.localWoff2}') format('woff2')`,
        f.localWoff && `url('${f.localWoff}') format('woff')`,
      ]
        .filter(Boolean)
        .join(', ');
      return `@font-face{font-family:'${f.family}';src:${src};font-weight:400;font-style:normal;font-display:swap;}`;
    })
    .join('');
}

/** Every stylesheet the fonts need, plus the woff2 worth preloading. */
export function fontLinks(c: SiteConfig = siteConfig) {
  const f = c.brand.fonts;
  const hrefs = [f?.display.googleHref, f?.body.googleHref].filter(Boolean) as string[];
  return { hrefs, preload: f?.display.localWoff2 ?? null };
}
