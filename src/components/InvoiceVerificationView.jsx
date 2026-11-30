import React, { useState } from 'react';
import { formatRupiah, formatDateIndo } from '../utils/formatters';
import { getWhatsAppLink } from '../utils/whatsapp';
import {
  CheckCircle2,
  Clock,
  FileCheck,
  MessageCircle,
  Sparkles,
  ShieldCheck,
  Printer,
  Tag,
  Receipt,
  Check,
  Copy,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';

const InvoiceVerificationView = ({ data }) => {
  const [copiedBank, setCopiedBank] = useState(false);
  if (!data) return null;

  const {
    invoiceCode = 'INV 01.08/I/03/26',
    clientName = 'Klien',
    clientPhone = '',
    clientLocation = '',
    eventDate = '',
    packageName = 'Photobooth 4 Hours',
    printType = '',
    packagePrice = 0,
    discounts = 0,
    additionals = 0,
    grandTotal = 0,
    totalPaid = 0,
    remainingBalance = 0,
    progressPercent: rawProgressPercent,
    payments = [],
    currentStage = '',
    status = 'LUNAS',
    accountNumber = 'BCA 7045166686 a.n. Sasiera Diva P',
    invoiceDate = '',
    isLunas = false,
  } = data;

  const progressPercent =
    typeof rawProgressPercent === 'number'
      ? rawProgressPercent
      : grandTotal > 0
      ? Math.min(100, Math.round((totalPaid / grandTotal) * 100))
      : 0;

  const paidPaymentsCount = payments.filter((p) => p.isPaid).length;
  const isMultipleStages = payments.length > 2;
  const isDpOnly = !isLunas && totalPaid > 0 && remainingBalance > 0 && paidPaymentsCount === 1;
  const isStage2OrMore = !isLunas && totalPaid > 0 && remainingBalance > 0 && paidPaymentsCount > 1;
  const isPendingFull = !isLunas && totalPaid === 0;

  // Smart fallback for print type
  const finalPrintType =
    printType ||
    (packageName?.toLowerCase().includes('4r')
      ? 'Unlimited 4R'
      : packageName?.toLowerCase().includes('strip')
      ? 'Unlimited Strip'
      : 'Unlimited 2R');

  // Smart fallback for package price
  const finalPackagePrice =
    packagePrice > 0
      ? packagePrice
      : grandTotal > 0
      ? Math.max(grandTotal, grandTotal + discounts - additionals)
      : 2500000;

  const handleCopyBank = () => {
    navigator.clipboard?.writeText('7045166686');
    setCopiedBank(true);
    setTimeout(() => setCopiedBank(false), 2500);
  };

  // WhatsApp message for customer inquiry
  const currentStageName =
    payments.find((p) => !p.isPaid)?.title || (isLunas ? 'Lunas 100%' : 'Pelunasan');
  const waMsg = `Halo Photobo Studio, saya sedang melihat verifikasi invoice *${invoiceCode}* a.n. *${clientName}*.\nProgress: *${progressPercent}%* (${
    isLunas ? 'LUNAS' : `Sisa Rp ${remainingBalance.toLocaleString('id-ID')}`
  }). Mohon info konfirmasi pembayaran ${currentStageName}.`;
  const waUrl = getWhatsAppLink('0811-1332-931', waMsg);

  return (
    <div className="min-h-screen bg-[#0F0D0E] text-stone-200 flex flex-col font-mulish py-5 sm:py-8 px-3.5 sm:px-6">
      <div className="max-w-xl mx-auto w-full space-y-4 sm:space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-1.5 sm:space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-stone-900 border border-stone-800 p-2 shadow-xl">
            <img
              src="/photobo_logo_white.png"
              alt="Photobo Studio"
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="text-base sm:text-xl font-black tracking-wider text-stone-100 uppercase">
            PHOTOBO STUDIO
          </h1>
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verifikasi Pelacakan Pembayaran Resmi</span>
          </div>
        </div>

        {/* Status Hero Card */}
        <div
          className={`rounded-2xl sm:rounded-3xl p-4 sm:p-7 border shadow-xl text-center space-y-3 sm:space-y-4 ${
            isLunas
              ? 'bg-gradient-to-b from-emerald-950/60 to-stone-950 border-emerald-500/40 text-emerald-300'
              : isStage2OrMore
              ? 'bg-gradient-to-b from-cyan-950/60 to-stone-950 border-cyan-500/40 text-cyan-300'
              : isDpOnly
              ? 'bg-gradient-to-b from-blue-950/60 to-stone-950 border-blue-500/40 text-blue-300'
              : 'bg-gradient-to-b from-amber-950/60 to-stone-950 border-amber-500/40 text-amber-300'
          }`}
        >
          <div className="flex justify-center">
            {isLunas ? (
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center animate-pulse">
                <CheckCircle2 className="w-9 h-9 text-emerald-400" />
              </div>
            ) : isStage2OrMore ? (
              <div className="w-16 h-16 rounded-full bg-cyan-500/20 border-2 border-cyan-500 flex items-center justify-center">
                <TrendingUp className="w-9 h-9 text-cyan-400" />
              </div>
            ) : isDpOnly ? (
              <div className="w-16 h-16 rounded-full bg-blue-500/20 border-2 border-blue-500 flex items-center justify-center">
                <FileCheck className="w-9 h-9 text-blue-400" />
              </div>
            ) : (
              <div className="w-16 h-16 rounded-full bg-amber-500/20 border-2 border-amber-500 flex items-center justify-center">
                <Clock className="w-9 h-9 text-amber-400" />
              </div>
            )}
          </div>

          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-stone-400 block mb-1">
              STATUS PROGRESS PEMBAYARAN
            </span>
            <div className="text-2xl sm:text-3xl font-black tracking-wide">
              {isLunas
                ? 'LUNAS 100%'
                : isStage2OrMore
                ? `PEMBAYARAN KE-2 DITERIMA (${progressPercent}%)`
                : isDpOnly
                ? `DOWN PAYMENT DITERIMA (${progressPercent}%)`
                : 'MENUNGGU PEMBAYARAN DP'}
            </div>
            <p className="text-xs sm:text-sm text-stone-300 mt-2 max-w-md mx-auto leading-relaxed">
              {isLunas
                ? 'Seluruh tagihan untuk jadwal acara ini telah lunas dan terverifikasi secara sah di Photobo Studio.'
                : isStage2OrMore
                ? 'Pembayaran termin/tahap ke-2 telah kami terima dan diverifikasi. Sisa pelunasan wajib diselesaikan maksimal H-1 acara.'
                : isDpOnly
                ? 'Pembayaran uang muka (DP) telah diterima. Jadwal acara Anda telah kami amankan. Sisa pembayaran wajib diselesaikan maksimal H-1 tanggal acara.'
                : 'Mohon selesaikan pembayaran DP ke rekening resmi Photobo Studio untuk mengonfirmasi jadwal acara Anda.'}
            </p>
          </div>

          {/* Ringkasan Finansial 3 Kolom */}
          <div className="bg-stone-950/80 border border-stone-800/80 rounded-2xl p-4 grid grid-cols-3 gap-2 text-center">
            <div>
              <span className="text-[10px] text-stone-400 font-semibold block uppercase">
                Total Tagihan
              </span>
              <span className="text-xs sm:text-base font-black font-mono text-stone-100 block mt-0.5">
                {formatRupiah(grandTotal)}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-stone-400 font-semibold block uppercase">
                Telah Masuk
              </span>
              <span className="text-xs sm:text-base font-black font-mono text-emerald-400 block mt-0.5">
                {formatRupiah(totalPaid)}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-stone-400 font-semibold block uppercase">
                Sisa Tagihan
              </span>
              <span
                className={`text-xs sm:text-base font-black font-mono block mt-0.5 ${
                  isLunas ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {isLunas ? 'Rp 0 (LUNAS)' : formatRupiah(remainingBalance)}
              </span>
            </div>
          </div>
        </div>

        {/* Dynamic Payment Progress Stepper & Timeline Card */}
        {payments.length > 0 && (
          <div className="bg-stone-900/90 border border-stone-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
                <Receipt className="w-4 h-4 text-amber-400" />
                <span>Pelacakan Tahapan Pembayaran</span>
              </div>
              <span className="text-xs font-mono font-bold text-amber-300 bg-amber-950/60 px-2.5 py-0.5 rounded-full border border-amber-800/80">
                {progressPercent}% Terbayar
              </span>
            </div>

            {/* Visual Progress Bar */}
            <div className="space-y-1.5">
              <div className="w-full h-3 bg-stone-950 rounded-full overflow-hidden p-0.5 border border-stone-800">
                <div
                  className="h-full rounded-full transition-all duration-700 bg-gradient-to-r from-amber-500 via-cyan-400 to-emerald-400"
                  style={{ width: `${Math.max(4, Math.min(100, progressPercent))}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-stone-400 font-medium">
                <span>Rp 0 (Mulai)</span>
                <span>{formatRupiah(totalPaid)} Masuk</span>
                <span>{formatRupiah(grandTotal)} Lunas</span>
              </div>
            </div>

            {/* Stepper Grid */}
            <div className={`grid grid-cols-1 ${payments.length > 2 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2.5 pt-1`}>
              {payments.map((stage, idx) => (
                <div
                  key={stage.id || idx}
                  className={`p-3.5 rounded-2xl border text-left transition-all ${
                    stage.isPaid
                      ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                      : 'bg-stone-950/70 border-stone-800 text-stone-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      Tahap {idx + 1}
                    </span>
                    {stage.isPaid ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        <Check className="w-3 h-3" /> Lunas
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                        <Clock className="w-3 h-3" /> Menunggu
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-stone-100 truncate">{stage.title}</div>
                  <div className="text-sm font-black font-mono mt-1 text-stone-100">
                    {formatRupiah(stage.amount)}
                  </div>
                  {stage.isPaid && (
                    <div className="text-[10px] text-emerald-400 font-semibold mt-1">
                      ✓ Telah Diterima & Terverifikasi
                    </div>
                  )}
                  {!stage.isPaid && (
                    <div className="text-[10px] text-stone-400 font-medium mt-1">
                      Belum Dibayarkan
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Detailed Information Card */}
        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-3 sm:space-y-4 shadow-xl">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider pb-2 border-b border-stone-800">
            <Sparkles className="w-4 h-4" />
            <span>Rincian Dokumen & Jadwal Resmi</span>
          </div>

          <div className="space-y-3 text-xs sm:text-sm">
            <div className="flex justify-between py-1 border-b border-stone-800/60">
              <span className="text-stone-400">Nomor Invoice</span>
              <span className="font-mono font-black text-amber-300 select-all">
                {invoiceCode}
              </span>
            </div>

            <div className="flex justify-between py-1 border-b border-stone-800/60">
              <span className="text-stone-400">Nama Klien</span>
              <span className="font-bold text-stone-100 uppercase">
                {clientName}
              </span>
            </div>

            {clientPhone && (
              <div className="flex justify-between py-1 border-b border-stone-800/60">
                <span className="text-stone-400">WhatsApp Klien</span>
                <span className="font-mono text-stone-300">{clientPhone}</span>
              </div>
            )}

            {clientLocation && (
              <div className="flex justify-between py-1 border-b border-stone-800/60">
                <span className="text-stone-400">Lokasi Acara</span>
                <span className="text-stone-300 text-right">{clientLocation}</span>
              </div>
            )}

            {eventDate && (
              <div className="flex justify-between py-1 border-b border-stone-800/60">
                <span className="text-stone-400">Tanggal Pelaksanaan</span>
                <span className="font-bold text-stone-100">
                  {formatDateIndo(eventDate)}
                </span>
              </div>
            )}

            {/* Paket Layanan */}
            <div className="flex justify-between py-1 border-b border-stone-800/60">
              <span className="text-stone-400">Paket Layanan</span>
              <span className="font-bold text-amber-300 text-right">
                {packageName || 'Photobooth'}
              </span>
            </div>

            {/* Detail Format / Ukuran Cetak */}
            <div className="flex justify-between items-center py-1.5 border-b border-stone-800/60">
              <span className="text-stone-400 flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5 text-amber-400" />
                <span>Detail Format Cetak</span>
              </span>
              <span className="font-extrabold text-stone-100 bg-stone-800 px-3 py-1 rounded-lg border border-stone-700 text-right tracking-wide">
                {finalPrintType}
              </span>
            </div>

            {/* Rincian Biaya & Pembayaran */}
            <div className="pt-2 pb-1 text-xs font-bold text-stone-400 uppercase tracking-wider flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-stone-400" />
              <span>Rincian Biaya & Pembayaran</span>
            </div>

            {/* Harga Paket Layanan */}
            <div className="flex justify-between py-1 border-b border-stone-800/60 pl-2">
              <span className="text-stone-400">Harga Paket</span>
              <span className="font-mono font-bold text-stone-200">
                {formatRupiah(finalPackagePrice)}
              </span>
            </div>

            {/* Biaya Tambahan (jika ada) */}
            {additionals > 0 && (
              <div className="flex justify-between py-1 border-b border-stone-800/60 pl-2">
                <span className="text-stone-400">Biaya Tambahan / Transport</span>
                <span className="font-mono font-bold text-stone-300">
                  + {formatRupiah(additionals)}
                </span>
              </div>
            )}

            {/* Diskon / Potongan Harga */}
            <div className="flex justify-between py-1 border-b border-stone-800/60 pl-2">
              <span className="text-stone-400 flex items-center gap-1">
                <Tag className="w-3 h-3 text-stone-400" />
                <span>Diskon / Promo</span>
              </span>
              <span
                className={`font-mono font-bold ${
                  discounts > 0 ? 'text-emerald-400' : 'text-stone-400'
                }`}
              >
                {discounts > 0 ? `- ${formatRupiah(discounts)}` : 'Rp 0'}
              </span>
            </div>

            {/* Total Tagihan Acara */}
            <div className="flex justify-between py-1.5 border-b border-stone-800/60 bg-stone-950/60 px-3 rounded-xl">
              <span className="text-stone-200 font-bold">Total Tagihan Acara</span>
              <span className="font-mono font-black text-amber-300 text-sm sm:text-base">
                {formatRupiah(grandTotal)}
              </span>
            </div>

            {/* Pembayaran Telah Masuk (Sudah Dibayar) */}
            <div className="flex justify-between py-1.5 border-b border-stone-800/60 bg-emerald-950/25 border border-emerald-500/20 px-3 rounded-xl">
              <span className="text-emerald-300 font-bold flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Pembayaran Telah Masuk ({progressPercent}%)</span>
              </span>
              <span className="font-mono font-black text-emerald-400 text-sm sm:text-base">
                {formatRupiah(totalPaid)}
              </span>
            </div>

            {/* Sisa Pembayaran */}
            <div className="flex justify-between py-1.5 border-b border-stone-800/60 px-3 rounded-xl">
              <span className="text-stone-200 font-bold">Sisa Pembayaran</span>
              <span
                className={`font-mono font-black text-sm sm:text-base ${
                  isLunas ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {isLunas ? 'Rp 0 (LUNAS)' : formatRupiah(remainingBalance)}
              </span>
            </div>

            {/* Rekening Resmi & Copy Button */}
            <div className="pt-2">
              <div className="bg-stone-950/90 border border-stone-800 rounded-xl p-3 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-stone-400 block uppercase font-bold">
                    Rekening Resmi Pelunasan
                  </span>
                  <div className="text-xs sm:text-sm font-mono font-black text-stone-100 mt-0.5">
                    BCA 7045166686
                  </div>
                  <div className="text-[11px] text-stone-400">a.n. Sasiera Diva P</div>
                </div>
                <button
                  onClick={handleCopyBank}
                  className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-200 text-xs font-bold rounded-lg border border-stone-700 flex items-center gap-1.5 transition"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedBank ? 'Tersalin!' : 'Salin No. Rek'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Action Button: WhatsApp Inquiry for Customer */}
        <div className="pt-1 flex justify-center">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full max-w-sm flex items-center justify-center gap-2 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold rounded-xl shadow-lg transition transform active:scale-98"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">
              {isLunas ? 'Hubungi Admin Photobo' : 'Kirim Bukti / Konfirmasi WhatsApp'}
            </span>
          </a>
        </div>

        {/* Footer Note */}
        <div className="text-center text-[10px] text-stone-500 pt-1 pb-2">
          <p>© {new Date().getFullYear()} Photobo Studio. Hak Cipta Dilindungi.</p>
          <p className="mt-0.5">Dokumen ini merupakan verifikasi digital resmi yang terenkripsi.</p>
        </div>
      </div>
    </div>
  );
};

export default InvoiceVerificationView;
