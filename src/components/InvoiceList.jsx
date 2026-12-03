import React, { useState } from 'react';
import {
  Search,
  FileText,
  MessageCircle,
  Download,
  Trash2,
  Calendar,
  Plus,
  TrendingUp,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  Share2,
  ExternalLink,
  Link2,
} from 'lucide-react';
import { formatDateIndo, formatRupiah } from '../utils/formatters';
import { getDefaultSlugForInvoice, getEventShareUrl } from '../utils/linktree';

const InvoiceList = ({
  invoices,
  activeInvoiceId,
  onSelectInvoice,
  onNewInvoice,
  onDeleteInvoice,
  onShareWhatsApp,
  onDownloadPdf,
  onOpenLinktree,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('ALL');

  const filteredInvoices = invoices.filter((inv) => {
    const matchesSearch =
      (inv.client?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inv.invoiceCode || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inv.client?.phone || '').includes(searchTerm);

    if (!matchesSearch) return false;
    if (filterType === 'ALL') return true;

    // Filter by progress status
    const remaining = Number(inv.summary?.remainingBalance);
    const paid = Number(inv.summary?.totalPaidSoFar);
    const isLunas = inv.docType === 'BUKTI_LUNAS' || remaining === 0;

    if (filterType === 'PROGRESS_LUNAS') return isLunas;
    if (filterType === 'PROGRESS_BERJALAN') return !isLunas && paid > 0;
    if (filterType === 'PROGRESS_DRAFT') return !isLunas && paid === 0;

    return inv.docType === filterType;
  });

  const getDocBadge = (type) => {
    switch (type) {
      case 'TAGIHAN_DP':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800">
            DRAFT DP
          </span>
        );
      case 'BUKTI_DP':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-950 text-blue-300 border border-blue-800">
            DP DITERIMA
          </span>
        );
      case 'TAGIHAN_TERMIN_2':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
            TAGIHAN KE-2
          </span>
        );
      case 'BUKTI_TERMIN_2':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950 text-cyan-200 border border-cyan-700">
            TERMIN 2 MASUK
          </span>
        );
      case 'TAGIHAN_PELUNASAN':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-orange-950 text-orange-300 border border-orange-800">
            TAGIHAN H-1
          </span>
        );
      case 'BUKTI_LUNAS':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
            LUNAS 100%
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 space-y-4 font-mulish">
      {/* Header & New Button */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-base font-bold text-stone-100 flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-500" />
            <span>Riwayat & Pelacakan Invoice Pelanggan</span>
          </h2>
          <p className="text-xs text-stone-400">
            Total {invoices.length} pelanggan/invoice terdaftar
          </p>
        </div>

        <button
          onClick={onNewInvoice}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl shadow-md transition transform active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Booking Baru</span>
        </button>
      </div>

      {/* Search & Filter */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-stone-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama klien, no invoice, atau WhatsApp..."
            className="w-full bg-stone-950 border border-stone-800 rounded-xl pl-9 pr-3 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200 focus:outline-none focus:border-amber-500 font-semibold"
          >
            <option value="ALL">Semua Invoice & Progress</option>
            <optgroup label="Berdasarkan Progress Pelunasan">
              <option value="PROGRESS_LUNAS">✓ Lunas 100%</option>
              <option value="PROGRESS_BERJALAN">⏳ Cicilan Berjalan (DP / Termin)</option>
              <option value="PROGRESS_DRAFT">○ Belum Bayar (Draft)</option>
            </optgroup>
            <optgroup label="Berdasarkan Jenis Dokumen">
              <option value="TAGIHAN_DP">Tagihan Booking Fee (DP)</option>
              <option value="BUKTI_DP">Bukti DP Diterima</option>
              <option value="TAGIHAN_TERMIN_2">Tagihan Pembayaran Ke-2</option>
              <option value="BUKTI_TERMIN_2">Bukti Pembayaran Ke-2</option>
              <option value="TAGIHAN_PELUNASAN">Tagihan Pelunasan (H-1)</option>
              <option value="BUKTI_LUNAS">Bukti Lunas</option>
            </optgroup>
          </select>
        </div>
      </div>

      {/* Invoice List Items */}
      <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
        {filteredInvoices.length === 0 ? (
          <div className="py-8 text-center text-xs text-stone-500 italic border border-dashed border-stone-800 rounded-xl">
            Tidak ada invoice yang sesuai pencarian.
          </div>
        ) : (
          filteredInvoices.map((inv) => {
            const isActive = inv.id === activeInvoiceId;
            const grandTotal = Number(inv.summary?.grandTotal) || 0;
            const totalPaid = Number(inv.summary?.totalPaidSoFar) || 0;
            const remaining = Number(inv.summary?.remainingBalance) || 0;
            const progress =
              typeof inv.summary?.progressPercent === 'number'
                ? inv.summary.progressPercent
                : grandTotal > 0
                ? Math.min(100, Math.round((totalPaid / grandTotal) * 100))
                : 0;
            const isLunas = inv.docType === 'BUKTI_LUNAS' || remaining === 0;

            const slug = getDefaultSlugForInvoice(inv);
            const shareOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://photobo.pics';
            const shareHref = getEventShareUrl(inv, inv.eventLinktree, {}, shareOrigin);

            return (
              <div
                key={inv.id}
                onClick={() => onSelectInvoice(inv)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                  isActive
                    ? 'bg-amber-950/20 border-amber-500/70 shadow-md shadow-amber-950/30 ring-1 ring-amber-500/50'
                    : 'bg-stone-950/70 border-stone-800 hover:border-stone-700 hover:bg-stone-950'
                }`}
              >
                {/* Left Info */}
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-black text-amber-300">
                      {inv.invoiceCode}
                    </span>
                    {getDocBadge(inv.docType)}
                    <span className="text-[10px] font-mono font-bold text-stone-400 bg-stone-900 px-2 py-0.5 rounded border border-stone-800">
                      {progress}%
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-black text-stone-100 uppercase tracking-wide">
                      {inv.client?.name || 'Klien Tanpa Nama'}
                    </span>
                    <span className="text-stone-600">•</span>
                    <span className="text-stone-400 font-mono text-[11px]">
                      {inv.client?.phone || '-'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-stone-400 flex-wrap">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-stone-500" />
                      Acara: {inv.event?.date ? formatDateIndo(inv.event.date) : '-'}
                    </span>
                    <span className="text-stone-600">|</span>
                    <span>{inv.event?.packageName || 'Photobooth'}</span>

                    {/* Direct clickable shortlink pill */}
                    <a
                      href={shareHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-[10.5px] font-mono font-bold text-amber-400/90 hover:text-amber-300 bg-stone-900 hover:bg-stone-850 px-2 py-0.5 rounded border border-stone-800 hover:border-amber-500/50 transition shadow-sm"
                      title={`Buka Pohon Link Tamu untuk ${inv.client?.name || 'Klien'} di tab baru`}
                    >
                      <Link2 className="w-3 h-3 text-amber-400" />
                      <span>photobo.pics/{slug}</span>
                      <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                    </a>
                  </div>

                  {/* Mini Progress Bar */}
                  <div className="pt-1 max-w-xs">
                    <div className="w-full h-1.5 bg-stone-900 rounded-full overflow-hidden border border-stone-800">
                      <div
                        className="h-full rounded-full transition-all duration-300 bg-gradient-to-r from-amber-500 to-emerald-400"
                        style={{ width: `${Math.max(4, Math.min(100, progress))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Right Info & Actions */}
                <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 border-stone-800/80 pt-2 md:pt-0">
                  <div className="text-left md:text-right">
                    <div className="text-[10px] text-stone-400 uppercase font-semibold">
                      {isLunas ? 'Status Lunas' : 'Sisa Pelunasan'}
                    </div>
                    <div
                      className={`text-xs font-black font-mono ${
                        isLunas ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isLunas ? 'Rp 0 (LUNAS)' : formatRupiah(remaining)}
                    </div>
                    <div className="text-[10px] text-stone-500 font-mono mt-0.5">
                      Masuk: {formatRupiah(totalPaid)}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => onShareWhatsApp(inv)}
                      className="p-2 bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-800/60 text-emerald-400 rounded-lg transition"
                      title="Kirim ke WhatsApp"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadPdf(inv)}
                      className="p-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg transition"
                      title="Unduh PDF"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    {/* Tombol Pohon Link per pelanggan (Disebelah Tombol Unduh PDF) */}
                    <button
                      type="button"
                      onClick={() => onOpenLinktree && onOpenLinktree(inv)}
                      className="p-2 bg-gradient-to-r from-amber-600/30 to-amber-500/20 hover:from-amber-600/50 hover:to-amber-500/40 border border-amber-500/50 hover:border-amber-400 text-amber-300 rounded-lg transition flex items-center gap-1.5 shadow-sm"
                      title={`Kelola & Kustomisasi Pohon Link Tamu untuk ${inv.client?.name || 'Klien'} (photobo.pics/${slug})`}
                    >
                      <Share2 className="w-3.5 h-3.5 text-amber-400" />
                      <span className="hidden xl:inline text-[10px] font-black uppercase text-amber-300">Pohon Link</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteInvoice(inv.id)}
                      className="p-2 bg-stone-800 hover:bg-red-950 hover:text-red-400 text-stone-400 rounded-lg transition"
                      title="Hapus Invoice"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default InvoiceList;
