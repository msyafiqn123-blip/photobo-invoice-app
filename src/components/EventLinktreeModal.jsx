import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Share2,
  ExternalLink,
  Copy,
  Check,
  Plus,
  Trash2,
  Link,
  Save,
  QrCode,
  Download,
} from 'lucide-react';
import { formatDateIndo } from '../utils/formatters';
import {
  getDefaultSlugForInvoice,
  getDefaultTreeLinks,
  getEventShareUrl,
} from '../utils/linktree';

const EventLinktreeModal = ({ isOpen, onClose, invoice, onSave, settings }) => {
  const [slug, setSlug] = useState('');
  const [portalTitle, setPortalTitle] = useState('');
  const [portalSubtitle, setPortalSubtitle] = useState('');
  const [welcomeText, setWelcomeText] = useState('');
  const [links, setLinks] = useState([]);
  const [isCopied, setIsCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (invoice && isOpen) {
      const clientName = invoice.client?.name || '';
      const defaultSlug = getDefaultSlugForInvoice(invoice);
      const existingTree = invoice.eventLinktree || {};

      setSlug(existingTree.slug || defaultSlug);
      setPortalTitle(
        existingTree.title || `THE SPECIAL EVENT OF ${clientName.toUpperCase() || 'KLIEN'}`
      );

      const eventDateStr = invoice.event?.date ? formatDateIndo(invoice.event.date) : 'Tanggal Acara';
      const venueStr = invoice.client?.location || 'Purwakarta';
      setPortalSubtitle(existingTree.subtitle || `${eventDateStr} • ${venueStr}`);

      setWelcomeText(
        existingTree.welcomeText ||
          'Selamat datang di Photobooth! Silakan akses tautan foto dan informasi di bawah ini:'
      );

      if (Array.isArray(existingTree.links) && existingTree.links.length > 0) {
        setLinks(existingTree.links);
      } else {
        setLinks(getDefaultTreeLinks(existingTree, settings));
      }
    }
  }, [invoice, isOpen, settings]);

  const currentSlug = (slug || 'event').replace(/[^a-zA-Z0-9\-_]/g, '') || 'event';
  const currentDraftTree = {
    slug: currentSlug,
    title: portalTitle,
    subtitle: portalSubtitle,
    welcomeText,
    links,
  };
  const publicShareUrl = invoice
    ? getEventShareUrl(invoice, currentDraftTree, settings, 'https://photobo.pics')
    : `https://photobo.pics/${currentSlug}`;
  const previewShareUrl =
    typeof window !== 'undefined' && invoice
      ? getEventShareUrl(invoice, currentDraftTree, settings, window.location.origin)
      : publicShareUrl;

  useEffect(() => {
    if (!isOpen || !invoice) return;
    let active = true;
    QRCode.toDataURL(publicShareUrl, {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#111111', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, invoice, publicShareUrl]);

  if (!isOpen || !invoice) return null;

  const handleCopyLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(publicShareUrl);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `QR-PohonLink-${currentSlug}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleLinkChange = (index, field, value) => {
    const updated = [...links];
    updated[index] = { ...updated[index], [field]: value };
    setLinks(updated);
  };

  const handleAddLink = () => {
    const newIdx = links.length + 1;
    setLinks([
      ...links,
      {
        id: `link-${Date.now()}`,
        title: `Pohon Link ${newIdx}`,
        subtitle: 'Keterangan menu atau tautan tambahan...',
        url: 'https://',
        badge: 'Link Khusus',
        iconType: 'custom',
      },
    ]);
  };

  const handleRemoveLink = (index) => {
    if (links.length <= 1) return;
    setLinks(links.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    const updatedData = {
      ...(invoice.eventLinktree || {}),
      slug: currentSlug,
      title: portalTitle,
      subtitle: portalSubtitle,
      welcomeText,
      links,
      driveUrl: links[0]?.url || '',
      orderUrl: links[1]?.url || 'https://photobo.pics/?order=1',
      instagramUrl: links[2]?.url || '',
      updatedAt: new Date().toISOString(),
    };

    onSave(updatedData);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/80 backdrop-blur-sm animate-fade-in font-mulish">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between bg-stone-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-100 flex items-center gap-2">
                <span>Pohon Link Tamu (SmartLink Hari H)</span>
              </h2>
              <p className="text-xs text-stone-400">
                Klien: <strong className="text-amber-300 font-semibold">{invoice.client?.name || 'KLIEN'}</strong> ({invoice.invoiceCode})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-stone-200 p-2 rounded-xl hover:bg-stone-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs text-stone-300">
          {/* 1. Custom Shortlink & QR Code Unik per Pengantin */}
          <div className="bg-stone-950 border border-amber-500/30 rounded-2xl p-4 space-y-3 shadow-md">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <Link className="w-3.5 h-3.5" />
                <span>Link & QR Unik Pengantin (Bisa Diakses di Semua HP)</span>
              </span>
              <span className="text-[10px] text-stone-500 font-mono">
                Untuk Dicetak di Akrilik Meja Stand
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <div className="flex-1 space-y-2.5">
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <div className="flex-1 flex items-center bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs focus-within:border-amber-500 shadow-inner">
                    <span className="text-stone-500 font-mono select-none font-bold">
                      photobo.pics/
                    </span>
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="NamaPengantin"
                      className="w-full bg-transparent text-amber-300 font-mono font-bold focus:outline-none pl-0.5 text-xs"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs transition transform active:scale-95 ${
                      isCopied
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                    }`}
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{isCopied ? 'Tersalin!' : 'Salin Link Tamu'}</span>
                  </button>

                  <a
                    href={previewShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 px-3 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl font-bold transition border border-stone-700"
                    title="Buka portal tamu di tab baru"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                    <span>Buka</span>
                  </a>
                </div>

                <p className="text-[10.5px] text-stone-400 leading-relaxed">
                  Link tamu menyertakan data khusus pengantin <strong className="text-stone-200">{invoice.client?.name || 'KLIEN'}</strong>, sehingga langsung tampil sesuai acaranya saat dibuka dari HP tamu mana pun.
                </p>
              </div>

              {/* QR Code Preview per Pengantin */}
              {qrDataUrl && (
                <div className="flex sm:flex-col items-center justify-between sm:justify-center gap-2 bg-stone-900/90 border border-stone-800 rounded-xl p-2.5 shrink-0">
                  <div className="bg-white p-1.5 rounded-lg">
                    <img
                      src={qrDataUrl}
                      alt={`QR ${currentSlug}`}
                      className="w-20 h-20 object-contain"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    className="flex items-center gap-1 px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-amber-300 rounded-lg text-[10px] font-bold border border-stone-700 transition"
                    title="Unduh gambar QR Code untuk dicetak"
                  >
                    <Download className="w-3 h-3" />
                    <span>Unduh QR</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 2. Kustomisasi Tampilan Header Portal Tamu */}
          <div className="bg-stone-950 border border-stone-800 rounded-2xl p-4 space-y-3">
            <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
              Header & Informasi Portal Acara
            </span>

            <div className="space-y-2.5">
              <div>
                <label className="text-[10px] text-stone-400 block mb-1 font-semibold">
                  Judul Tampilan Acara (Header Atas)
                </label>
                <input
                  type="text"
                  value={portalTitle}
                  onChange={(e) => setPortalTitle(e.target.value.toUpperCase())}
                  className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-100 font-bold focus:outline-none focus:border-amber-500 uppercase"
                  placeholder="THE SPECIAL EVENT OF NOVA & YOGI"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1 font-semibold">
                    Subjudul / Tanggal & Lokasi Acara
                  </label>
                  <input
                    type="text"
                    value={portalSubtitle}
                    onChange={(e) => setPortalSubtitle(e.target.value)}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                    placeholder="19 Desember 2026 • Bale dan Resto Panghegar"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1 font-semibold">
                    Teks Sambutan Tamu
                  </label>
                  <input
                    type="text"
                    value={welcomeText}
                    onChange={(e) => setWelcomeText(e.target.value)}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                    placeholder="Selamat datang di Photobooth! Silakan pilih menu:"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 3. Kustomisasi Seluruh Isi Pohon Link (Bisa dicustom penuh) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Daftar Seluruh Isi Pohon Link (Bisa Disesuaikan Bebas)
              </span>
              <button
                type="button"
                onClick={handleAddLink}
                className="text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-lg transition"
              >
                <Plus className="w-3 h-3" />
                <span>+ Tambah Pohon Link</span>
              </button>
            </div>

            <div className="space-y-3">
              {links.map((lnk, idx) => (
                <div
                  key={lnk.id || idx}
                  className="bg-stone-950 border border-stone-800 hover:border-stone-700 rounded-2xl p-3.5 space-y-2.5 transition shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-stone-800/80 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 font-mono font-bold text-[11px] flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="font-bold text-stone-200 text-xs">
                        Pohon Link #{idx + 1}
                      </span>
                    </div>

                    {links.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLink(idx)}
                        className="text-stone-500 hover:text-rose-400 p-1 rounded-lg transition"
                        title="Hapus pohon link ini"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-stone-400 block mb-0.5">
                        Judul Tombol
                      </label>
                      <input
                        type="text"
                        value={lnk.title || ''}
                        onChange={(e) => handleLinkChange(idx, 'title', e.target.value)}
                        className="w-full bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-stone-100 font-bold focus:outline-none focus:border-amber-500"
                        placeholder="Contoh: Download Foto & Video Acara"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-stone-400 block mb-0.5">
                        Keterangan / Subjudul Singkat
                      </label>
                      <input
                        type="text"
                        value={lnk.subtitle || ''}
                        onChange={(e) => handleLinkChange(idx, 'subtitle', e.target.value)}
                        className="w-full bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-stone-300 focus:outline-none focus:border-amber-500"
                        placeholder="Contoh: Akses seluruh softfile foto & video"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-stone-400 block mb-0.5">
                      URL Tautan Tujuan (Drive, Form, Web, Medsos, dll.)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={lnk.url || ''}
                        onChange={(e) => handleLinkChange(idx, 'url', e.target.value)}
                        className="flex-1 bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs font-mono text-amber-300 focus:outline-none focus:border-amber-500"
                        placeholder="https://drive.google.com/..."
                      />
                      {lnk.url && (
                        <a
                          href={lnk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-lg text-[10px] font-bold transition flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3 text-amber-400" />
                          <span>Test</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-stone-800 bg-stone-950/80 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-stone-400 hover:text-stone-200 hover:bg-stone-800 font-semibold transition"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold transition shadow-md shadow-amber-950/40 transform active:scale-95"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Perubahan Pohon Link</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default EventLinktreeModal;
