import React, { useState, useEffect } from 'react';
import {
  FolderDown,
  Sparkles,
  Instagram,
  Copy,
  Check,
  ExternalLink,
  Camera,
  Calendar,
  MapPin,
  ShieldCheck,
  MessageCircle,
  Link as LinkIcon,
  Globe,
  Share2,
} from 'lucide-react';
import { formatDateIndo } from '../utils/formatters';
import { loadInvoices, loadSettings, INITIAL_SAMPLE_INVOICES } from '../services/storage';
import {
  decodeEventLinktreePayload,
  getDefaultSlugForInvoice,
  resolveEventLinktreeData,
} from '../utils/linktree';

const getLinkIcon = (url = '', title = '') => {
  const combined = (url + ' ' + title).toLowerCase();
  if (combined.includes('drive.google') || combined.includes('foto') || combined.includes('video') || combined.includes('softfile')) {
    return { icon: FolderDown, color: 'from-amber-500 to-amber-600', badge: 'Drive Softfile' };
  }
  if (combined.includes('order') || combined.includes('pricelist') || combined.includes('booking') || combined.includes('paket')) {
    return { icon: Sparkles, color: 'from-rose-500 to-pink-600', badge: 'Promo Booking' };
  }
  if (combined.includes('instagram') || combined.includes('medsos') || combined.includes('sosial')) {
    return { icon: Instagram, color: 'from-purple-500 to-indigo-600', badge: 'Instagram Studio' };
  }
  return { icon: Globe, color: 'from-blue-500 to-cyan-600', badge: 'Tautan Event' };
};

const EventSmartLinkView = () => {
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [invoices, setInvoices] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const local =
          localStorage.getItem('photobo_invoices_v5') ||
          localStorage.getItem('photobo_invoices_v4') ||
          localStorage.getItem('photobo_invoices');
        if (local) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return INITIAL_SAMPLE_INVOICES;
  });

  useEffect(() => {
    loadInvoices().then((list) => {
      if (Array.isArray(list) && list.length > 0) {
        setInvoices(list);
      }
    });
  }, []);

  // Parse custom slug or query from URL (e.g. /NovaYogi?t=..., /event/NovaYogi, ?event=NovaYogi)
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();

  const pathSegments = pathname.replace(/^\/+|\/+$/g, '').split('/');
  const pathSlug = pathSegments[0] === 'event' && pathSegments[1] ? pathSegments[1] : pathSegments[0] !== 'event' ? pathSegments[0] : '';
  const querySlug = searchParams.get('event') || searchParams.get('linktree') || '';
  const activeSlug = (pathSlug || querySlug || '').trim();
  const encodedTreeParam = searchParams.get('t') || '';

  const settings = loadSettings();

  // 1. Prioritize self-contained cross-device payload (?t=...) so any guest phone works 100%
  const sharedPayload = decodeEventLinktreePayload(encodedTreeParam);

  // 2. Otherwise find matching invoice in local/cloud storage by exact slug, name, code, or id
  const cleanQ = activeSlug.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const findMatchingInvoice = () => {
    if (!cleanQ) return invoices[0] || null;

    // Exact slug match (including generated default slug for each invoice)
    const bySlug = invoices.find((inv) => {
      const slugClean = getDefaultSlugForInvoice(inv).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      return slugClean && slugClean === cleanQ;
    });
    if (bySlug) return bySlug;

    // Exact client name, invoiceCode, or id match
    const byExact = invoices.find((inv) => {
      const codeClean = (inv.invoiceCode || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      const idClean = (inv.id || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      const nameClean = (inv.client?.name || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      return (
        (nameClean && nameClean === cleanQ) ||
        (codeClean && codeClean === cleanQ) ||
        (idClean && idClean === cleanQ)
      );
    });
    if (byExact) return byExact;

    // Partial match only when query and name are meaningful (>= 3 chars)
    if (cleanQ.length >= 3) {
      return (
        invoices.find((inv) => {
          const codeClean = (inv.invoiceCode || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
          const nameClean = (inv.client?.name || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
          return (
            (nameClean.length >= 3 && (nameClean.includes(cleanQ) || cleanQ.includes(nameClean))) ||
            (codeClean.length >= 3 && codeClean.includes(cleanQ))
          );
        }) || null
      );
    }

    return null;
  };

  const matchedInvoice = sharedPayload ? null : findMatchingInvoice();

  // If a specific slug was requested but not found on this device and no ?t= payload was provided
  if (!sharedPayload && cleanQ && !matchedInvoice) {
    return (
      <div className="min-h-screen bg-[#0C121E] text-stone-100 font-mulish py-12 px-4 flex flex-col justify-center items-center text-center">
        <div className="max-w-md w-full bg-stone-900/90 border border-stone-800 rounded-3xl p-6 space-y-4 shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400">
            <LinkIcon className="w-7 h-7" />
          </div>
          <h1 className="text-lg font-black text-white">Portal Acara Tidak Ditemukan</h1>
          <p className="text-xs text-stone-400 leading-relaxed">
            Tautan Pohon Link <span className="font-mono text-amber-300">/{activeSlug}</span> belum tersimpan di perangkat ini atau link yang dibagikan belum lengkap.
            Silakan minta ulang link resmi / QR Code Pohon Link dari admin Photobo Studio.
          </p>
          <a
            href="/?order=1"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs transition"
          >
            <span>Pesan Photobooth / Hubungi Studio</span>
          </a>
        </div>
      </div>
    );
  }

  const resolvedData = sharedPayload || resolveEventLinktreeData(matchedInvoice, null, settings);
  const clientName = resolvedData.clientName || 'KLIEN';
  const portalTitle = resolvedData.title;
  const portalSubtitle = resolvedData.subtitle;
  const welcomeText = resolvedData.welcomeText;
  const treeLinks = resolvedData.links || [];

  const handleCopy = (url, index, e) => {
    e.preventDefault();
    e.stopPropagation();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2500);
    }
  };

  const csWhatsappNumber = (settings?.whatsapp || '08111332931').replace(/\D/g, '');
  const waTarget = csWhatsappNumber.startsWith('0') ? '62' + csWhatsappNumber.slice(1) : csWhatsappNumber;
  const waHelpUrl = `https://wa.me/${waTarget}?text=${encodeURIComponent(`Halo Photobo Studio, saya tamu dari acara ${clientName}. Ingin bertanya perihal foto photobooth.`)}`;

  return (
    <div className="min-h-screen bg-[#0C121E] text-stone-100 font-mulish py-8 px-4 flex flex-col justify-between selection:bg-amber-500 selection:text-black">
      <div className="max-w-md mx-auto w-full space-y-6">
        {/* Profile Card Header */}
        <div className="text-center space-y-3">
          <div className="relative inline-block">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-b from-stone-900 to-stone-950 p-1.5 border-2 border-amber-500/60 shadow-[0_0_30px_rgba(245,158,11,0.25)] mx-auto flex items-center justify-center">
              <img
                src="/photobo_logo_white.png"
                alt="Photobo Studio"
                className="w-full h-full object-contain p-2"
              />
            </div>
            <div className="absolute -bottom-1.5 -right-1 bg-amber-500 text-stone-950 p-1.5 rounded-full shadow-lg">
              <Camera className="w-3.5 h-3.5" />
            </div>
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/30 mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Portal Event Photobooth</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black uppercase tracking-wide text-white drop-shadow-md">
              {portalTitle}
            </h1>
            <div className="flex items-center justify-center gap-3 text-xs text-stone-300 font-medium mt-2 flex-wrap">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-amber-400" />
                {portalSubtitle}
              </span>
            </div>
            {welcomeText && (
              <p className="text-xs text-stone-400 mt-2.5 max-w-sm mx-auto leading-relaxed">
                {welcomeText}
              </p>
            )}
          </div>
        </div>

        {/* Tree Links List (Customized by Admin) */}
        <div className="space-y-3 pt-1">
          {treeLinks.map((link, idx) => {
            const visual = getLinkIcon(link.url, link.title);
            const Icon = visual.icon;
            const isCopied = copiedIndex === idx;

            return (
              <a
                key={link.id || idx}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative block bg-stone-900/90 hover:bg-stone-850 border border-stone-800 hover:border-amber-500/60 rounded-2xl p-4 transition-all duration-300 transform hover:-translate-y-1 hover:shadow-xl hover:shadow-amber-950/20 active:scale-[0.99]"
              >
                <div className="flex items-start gap-3.5">
                  {/* Left Gradient Icon */}
                  <div
                    className={`w-11 h-11 rounded-xl bg-gradient-to-br ${visual.color} flex items-center justify-center text-white shadow-md flex-shrink-0 group-hover:scale-105 transition-transform duration-300`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  {/* Middle Content */}
                  <div className="flex-1 min-w-0 pr-1">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <h3 className="text-sm font-black text-stone-100 group-hover:text-amber-300 transition-colors truncate">
                        {link.title}
                      </h3>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-stone-800 text-stone-300 border border-stone-700/60">
                        {link.badge || visual.badge}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-stone-400 leading-snug line-clamp-2">
                      {link.subtitle}
                    </p>
                  </div>

                  {/* Right Actions: Copy & Arrow */}
                  <div className="flex items-center gap-1.5 flex-shrink-0 pt-0.5">
                    <button
                      type="button"
                      onClick={(e) => handleCopy(link.url, idx, e)}
                      className="p-2 rounded-lg bg-stone-800/80 hover:bg-stone-700 text-stone-400 hover:text-stone-100 transition"
                      title="Salin tautan"
                    >
                      {isCopied ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                    <div className="p-2 text-stone-500 group-hover:text-amber-400 transition-transform group-hover:translate-x-0.5">
                      <ExternalLink className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </a>
            );
          })}
        </div>

        {/* WhatsApp CS Help Button */}
        <div className="pt-2">
          <a
            href={waHelpUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 hover:text-emerald-200 text-xs font-bold transition shadow-sm"
          >
            <MessageCircle className="w-4 h-4 text-emerald-400" />
            <span>Butuh Bantuan Operator Photobooth? Chat WhatsApp</span>
          </a>
        </div>
      </div>

      {/* Footer Branding */}
      <footer className="mt-8 text-center text-[11px] text-stone-500 space-y-1">
        <p>
          Layanan Resmi Photobooth Specialist • Purwakarta & Sekitarnya
        </p>
        <p className="font-mono text-[10px] text-stone-600">
          Powered by <strong className="text-amber-500/80">Photobo Studio</strong> (photobo.pics)
        </p>
      </footer>
    </div>
  );
};

export default EventSmartLinkView;
