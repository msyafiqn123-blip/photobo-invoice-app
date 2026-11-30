import React, { useState } from 'react';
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
} from 'lucide-react';
import { formatDateIndo } from '../utils/formatters';
import { loadInvoices, loadSettings } from '../services/storage';

const EventSmartLinkView = () => {
  const [copiedIndex, setCopiedIndex] = useState(null);

  // Parse event code from URL (?event=INV... or ?linktree=...)
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const eventQuery = searchParams.get('event') || searchParams.get('linktree') || '';

  const settings = loadSettings();
  const invoices = typeof window !== 'undefined' ? (JSON.parse(localStorage.getItem('photobo_invoices_v4') || localStorage.getItem('photobo_invoices') || '[]')) : [];

  // Find invoice matching the query
  const cleanQ = eventQuery.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const matchedInvoice = invoices.find((inv) => {
    const codeClean = (inv.invoiceCode || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const idClean = (inv.id || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const nameClean = (inv.client?.name || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    return (cleanQ && (codeClean.includes(cleanQ) || idClean.includes(cleanQ) || nameClean.includes(cleanQ)));
  }) || invoices[0];

  const clientName = matchedInvoice?.client?.name || 'Tamu Undangan';
  const eventDate = matchedInvoice?.event?.date ? formatDateIndo(matchedInvoice.event.date) : 'Hari Ini';
  const location = matchedInvoice?.client?.location || 'Purwakarta';
  const defaultEventTitle = matchedInvoice?.eventLinktree?.title || `THE SPECIAL EVENT OF ${clientName}`;

  const driveUrl = matchedInvoice?.eventLinktree?.driveUrl || 'https://drive.google.com';
  const orderUrl = matchedInvoice?.eventLinktree?.orderUrl || 'https://photobo.pics/?order=1';
  const instagramUrl = matchedInvoice?.eventLinktree?.instagramUrl || `https://instagram.com/${(settings?.instagram || '@Photobo_Studio').replace('@', '')}`;

  const treeLinks = [
    {
      id: 'tree-drive',
      title: 'Download Foto & Video Acara',
      subtitle: 'Akses seluruh softfile foto, video & GIF hasil cetak photobooth hari ini',
      url: driveUrl,
      icon: FolderDown,
      color: 'from-amber-500 to-amber-600',
      badge: 'Drive Softfile',
    },
    {
      id: 'tree-order',
      title: 'Price List & Booking Photobooth',
      subtitle: 'Tertarik sewa photobooth untuk acara Anda berikutnya? Lihat paket & promo',
      url: orderUrl,
      icon: Sparkles,
      color: 'from-rose-500 to-pink-600',
      badge: 'Promo Booking',
    },
    {
      id: 'tree-social',
      title: 'Instagram & Kirim Ucapan',
      subtitle: 'Ikuti update karya terbaru @Photobo_Studio & kirim ucapan ke tuan rumah',
      url: instagramUrl,
      icon: Instagram,
      color: 'from-purple-500 to-indigo-600',
      badge: 'Instagram Studio',
    },
  ];

  const handleCopy = (url, index, e) => {
    e.preventDefault();
    e.stopPropagation();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2500);
    }
  };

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
              {defaultEventTitle}
            </h1>
            <div className="flex items-center justify-center gap-3 text-xs text-stone-300 font-medium mt-2 flex-wrap">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-amber-400" />
                {eventDate}
              </span>
              <span className="text-stone-600">•</span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                {location}
              </span>
            </div>
          </div>
        </div>

        {/* 3 Tree Links (Pohon Link Event) */}
        <div className="space-y-3.5 pt-2">
          {treeLinks.map((link, idx) => {
            const Icon = link.icon;
            const isCopied = copiedIndex === idx;

            return (
              <div
                key={link.id}
                className="group relative rounded-2xl bg-white hover:bg-amber-50/90 text-stone-900 border border-transparent hover:border-amber-500/60 shadow-[0_4px_20px_rgba(0,0,0,0.3)] transition-all duration-200 transform hover:-translate-y-0.5 active:scale-[0.99] overflow-hidden"
              >
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3.5 p-4 sm:p-4.5 pr-14"
                >
                  <div
                    className={`w-12 h-12 rounded-xl bg-gradient-to-br ${link.color} text-white flex items-center justify-center shrink-0 shadow-md`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>

                  <div className="flex-1 text-left">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black tracking-wider uppercase px-2 py-0.5 rounded bg-stone-100 text-stone-700 font-mono">
                        {link.badge}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-black text-stone-900 group-hover:text-amber-800 transition-colors mt-0.5">
                      {link.title}
                    </h3>
                    <p className="text-[11px] text-stone-600 font-medium leading-snug line-clamp-1 mt-0.5">
                      {link.subtitle}
                    </p>
                  </div>
                </a>

                {/* Copy Link Button on the right (like smartlink) */}
                <button
                  type="button"
                  onClick={(e) => handleCopy(link.url, idx, e)}
                  title="Salin tautan"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-stone-400 hover:text-amber-600 hover:bg-amber-100/70 transition"
                >
                  {isCopied ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Customer Assistance Box */}
        <div className="bg-stone-900/80 border border-stone-800 rounded-2xl p-4 text-center space-y-2">
          <p className="text-xs text-stone-400">
            Ada kendala mengunduh foto atau ingin info kustomisasi cetak?
          </p>
          <a
            href={`https://wa.me/62${(settings?.whatsapp || '08111332931').replace(/\D/g, '').replace(/^0/, '')}?text=${encodeURIComponent(`Halo Photobo Studio, saya tamu di acara ${defaultEventTitle}. Ingin tanya seputar hasil foto.`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition shadow-md"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Chat Admin Stand Photobooth</span>
          </a>
        </div>
      </div>

      {/* Footer Branding */}
      <footer className="w-full pt-8 pb-3 text-center text-xs space-y-1 text-stone-500">
        <p className="font-bold text-stone-400">
          PHOTOBO STUDIO • PHOTOBOOTH SPECIALIST
        </p>
        <p className="text-[11px] text-stone-600">
          SmartLink Event Portal • Hak Cipta Dilindungi © {new Date().getFullYear()}
        </p>
      </footer>
    </div>
  );
};

export default EventSmartLinkView;
