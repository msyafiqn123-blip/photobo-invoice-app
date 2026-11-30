import React, { useEffect, useState } from 'react';
import {
  generateInvoiceCode,
  PACKAGE_OPTIONS,
} from '../utils/invoiceCode';
import { formatDateIndo, formatRupiah } from '../utils/formatters';
import { normalizeInvoicePayments } from '../services/storage';
import CalendarPicker from './CalendarPicker';
import FormattedNumberInput from './FormattedNumberInput';
import {
  Plus,
  Trash2,
  Percent,
  CheckCircle2,
  Calendar,
  User,
  Phone,
  MapPin,
  CreditCard,
  Hash,
  Sparkles,
  Lock,
  Edit3,
  TrendingUp,
  Receipt,
  Check,
  Clock,
  Eye,
  FileText,
  Layers,
  Share2,
  ExternalLink,
} from 'lucide-react';

const DOC_TYPES = [
  { id: 'TAGIHAN_DP', label: 'Tagihan Booking Fee', badge: 'Draft DP' },
  { id: 'BUKTI_DP', label: 'Bukti Bayar DP', badge: 'Stempel DP' },
  { id: 'TAGIHAN_TERMIN_2', label: 'Tagihan Termin 2', badge: 'Draft Ke-2' },
  { id: 'BUKTI_TERMIN_2', label: 'Bukti Bayar Ke-2', badge: 'Stempel Ke-2' },
  { id: 'TAGIHAN_PELUNASAN', label: 'Tagihan Pelunasan', badge: 'Menjelang Hari H' },
  { id: 'BUKTI_LUNAS', label: 'Bukti Lunas', badge: 'Lunas 100%' },
];

const InvoiceForm = ({ invoice, onChange, onSave, onReset, isSaving, onViewPdf, settings }) => {
  const [manualOverride, setManualOverride] = useState(false);

  const availablePackages =
    settings?.packages && settings.packages.length > 0 ? settings.packages : PACKAGE_OPTIONS;

  // Ensure payments list is available
  const payments =
    Array.isArray(invoice.payments) && invoice.payments.length > 0
      ? invoice.payments
      : normalizeInvoicePayments(invoice).payments;

  // Change sequence number (BB)
  const handleSequenceChange = (newSeq) => {
    const num = parseInt(newSeq, 10);
    const validNum = isNaN(num) ? 8 : Math.max(1, Math.min(99, num));
    const padded = String(validNum).padStart(2, '0');
    const updated = {
      ...invoice,
      sequenceNumber: padded,
    };
    recalculateSummary(updated, payments);
  };

  // Sync package changes with item-1 and auto-generate invoice code
  const handlePackageChange = (packageCode) => {
    const pkg = availablePackages.find((p) => p.code === packageCode);
    if (!pkg) return;

    const eventDate = invoice.event?.date ? formatDateIndo(invoice.event.date) : 'Tanggal Acara';
    const timeRange = `${invoice.event?.timeStart || '10.00'} - ${invoice.event?.timeEnd || '14.00'}`;

    const formattedDesc = `${pkg.name.startsWith('Photobooth') ? pkg.name : `Photobooth ${pkg.durationHours} Hours`}\n${pkg.printType}\n${eventDate}\n${timeRange}`;

    const dpAmount = Math.round(pkg.defaultPrice * 0.2);

    const updatedItems = [...(invoice.items || [])];
    if (updatedItems.length > 0) {
      updatedItems[0] = {
        ...updatedItems[0],
        description: formattedDesc,
        price: pkg.defaultPrice,
        amountPaid: invoice.docType === 'BUKTI_LUNAS' ? pkg.defaultPrice : dpAmount,
      };
    } else {
      updatedItems.push({
        id: 'item-1',
        description: formattedDesc,
        price: pkg.defaultPrice,
        paymentType: 'DOWN PAYMENT',
        amountPaid: dpAmount,
      });
    }

    // Auto update payments according to new price
    const newGrandTotal = pkg.defaultPrice;
    const newPayments = [
      {
        ...payments[0],
        amount: dpAmount,
      },
      ...payments.slice(1, -1),
      {
        ...payments[payments.length - 1],
        amount: Math.max(0, newGrandTotal - dpAmount),
      },
    ];

    const newInvoice = {
      ...invoice,
      packageCode,
      event: {
        ...invoice.event,
        packageName: `Photobooth ${pkg.durationHours} Hours`,
        durationHours: pkg.durationHours,
        printType: pkg.printType,
      },
      items: updatedItems,
      payments: newPayments,
    };

    recalculateSummary(newInvoice, newPayments);
  };

  // Recalculate summary totals and automatically update invoice code
  const recalculateSummary = (inv, customPayments) => {
    const items = inv.items || [];
    let pkgPrice = 0;
    let additionals = 0;
    let discounts = 0;

    items.forEach((item, index) => {
      const price = Number(item.price) || 0;
      if (index === 0) {
        pkgPrice = Math.abs(price);
      } else if (item.paymentType === 'ADDITIONAL') {
        additionals += Math.abs(price);
      } else if (item.paymentType === 'DISCOUNT') {
        discounts += Math.abs(price);
      } else {
        if (price < 0) {
          discounts += Math.abs(price);
        } else {
          additionals += Math.abs(price);
        }
      }
    });

    const grandTotal = Math.max(0, pkgPrice + additionals - discounts);

    let activePayments = customPayments || inv.payments;
    if (!activePayments || activePayments.length === 0) {
      const normalized = normalizeInvoicePayments({
        ...inv,
        summary: { ...(inv.summary || {}), grandTotal },
      });
      activePayments = normalized.payments;
    }

    const totalPaidSoFar = activePayments
      .filter((p) => p.isPaid)
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const remainingBalance = Math.max(0, grandTotal - totalPaidSoFar);
    const progressPercent =
      grandTotal > 0 ? Math.min(100, Math.round((totalPaidSoFar / grandTotal) * 100)) : 0;
    const isLunas =
      remainingBalance === 0 || progressPercent === 100 || inv.docType === 'BUKTI_LUNAS';

    // Auto determine stageCode for Invoice Number
    let stageCode = '01';
    if (inv.docType === 'TAGIHAN_TERMIN_2' || inv.docType === 'BUKTI_TERMIN_2') {
      stageCode = '02';
    } else if (inv.docType === 'TAGIHAN_PELUNASAN' || inv.docType === 'BUKTI_LUNAS') {
      stageCode = activePayments.length > 2 ? '03' : '02';
    } else {
      stageCode = '01';
    }

    const seqNum = inv.sequenceNumber || '08';
    let code = inv.invoiceCode;
    if (!manualOverride) {
      code = generateInvoiceCode({
        stageCode,
        sequenceNumber: seqNum,
        invoiceDate: inv.invoiceDate || new Date(),
        packageCode: inv.packageCode || '03',
      });
    }

    // Determine payment label & amount shown on current invoice document
    let updatedItems = [...items];
    if (updatedItems.length > 0) {
      let stagePaymentAmount = 0;
      let stagePaymentType = 'DOWN PAYMENT';

      if (inv.docType === 'BUKTI_LUNAS') {
        stagePaymentAmount = grandTotal;
        stagePaymentType = 'PELUNASAN';
      } else if (inv.docType === 'TAGIHAN_PELUNASAN') {
        stagePaymentAmount = remainingBalance;
        stagePaymentType = 'PELUNASAN';
      } else if (inv.docType === 'BUKTI_TERMIN_2' || inv.docType === 'TAGIHAN_TERMIN_2') {
        const t2 = activePayments.find((p) => p.stageKey === 'TERMIN_2') || activePayments[1];
        stagePaymentAmount = t2 ? t2.amount : Math.round(grandTotal * 0.4);
        stagePaymentType = 'PEMBAYARAN KE-2';
      } else {
        const dp = activePayments[0];
        stagePaymentAmount = dp ? dp.amount : Math.round(grandTotal * 0.2);
        stagePaymentType = 'DOWN PAYMENT';
      }

      updatedItems[0] = {
        ...updatedItems[0],
        price: pkgPrice,
        amountPaid: stagePaymentAmount,
        paymentType: stagePaymentType,
      };
    }

    let paymentStatus = 'BELUM_BAYAR';
    if (isLunas) {
      paymentStatus = 'LUNAS';
    } else if (totalPaidSoFar > 0) {
      paymentStatus =
        activePayments.filter((p) => p.isPaid).length > 1 ? 'CICILAN_2' : 'DP_DITERIMA';
    }

    const updated = {
      ...inv,
      invoiceCode: code,
      stageCode,
      sequenceNumber: seqNum,
      payments: activePayments,
      items: updatedItems,
      paymentMethod: 'BCA TRANSFER',
      accountNumber: 'BCA 7045166686',
      accountHolder: 'Sasiera Diva P',
      summary: {
        totalPackagePrice: pkgPrice,
        totalAdditionals: additionals,
        totalDiscounts: discounts,
        grandTotal,
        downPaymentPaid: activePayments[0]?.amount || Math.round(grandTotal * 0.2),
        totalPaidSoFar,
        remainingBalance,
        progressPercent,
      },
      paymentStatus,
    };

    onChange(updated);
  };

  // Toggle stage paid status
  const handleToggleStagePaid = (stageId) => {
    const updatedPayments = payments.map((p) => {
      if (p.id === stageId) {
        return { ...p, isPaid: !p.isPaid };
      }
      return p;
    });

    const targetStage = updatedPayments.find((p) => p.id === stageId);
    let newDocType = invoice.docType;
    if (targetStage) {
      if (targetStage.isPaid) {
        if (targetStage.stageKey === 'DP_1') newDocType = 'BUKTI_DP';
        else if (targetStage.stageKey === 'PELUNASAN') newDocType = 'BUKTI_LUNAS';
        else newDocType = 'BUKTI_TERMIN_2';
      } else {
        if (targetStage.stageKey === 'DP_1') newDocType = 'TAGIHAN_DP';
        else if (targetStage.stageKey === 'PELUNASAN') newDocType = 'TAGIHAN_PELUNASAN';
        else newDocType = 'TAGIHAN_TERMIN_2';
      }
    }

    const isTagihan =
      newDocType === 'TAGIHAN_DP' ||
      newDocType === 'TAGIHAN_TERMIN_2' ||
      newDocType === 'TAGIHAN_PELUNASAN';

    const updated = {
      ...invoice,
      docType: newDocType,
      hasStamp: !isTagihan,
      payments: updatedPayments,
    };

    recalculateSummary(updated, updatedPayments);
  };

  // Change stage amount
  const handleStageAmountChange = (stageId, newAmount) => {
    const updatedPayments = payments.map((p) => {
      if (p.id === stageId) {
        return { ...p, amount: Math.max(0, newAmount) };
      }
      return p;
    });
    recalculateSummary({ ...invoice, payments: updatedPayments }, updatedPayments);
  };

  // Change stage title
  const handleStageTitleChange = (stageId, newTitle) => {
    const updatedPayments = payments.map((p) => {
      if (p.id === stageId) {
        return { ...p, title: newTitle };
      }
      return p;
    });
    onChange({ ...invoice, payments: updatedPayments });
  };

  // Select a specific payment stage to preview / print on invoice
  const handleSelectStageForPrint = (stage) => {
    let newDocType = 'TAGIHAN_DP';
    if (stage.stageKey === 'DP_1') {
      newDocType = stage.isPaid ? 'BUKTI_DP' : 'TAGIHAN_DP';
    } else if (stage.stageKey === 'PELUNASAN') {
      newDocType = stage.isPaid ? 'BUKTI_LUNAS' : 'TAGIHAN_PELUNASAN';
    } else {
      newDocType = stage.isPaid ? 'BUKTI_TERMIN_2' : 'TAGIHAN_TERMIN_2';
    }

    const isTagihan =
      newDocType === 'TAGIHAN_DP' ||
      newDocType === 'TAGIHAN_TERMIN_2' ||
      newDocType === 'TAGIHAN_PELUNASAN';

    const updated = {
      ...invoice,
      docType: newDocType,
      hasStamp: !isTagihan,
    };
    recalculateSummary(updated, payments);
  };

  // Add an installment stage (Pembayaran Ke-2)
  const handleAddStage = () => {
    const grandTotal = Number(invoice.summary?.grandTotal) || 2000000;
    const dpPaid = payments[0]?.amount || Math.round(grandTotal * 0.2);
    const remainingToSplit = Math.max(0, grandTotal - dpPaid);
    const newStageAmount = Math.round(remainingToSplit * 0.5);
    const finalAmount = Math.max(0, remainingToSplit - newStageAmount);

    const newStageNumber = payments.length;
    const newStage = {
      id: `pay-${Date.now()}`,
      stageKey: `TERMIN_${newStageNumber}`,
      stageCode: String(newStageNumber).padStart(2, '0'),
      title: `Pembayaran Ke-${newStageNumber}`,
      amount: newStageAmount,
      paidDate: invoice.invoiceDate || new Date().toISOString().split('T')[0],
      isPaid: false,
      method: 'BCA TRANSFER',
      note: 'Cicilan Acara',
    };

    const updatedPayments = [
      payments[0],
      ...payments.slice(1, -1),
      newStage,
      {
        ...payments[payments.length - 1],
        stageKey: 'PELUNASAN',
        stageCode: String(newStageNumber + 1).padStart(2, '0'),
        title: 'Pelunasan Final',
        amount: finalAmount,
      },
    ];

    recalculateSummary({ ...invoice, payments: updatedPayments }, updatedPayments);
  };

  // Remove an intermediate stage
  const handleRemoveStage = (stageId) => {
    if (payments.length <= 2) return;
    const removedStage = payments.find((p) => p.id === stageId);
    const filtered = payments.filter((p) => p.id !== stageId);
    const lastIdx = filtered.length - 1;
    filtered[lastIdx] = {
      ...filtered[lastIdx],
      amount: filtered[lastIdx].amount + (removedStage?.amount || 0),
    };
    recalculateSummary({ ...invoice, payments: filtered }, filtered);
  };

  // Change Document Type directly with smart payment stage synchronization
  const handleDocTypeChange = (type) => {
    const isTagihan =
      type === 'TAGIHAN_DP' || type === 'TAGIHAN_TERMIN_2' || type === 'TAGIHAN_PELUNASAN';

    let updatedPayments = payments;
    if (type === 'BUKTI_LUNAS') {
      // Tandai semua termin pembayaran telah lunas diterima (100%)
      updatedPayments = payments.map((p) => ({ ...p, isPaid: true }));
    } else if (type === 'BUKTI_TERMIN_2') {
      // DP dan Termin 2 telah lunas diterima, termin berikutnya belum
      updatedPayments = payments.map((p, idx) => ({ ...p, isPaid: idx <= 1 }));
    } else if (type === 'BUKTI_DP') {
      // DP telah diterima, termin setelahnya belum
      updatedPayments = payments.map((p, idx) => ({ ...p, isPaid: idx === 0 }));
    } else if (type === 'TAGIHAN_DP') {
      // Masih tagihan awal DP (belum ada pembayaran masuk)
      updatedPayments = payments.map((p) => ({ ...p, isPaid: false }));
    } else if (type === 'TAGIHAN_TERMIN_2') {
      // DP sudah masuk, termin 2 masih ditagihkan
      updatedPayments = payments.map((p, idx) => ({ ...p, isPaid: idx === 0 }));
    } else if (type === 'TAGIHAN_PELUNASAN') {
      // Termin awal sudah masuk, pelunasan final masih ditagihkan
      updatedPayments = payments.map((p, idx) => ({
        ...p,
        isPaid: idx < payments.length - 1,
      }));
    }

    const updated = {
      ...invoice,
      docType: type,
      hasStamp: !isTagihan,
      payments: updatedPayments,
    };
    recalculateSummary(updated, updatedPayments);
  };

  // Sync event date and time into item 1 description
  const handleEventChange = (field, value) => {
    const newEvent = { ...invoice.event, [field]: value };
    const eventDate = newEvent.date ? formatDateIndo(newEvent.date) : 'Tanggal Acara';
    const timeRange = `${newEvent.timeStart || '10.00'} - ${newEvent.timeEnd || '14.00'}`;

    const pkg =
      availablePackages.find((p) => p.code === invoice.packageCode) ||
      availablePackages[0] ||
      PACKAGE_OPTIONS[2];
    const formattedDesc = `${newEvent.packageName || pkg.name}\n${newEvent.printType || pkg.printType}\n${eventDate}\n${timeRange}`;

    const items = [...(invoice.items || [])];
    if (items.length > 0) {
      items[0] = { ...items[0], description: formattedDesc };
    }

    onChange({
      ...invoice,
      event: newEvent,
      items,
    });
  };

  // Item modifications
  const handleItemChange = (index, field, value) => {
    const items = [...(invoice.items || [])];
    items[index] = { ...items[index], [field]: value };
    recalculateSummary({ ...invoice, items }, payments);
  };

  const handleAddItem = (type = 'ADDITIONAL') => {
    const items = [...(invoice.items || [])];
    if (type === 'ADDITIONAL') {
      items.push({
        id: `item-${Date.now()}`,
        description: 'Transportasi',
        price: 150000,
        paymentType: 'ADDITIONAL',
        amountPaid: 150000,
      });
    } else {
      items.push({
        id: `item-${Date.now()}`,
        description: 'Promo 2026\nBooking s.d 31 Jan 2026',
        price: -300000,
        paymentType: 'DISCOUNT',
        amountPaid: -300000,
      });
    }
    recalculateSummary({ ...invoice, items }, payments);
  };

  const handleRemoveItem = (index) => {
    if (index === 0) return;
    const items = invoice.items.filter((_, i) => i !== index);
    recalculateSummary({ ...invoice, items }, payments);
  };

  const currentPkg =
    availablePackages.find((p) => p.code === invoice.packageCode) ||
    availablePackages[0] ||
    PACKAGE_OPTIONS[2];

  const grandTotal = Number(invoice.summary?.grandTotal) || 0;
  const totalPaid = Number(invoice.summary?.totalPaidSoFar) || 0;
  const remaining = Number(invoice.summary?.remainingBalance) || 0;
  const progressPercent = Number(invoice.summary?.progressPercent) || 0;
  const isLunas = remaining === 0 || progressPercent === 100;
  const paidCount = payments.filter((p) => p.isPaid).length;

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 space-y-5 text-stone-200 font-mulish">
      {/* 1. PROGRESS PEMBAYARAN PELANGGAN (INSTALLMENT & PAYMENT PROGRESS TRACKER) */}
      <div className="bg-gradient-to-b from-stone-950 via-stone-900 to-stone-950 border border-stone-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-stone-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-black text-stone-100 uppercase tracking-wider flex items-center gap-2">
                <span>Pelacakan Progress Pelanggan</span>
              </h3>
              <p className="text-[10px] text-stone-400">
                Lacak pembayaran berjenjang dari DP hingga Lunas
              </p>
            </div>
          </div>

          {/* Dynamic Status Badge */}
          <div className="flex items-center gap-2">
            {isLunas ? (
              <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center gap-1.5 shadow-sm">
                <CheckCircle2 className="w-3.5 h-3.5" /> LUNAS 100%
              </span>
            ) : paidCount > 1 ? (
              <span className="px-3 py-1 rounded-full text-xs font-black bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 flex items-center gap-1.5 shadow-sm">
                <Layers className="w-3.5 h-3.5" /> PEMBAYARAN KE-2 MASUK ({progressPercent}%)
              </span>
            ) : paidCount === 1 ? (
              <span className="px-3 py-1 rounded-full text-xs font-black bg-blue-500/20 text-blue-300 border border-blue-500/40 flex items-center gap-1.5 shadow-sm">
                <Check className="w-3.5 h-3.5" /> DP DITERIMA ({progressPercent}%)
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full text-xs font-black bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center gap-1.5 shadow-sm">
                <Clock className="w-3.5 h-3.5" /> BELUM DIBAYAR (0%)
              </span>
            )}
          </div>
        </div>

        {/* Visual Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between items-center text-xs">
            <span className="text-stone-400 font-semibold text-[11px]">
              Persentase Pembayaran Masuk
            </span>
            <span className="font-mono font-black text-amber-400 text-sm">
              {progressPercent}%
            </span>
          </div>
          <div className="w-full h-3 bg-stone-900 rounded-full overflow-hidden p-0.5 border border-stone-800 shadow-inner">
            <div
              className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-amber-500 via-cyan-400 to-emerald-400 shadow-sm"
              style={{ width: `${Math.max(3, Math.min(100, progressPercent))}%` }}
            />
          </div>
        </div>

        {/* Financial Highlights */}
        <div className="grid grid-cols-3 gap-2 text-center pt-1">
          <div className="bg-stone-900/90 border border-stone-800 rounded-xl p-2.5">
            <span className="text-[10px] text-stone-400 block font-medium uppercase">
              Total Tagihan
            </span>
            <strong className="text-xs sm:text-sm font-mono font-bold text-stone-100 block mt-0.5">
              {formatRupiah(grandTotal)}
            </strong>
          </div>
          <div className="bg-stone-900/90 border border-stone-800 rounded-xl p-2.5">
            <span className="text-[10px] text-stone-400 block font-medium uppercase">
              Telah Diterima
            </span>
            <strong className="text-xs sm:text-sm font-mono font-bold text-emerald-400 block mt-0.5">
              {formatRupiah(totalPaid)}
            </strong>
          </div>
          <div className="bg-stone-900/90 border border-stone-800 rounded-xl p-2.5">
            <span className="text-[10px] text-stone-400 block font-medium uppercase">
              Sisa Pelunasan
            </span>
            <strong
              className={`text-xs sm:text-sm font-mono font-bold block mt-0.5 ${
                isLunas ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {isLunas ? 'Rp 0 (LUNAS)' : formatRupiah(remaining)}
            </strong>
          </div>
        </div>

        {/* Tahapan Pembayaran (Multi-step Installments Manager) */}
        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-amber-500" />
              <span>Rincian Termin & Bukti Pembayaran</span>
            </label>
            <button
              type="button"
              onClick={handleAddStage}
              className="text-[11px] text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-lg transition"
            >
              <Plus className="w-3 h-3" />
              <span>+ Tambah Termin (Pembayaran Ke-2)</span>
            </button>
          </div>

          <div className="space-y-2">
            {payments.map((stage, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === payments.length - 1;
              const canDelete = payments.length > 2 && !isFirst && !isLast;

              return (
                <div
                  key={stage.id || idx}
                  className={`p-3 rounded-xl border transition-all ${
                    stage.isPaid
                      ? 'bg-emerald-950/20 border-emerald-500/40 text-stone-100'
                      : 'bg-stone-900/70 border-stone-800 text-stone-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    {/* Status Toggle Button */}
                    <button
                      type="button"
                      onClick={() => handleToggleStagePaid(stage.id)}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition transform active:scale-95 ${
                        stage.isPaid
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                          : 'bg-stone-800 hover:bg-amber-500 hover:text-stone-950 text-stone-300 border border-stone-700'
                      }`}
                    >
                      {stage.isPaid ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Diterima / Lunas</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5 text-amber-400" />
                          <span>Tandai Diterima</span>
                        </>
                      )}
                    </button>

                    {/* Quick Action: Tampilkan di Nota */}
                    <button
                      type="button"
                      onClick={() => handleSelectStageForPrint(stage)}
                      className="text-[11px] text-stone-300 hover:text-amber-300 flex items-center gap-1 px-2.5 py-1 bg-stone-800 hover:bg-stone-700 rounded-lg border border-stone-700 transition"
                      title="Tampilkan dokumen tahap ini di Live Preview & Nota Cetak"
                    >
                      <Eye className="w-3 h-3 text-amber-400" />
                      <span>Tampilkan di Nota</span>
                    </button>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleRemoveStage(stage.id)}
                        className="text-stone-500 hover:text-rose-400 p-1 rounded-lg transition"
                        title="Hapus termin ini"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2.5">
                    <div>
                      <label className="text-[10px] text-stone-400 block mb-0.5">
                        Nama Tahapan
                      </label>
                      <input
                        type="text"
                        value={stage.title}
                        onChange={(e) => handleStageTitleChange(stage.id, e.target.value)}
                        className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-stone-400 block mb-0.5">
                        Nominal Pembayaran
                      </label>
                      <FormattedNumberInput
                        value={stage.amount}
                        onChange={(val) => handleStageAmountChange(stage.id, val)}
                        className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-stone-400 block mb-0.5">
                        Tanggal Bayar
                      </label>
                      <input
                        type="date"
                        value={stage.paidDate || invoice.invoiceDate || ''}
                        onChange={(e) => {
                          const updated = payments.map((p) =>
                            p.id === stage.id ? { ...p, paidDate: e.target.value } : p
                          );
                          onChange({ ...invoice, payments: updated });
                        }}
                        className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Dokumen Aktif yang Ditampilkan di Preview */}
        <div className="pt-2 border-t border-stone-800">
          <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1.5">
            Pilih Format Dokumen Nota (Live Preview & PDF):
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {DOC_TYPES.map((dt) => {
              const active = invoice.docType === dt.id;
              return (
                <button
                  key={dt.id}
                  type="button"
                  onClick={() => handleDocTypeChange(dt.id)}
                  className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center transition-all ${
                    active
                      ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-bold shadow-md ring-1 ring-amber-500'
                      : 'bg-stone-950/70 border-stone-800 text-stone-400 hover:border-stone-700 hover:text-stone-200'
                  }`}
                >
                  <span className="text-xs font-bold leading-tight">{dt.label}</span>
                  <span className="text-[9px] opacity-75 mt-0.5">{dt.badge}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. PILIHAN PAKET PHOTOBOOTH & NOMOR INVOICE (KOTAK TERSATUKAN) */}
      <div className="bg-stone-950 border border-stone-800 rounded-2xl p-4 space-y-4 shadow-md">
        {/* Header Pilihan Paket */}
        <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>Pilihan Paket Photobooth</span>
        </div>

        {/* Dropdown Paket Layanan */}
        <div>
          <label className="text-[11px] text-stone-400 font-medium block mb-1.5">
            Pilih Paket Layanan:
          </label>
          <select
            value={invoice.packageCode || '03'}
            onChange={(e) => handlePackageChange(e.target.value)}
            className="w-full bg-stone-900 border border-stone-700 hover:border-amber-500/50 text-stone-100 font-bold text-xs sm:text-sm rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-amber-500 transition shadow-inner cursor-pointer"
          >
            {availablePackages.map((pkg) => (
              <option key={pkg.code} value={pkg.code} className="bg-stone-900 py-1">
                [{pkg.code}] {pkg.name} — Rp {pkg.defaultPrice.toLocaleString('id-ID')} ({pkg.printType})
              </option>
            ))}
          </select>
        </div>

        {/* Quick Badge Details for the Selected Package */}
        <div className="grid grid-cols-3 gap-2 pt-0.5 text-center">
          <div className="bg-stone-900/80 border border-stone-800/80 rounded-xl p-2">
            <span className="text-[10px] text-stone-400 block font-medium">Durasi</span>
            <strong className="text-xs font-bold text-stone-100">
              {currentPkg.durationHours} Jam Acara
            </strong>
          </div>
          <div className="bg-stone-900/80 border border-stone-800/80 rounded-xl p-2">
            <span className="text-[10px] text-stone-400 block font-medium">Format Cetak</span>
            <strong className="text-xs font-bold text-amber-300">{currentPkg.printType}</strong>
          </div>
          <div className="bg-stone-900/80 border border-stone-800/80 rounded-xl p-2">
            <span className="text-[10px] text-stone-400 block font-medium">Harga Dasar</span>
            <strong className="text-xs font-mono font-bold text-emerald-400">
              Rp {currentPkg.defaultPrice.toLocaleString('id-ID')}
            </strong>
          </div>
        </div>

        {/* Divider & Bagian Nomor Invoice */}
        <div className="border-t border-stone-800/80 pt-3.5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 uppercase tracking-wider">
              <Hash className="w-4 h-4 text-amber-400" />
              <span>Nomor Invoice</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setManualOverride(!manualOverride)}
                className="text-[10px] text-stone-400 hover:text-amber-400 flex items-center gap-1 transition"
                title="Kustomisasi nomor jika diperlukan"
              >
                <Edit3 className="w-2.5 h-2.5" />
                <span>{manualOverride ? 'Selesai Edit' : 'Edit Nomor'}</span>
              </button>
            </div>
          </div>

          {/* Big Prominent Invoice Code Display */}
          {manualOverride ? (
            <input
              type="text"
              value={invoice.invoiceCode || ''}
              onChange={(e) => onChange({ ...invoice, invoiceCode: e.target.value })}
              className="w-full bg-stone-900 border border-amber-500 font-mono font-black text-amber-300 text-lg rounded-xl px-3 py-2 focus:outline-none"
            />
          ) : (
            <div className="bg-stone-900/90 border border-stone-800 rounded-xl px-4 py-2.5 flex items-center justify-between">
              <span className="font-mono font-black text-amber-300 text-lg sm:text-xl tracking-wider select-all">
                {invoice.invoiceCode || 'INV 01.08/I/03/26'}
              </span>
            </div>
          )}

          {/* Formula breakdown tags */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1">
            <div className="bg-stone-900/80 border border-stone-800 rounded-lg px-2.5 py-1.5">
              <span className="text-stone-500 block text-[9px] uppercase font-semibold">Tahap</span>
              <strong className="text-amber-200">
                {invoice.stageCode === '02' ? '02 (Termin/Lunas)' : '01 (DP)'}
              </strong>
            </div>

            <div className="bg-stone-900/80 border border-amber-500/40 rounded-lg px-2.5 py-1.5 flex flex-col justify-between">
              <span className="text-stone-400 block text-[9px] uppercase font-semibold">
                No. Urut
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    const current = parseInt(invoice.sequenceNumber || '8', 10);
                    handleSequenceChange(Math.max(1, current - 1));
                  }}
                  className="w-5 h-5 flex items-center justify-center bg-stone-800 hover:bg-stone-700 text-stone-200 rounded font-bold text-xs"
                  title="Kurangi nomor urut"
                >
                  -
                </button>
                <input
                  type="text"
                  value={invoice.sequenceNumber || '08'}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 2);
                    const updated = { ...invoice, sequenceNumber: val };
                    recalculateSummary(updated, payments);
                  }}
                  onBlur={(e) => {
                    handleSequenceChange(e.target.value || '08');
                  }}
                  className="w-10 bg-stone-950 border border-stone-700 text-amber-300 font-mono font-bold text-center text-xs rounded py-0.5 focus:outline-none focus:border-amber-500"
                  placeholder="08"
                />
                <button
                  type="button"
                  onClick={() => {
                    const current = parseInt(invoice.sequenceNumber || '8', 10);
                    handleSequenceChange(current + 1);
                  }}
                  className="w-5 h-5 flex items-center justify-center bg-stone-800 hover:bg-stone-700 text-stone-200 rounded font-bold text-xs"
                  title="Tambah nomor urut"
                >
                  +
                </button>
              </div>
            </div>

            <div className="bg-stone-900/80 border border-stone-800 rounded-lg px-2.5 py-1.5">
              <span className="text-stone-500 block text-[9px] uppercase font-semibold">Bulan</span>
              <strong className="text-amber-200">
                {invoice.invoiceCode?.split('/')[1] || 'XI'}
              </strong>
            </div>

            <div className="bg-stone-900/80 border border-stone-800 rounded-lg px-2.5 py-1.5">
              <span className="text-stone-500 block text-[9px] uppercase font-semibold">Paket</span>
              <strong className="text-amber-200 truncate block" title={currentPkg.name}>
                {invoice.packageCode || '03'} ({currentPkg.name})
              </strong>
            </div>
          </div>

          {/* Tanggal Terbit Input */}
          <div className="pt-2 border-t border-stone-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
            <label className="text-[11px] text-stone-400 font-semibold whitespace-nowrap">
              Tanggal Terbit Nota:
            </label>
            <div className="w-full sm:min-w-[280px] sm:w-auto">
              <CalendarPicker
                value={invoice.invoiceDate || ''}
                onChange={(newDate) => {
                  const updated = { ...invoice, invoiceDate: newDate };
                  recalculateSummary(updated, payments);
                }}
                label="Tanggal Terbit Nota"
                placeholder="Pilih Tanggal Terbit..."
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Data Klien */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-stone-400 uppercase tracking-wider">
          <User className="w-3.5 h-3.5 text-amber-500" />
          <span>Informasi Klien</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] text-stone-400 block mb-1">Nama Klien</label>
            <input
              type="text"
              value={invoice.client?.name || ''}
              onChange={(e) =>
                onChange({
                  ...invoice,
                  client: { ...invoice.client, name: e.target.value.toUpperCase() },
                })
              }
              className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold text-stone-200 focus:outline-none focus:border-amber-500 uppercase"
              placeholder="NOVA/YOGI"
            />
          </div>

          <div>
            <label className="text-[11px] text-stone-400 block mb-1">Nomor WhatsApp</label>
            <div className="relative">
              <Phone className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-3" />
              <input
                type="text"
                value={invoice.client?.phone || ''}
                onChange={(e) =>
                  onChange({
                    ...invoice,
                    client: { ...invoice.client, phone: e.target.value },
                  })
                }
                className="w-full bg-stone-950 border border-stone-800 rounded-xl pl-9 pr-3 py-2 text-xs text-stone-200 focus:outline-none focus:border-amber-500 font-mono"
                placeholder="087736883306"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] text-stone-400 block mb-1">Domisili / Lokasi</label>
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-3" />
              <input
                type="text"
                value={invoice.client?.location || ''}
                onChange={(e) =>
                  onChange({
                    ...invoice,
                    client: { ...invoice.client, location: e.target.value },
                  })
                }
                className="w-full bg-stone-950 border border-stone-800 rounded-xl pl-9 pr-3 py-2 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                placeholder="Bale dan Resto Panghegar Purwakarta"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 4. Jadwal Pelaksanaan Acara */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs font-bold text-stone-400 uppercase tracking-wider">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-amber-500" />
            <span>Jadwal Pelaksanaan Acara</span>
          </div>
          <span className="text-[11px] text-stone-400 font-medium">
            Paket Terpilih:{' '}
            <strong className="text-amber-400 uppercase font-bold">
              [{invoice.packageCode || '03'}] {currentPkg.name}
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] text-stone-400 block mb-1">
              Tanggal Acara Pelaksanaan
            </label>
            <CalendarPicker
              value={invoice.event?.date || ''}
              onChange={(newDate) => handleEventChange('date', newDate)}
              label="Tanggal Acara Pelaksanaan"
              placeholder="Pilih Tanggal Acara..."
            />
          </div>

          <div>
            <label className="text-[11px] text-stone-400 block mb-1">
              Jam Acara (Mulai - Selesai)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={invoice.event?.timeStart || '10.00'}
                onChange={(e) => handleEventChange('timeStart', e.target.value)}
                className="w-full bg-stone-950 border border-stone-800 rounded-xl px-2 py-2 text-xs text-center font-mono text-stone-200 focus:outline-none focus:border-amber-500"
                placeholder="10.00"
              />
              <input
                type="text"
                value={invoice.event?.timeEnd || '14.00'}
                onChange={(e) => handleEventChange('timeEnd', e.target.value)}
                className="w-full bg-stone-950 border border-stone-800 rounded-xl px-2 py-2 text-xs text-center font-mono text-stone-200 focus:outline-none focus:border-amber-500"
                placeholder="14.00"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 5. Pohon Link Event Tamu (SmartLink Hari H) */}
      <div className="bg-stone-950 border border-stone-800 rounded-2xl p-4 space-y-3.5 shadow-md">
        <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-stone-800">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
            <Share2 className="w-4 h-4 text-amber-400" />
            <span>Pohon Link Event Tamu (SmartLink Hari H)</span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`https://photobo.pics/?event=${invoice.invoiceCode || invoice.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-lg transition"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Buka SmartLink ↗</span>
            </a>
          </div>
        </div>

        <p className="text-[11px] text-stone-400 leading-relaxed">
          Tautan portal Linktree khusus tamu undangan di lokasi acara (untuk dipasang pada akrilik meja stand photobooth).
        </p>

        <div className="space-y-3">
          <div>
            <label className="text-[11px] text-stone-400 block mb-1 font-semibold">
              Judul Tampilan Acara (Header Portal)
            </label>
            <input
              type="text"
              value={invoice.eventLinktree?.title || ''}
              onChange={(e) =>
                onChange({
                  ...invoice,
                  eventLinktree: {
                    ...(invoice.eventLinktree || {}),
                    title: e.target.value.toUpperCase(),
                  },
                })
              }
              className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200 focus:outline-none focus:border-amber-500 uppercase font-bold"
              placeholder={`THE SPECIAL EVENT OF ${invoice.client?.name || 'KLIEN'}`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-stone-400 block mb-1 font-semibold">
                📁 Link 1: Folder Google Drive (Download Foto & Video)
              </label>
              <input
                type="text"
                value={invoice.eventLinktree?.driveUrl || ''}
                onChange={(e) =>
                  onChange({
                    ...invoice,
                    eventLinktree: {
                      ...(invoice.eventLinktree || {}),
                      driveUrl: e.target.value,
                    },
                  })
                }
                className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                placeholder="https://drive.google.com/drive/folders/..."
              />
            </div>

            <div>
              <label className="text-[11px] text-stone-400 block mb-1 font-semibold">
                📸 Link 2: Price List & Form Order
              </label>
              <input
                type="text"
                value={invoice.eventLinktree?.orderUrl || ''}
                onChange={(e) =>
                  onChange({
                    ...invoice,
                    eventLinktree: {
                      ...(invoice.eventLinktree || {}),
                      orderUrl: e.target.value,
                    },
                  })
                }
                className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                placeholder="https://photobo.pics/?order=1"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 6. Tabel Item Transaksi & Kalkulator */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="text-xs font-bold text-stone-400 uppercase tracking-wider">
            Rincian Item Transaksi
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleAddItem('ADDITIONAL')}
              className="text-xs flex items-center gap-1 px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg transition"
            >
              <Plus className="w-3 h-3 text-amber-400" />
              <span>+ Transport</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddItem('DISCOUNT')}
              className="text-xs flex items-center gap-1 px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg transition"
            >
              <Percent className="w-3 h-3 text-emerald-400" />
              <span>+ Diskon Promo</span>
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {(invoice.items || []).map((item, index) => {
            const isPackage = index === 0;
            return (
              <div
                key={item.id || index}
                className="bg-stone-950 border border-stone-800 rounded-xl p-3 space-y-2.5"
              >
                {isPackage ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] text-stone-400 font-semibold block mb-1">
                          Pilihan Paket (Select)
                        </label>
                        <select
                          value={invoice.packageCode || '03'}
                          onChange={(e) => handlePackageChange(e.target.value)}
                          className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold text-amber-300 focus:outline-none focus:border-amber-500"
                        >
                          {availablePackages.map((pkg) => (
                            <option key={pkg.code} value={pkg.code}>
                              [{pkg.code}] {pkg.name} — Rp {pkg.defaultPrice.toLocaleString('id-ID')}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] text-stone-400 font-semibold block mb-1">
                          Jam Acara (Input Jam Saja)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={invoice.event?.timeStart || '10.00'}
                            onChange={(e) => handleEventChange('timeStart', e.target.value)}
                            className="w-full bg-stone-900 border border-stone-800 rounded-xl px-2 py-2 text-xs text-center font-mono text-stone-200 focus:outline-none focus:border-amber-500"
                            placeholder="10.00"
                          />
                          <span className="text-stone-500 font-bold">-</span>
                          <input
                            type="text"
                            value={invoice.event?.timeEnd || '14.00'}
                            onChange={(e) => handleEventChange('timeEnd', e.target.value)}
                            className="w-full bg-stone-900 border border-stone-800 rounded-xl px-2 py-2 text-xs text-center font-mono text-stone-200 focus:outline-none focus:border-amber-500"
                            placeholder="14.00"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Pratinjau Teks Format Nota */}
                    <div className="bg-stone-900/60 border border-stone-800/80 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 overflow-hidden text-ellipsis whitespace-nowrap">
                        <span className="text-[9px] bg-stone-800 text-stone-400 px-1.5 py-0.5 rounded font-mono uppercase font-bold shrink-0">
                          Format Nota
                        </span>
                        <span className="text-stone-300 font-medium truncate text-[11px]">
                          {currentPkg.name} • {currentPkg.printType} •{' '}
                          {invoice.event?.date
                            ? formatDateIndo(invoice.event.date)
                            : 'Tanggal Acara'}{' '}
                          • {invoice.event?.timeStart || '10.00'} -{' '}
                          {invoice.event?.timeEnd || '14.00'}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <label className="text-[10px] text-stone-500 block mb-0.5">
                        Deskripsi Item
                      </label>
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                        className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                        placeholder="Keterangan tambahan..."
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(index)}
                      className="text-stone-500 hover:text-red-400 p-1.5 mt-4 rounded-lg hover:bg-stone-900 transition"
                      title="Hapus baris"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-stone-500 block mb-0.5">Harga / Nilai</label>
                    <FormattedNumberInput
                      value={item.price}
                      onChange={(newVal) => handleItemChange(index, 'price', newVal)}
                      className="w-full bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs font-mono text-stone-200 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-stone-500 block mb-0.5">Jenis Tagihan</label>
                    <select
                      value={item.paymentType}
                      onChange={(e) => handleItemChange(index, 'paymentType', e.target.value)}
                      className="w-full bg-stone-900 border border-stone-800 rounded-lg px-2 py-1.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                    >
                      <option value="DOWN PAYMENT">DOWN PAYMENT</option>
                      <option value="PEMBAYARAN KE-2">PEMBAYARAN KE-2</option>
                      <option value="PELUNASAN">PELUNASAN</option>
                      <option value="ADDITIONAL">ADDITIONAL</option>
                      <option value="DISCOUNT">DISCOUNT</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] text-stone-500 block mb-0.5">
                      {isPackage ? 'Total Baris Tahap' : 'Total Baris'}
                    </label>
                    <FormattedNumberInput
                      value={item.amountPaid}
                      onChange={(newVal) => handleItemChange(index, 'amountPaid', newVal)}
                      className="w-full bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs font-mono text-stone-200 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Quick Summary Preview */}
        <div className="bg-stone-950 border border-amber-900/40 rounded-xl p-3 grid grid-cols-3 gap-2 text-center">
          <div>
            <span className="text-[10px] text-stone-500 block uppercase">Total Acara</span>
            <strong className="text-stone-100 font-mono text-xs sm:text-sm">
              {formatRupiah(grandTotal)}
            </strong>
          </div>
          <div>
            <span className="text-[10px] text-stone-500 block uppercase">Total Masuk</span>
            <strong className="text-emerald-400 font-mono text-xs sm:text-sm">
              {formatRupiah(totalPaid)}
            </strong>
          </div>
          <div>
            <span className="text-[10px] text-stone-500 block uppercase">Sisa Pelunasan</span>
            <strong
              className={`font-mono text-xs sm:text-sm ${
                isLunas ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {isLunas ? 'Rp 0' : formatRupiah(remaining)}
            </strong>
          </div>
        </div>
      </div>

      {/* Action Bar Form */}
      <div className="flex items-center justify-between pt-4 border-t border-stone-800 flex-wrap gap-3">
        <button
          type="button"
          onClick={onReset}
          className="text-xs text-stone-400 hover:text-stone-200 px-3 py-2 rounded-xl hover:bg-stone-800 transition"
        >
          Invoice Baru
        </button>

        <div className="flex items-center gap-2">
          {onViewPdf && (
            <button
              type="button"
              onClick={onViewPdf}
              className="lg:hidden px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs rounded-xl transition"
            >
              Lihat PDF ↗
            </button>
          )}

          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-amber-950/50 transition transform active:scale-95 disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4 text-stone-950" />
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default InvoiceForm;
