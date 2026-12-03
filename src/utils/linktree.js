import { formatDateIndo } from './formatters';
import { encodeBase64Url, decodeBase64Url } from './qrcode';

/**
 * Generates a clean, URL-safe CamelCase slug for an invoice's Pohon Link.
 */
export const getDefaultSlugForInvoice = (invoice) => {
  if (!invoice) return 'event';
  const customSlug = (invoice.eventLinktree?.slug || '').replace(/[^a-zA-Z0-9\-_]/g, '');
  if (customSlug) return customSlug;

  const clientName = invoice.client?.name || '';
  const nameSlug = clientName
    .split(/[\/\s\-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('')
    .replace(/[^a-zA-Z0-9]/g, '');

  if (nameSlug) return nameSlug;

  const codeSlug = (invoice.invoiceCode || '').replace(/[^a-zA-Z0-9]/g, '');
  return codeSlug || `event-${invoice.sequenceNumber || '01'}`;
};

/**
 * Builds default Pohon Link items for an invoice when no custom links are saved yet.
 */
export const getDefaultTreeLinks = (existingTree = {}, settings = {}) => {
  const igHandle = (settings?.instagram || '@Photobo_Studio').replace('@', '');
  const driveUrl = existingTree.driveUrl || 'https://drive.google.com';
  const orderUrl = existingTree.orderUrl || 'https://photobo.pics/?order=1';
  const instagramUrl = existingTree.instagramUrl || `https://instagram.com/${igHandle}`;

  return [
    {
      id: 'link-1',
      title: 'Download Foto & Video Acara',
      subtitle: 'Akses seluruh softfile foto, video & GIF hasil cetak photobooth hari ini',
      url: driveUrl,
      badge: 'Google Drive',
      iconType: 'drive',
    },
    {
      id: 'link-2',
      title: 'Price List & Booking Photobooth',
      subtitle: 'Tertarik sewa photobooth untuk acara Anda berikutnya? Lihat paket & promo',
      url: orderUrl,
      badge: 'Promo Booking',
      iconType: 'order',
    },
    {
      id: 'link-3',
      title: 'Instagram & Kirim Ucapan',
      subtitle: `Ikuti karya terbaru @${igHandle} & berikan ulasan terbaik Anda`,
      url: instagramUrl,
      badge: 'Instagram',
      iconType: 'instagram',
    },
  ];
};

/**
 * Resolves complete normalized Pohon Link metadata for a given invoice.
 */
export const resolveEventLinktreeData = (invoice, customTree = null, settings = {}) => {
  const tree = customTree || invoice?.eventLinktree || {};
  const clientName = invoice?.client?.name || 'KLIEN';
  const eventDateStr = invoice?.event?.date ? formatDateIndo(invoice.event.date) : 'Tanggal Acara';
  const venueStr = invoice?.client?.location || 'Purwakarta';

  const slug = (tree.slug || getDefaultSlugForInvoice(invoice)).replace(/[^a-zA-Z0-9\-_]/g, '') || 'event';
  const title = tree.title || `THE SPECIAL EVENT OF ${clientName.toUpperCase()}`;
  const subtitle = tree.subtitle || `${eventDateStr} • ${venueStr}`;
  const welcomeText =
    tree.welcomeText ||
    'Selamat datang di Photobooth! Silakan akses tautan foto dan informasi di bawah ini:';

  const links =
    Array.isArray(tree.links) && tree.links.length > 0
      ? tree.links
      : getDefaultTreeLinks(tree, settings);

  return {
    slug,
    clientName,
    invoiceCode: invoice?.invoiceCode || '',
    title,
    subtitle,
    welcomeText,
    links,
  };
};

/**
 * Encodes Pohon Link payload into a compact base64url string for cross-device sharing.
 */
export const encodeEventLinktreePayload = (data) => {
  const compact = {
    s: data.slug,
    n: data.clientName,
    ic: data.invoiceCode,
    t: data.title,
    st: data.subtitle,
    w: data.welcomeText,
    lk: (data.links || []).map((l) => ({
      t: l.title || '',
      st: l.subtitle || '',
      u: l.url || '',
      b: l.badge || '',
    })),
  };

  return encodeBase64Url(JSON.stringify(compact));
};

/**
 * Decodes Pohon Link payload from URL query param (?t=...).
 */
export const decodeEventLinktreePayload = (encoded) => {
  if (!encoded) return null;
  try {
    const jsonStr = decodeBase64Url(encoded);
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== 'object') return null;

    return {
      slug: parsed.s || '',
      clientName: parsed.n || 'KLIEN',
      invoiceCode: parsed.ic || '',
      title: parsed.t || '',
      subtitle: parsed.st || '',
      welcomeText: parsed.w || '',
      links: Array.isArray(parsed.lk)
        ? parsed.lk.map((l, idx) => ({
            id: `shared-link-${idx}`,
            title: l.t || '',
            subtitle: l.st || '',
            url: l.u || 'https://',
            badge: l.b || '',
          }))
        : [],
    };
  } catch (err) {
    console.warn('Failed to decode event linktree payload:', err);
    return null;
  }
};

/**
 * Builds the unique shareable URL for a specific bride/groom invoice.
 * Includes `?t=...` so guests on ANY phone see that specific couple's Pohon Link.
 */
export const getEventShareUrl = (
  invoice,
  customTree = null,
  settings = {},
  origin = 'https://photobo.pics'
) => {
  const resolved = resolveEventLinktreeData(invoice, customTree, settings);
  const payload = encodeEventLinktreePayload(resolved);
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}/${resolved.slug}?t=${payload}`;
};
