import { getSupabase } from './supabase';
import { PACKAGE_OPTIONS } from '../utils/invoiceCode';

export const DEFAULT_STUDIO_SETTINGS = {
  studioName: 'Photobo Studio',
  tagline: 'PHOTOBOOTH SPECIALIST',
  instagram: '@Photobo_Studio',
  whatsapp: '0811-1332-931',
  bankName: 'BCA',
  bankMethodLabel: 'BCA TRANSFER',
  bankAccountNumber: '7045166686',
  bankAccountHolder: 'Sasiera Diva P',
  terms: [
    'Down Payment minimal 20% dari Harga untuk booking jadwal',
    'Pelunasan Maksimal H-1 Tanggal Pelaksanaan',
  ],
  validityNote: 'Invoice ini adalah bukti pembayaran yang sah',
  promoDiscount: 200000,
  promoDiscountLabel: 'Promo Diskon Booking',
  isPromoActive: true,
  packages: PACKAGE_OPTIONS,
};

export const normalizeInvoicePayments = (inv) => {
  if (!inv) return inv;
  const grandTotal = Number(inv.summary?.grandTotal) || 0;
  const existingPayments = Array.isArray(inv.payments) ? inv.payments : [];

  if (existingPayments.length > 0) {
    const payments = existingPayments.map((p, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === existingPayments.length - 1;
      const defaultStageKey = isFirst ? 'DP_1' : isLast ? 'PELUNASAN' : `TERMIN_${idx + 1}`;
      const defaultTitle = isFirst
        ? 'Booking Fee (DP 1)'
        : isLast
        ? 'Pelunasan Final'
        : `Pembayaran Ke-${idx + 1}`;
      return {
        id: p.id || `pay-${idx + 1}`,
        stageKey: p.stageKey || defaultStageKey,
        stageCode: p.stageCode || String(idx + 1).padStart(2, '0'),
        title: p.title || defaultTitle,
        amount: Math.round(Number(p.amount) || 0),
        paidDate: p.paidDate || inv.invoiceDate || new Date().toISOString().split('T')[0],
        isPaid: Boolean(p.isPaid),
        method: p.method || inv.paymentMethod || 'BCA TRANSFER',
        note: p.note || '',
      };
    });

    const totalPaidSoFar = payments
      .filter((p) => p.isPaid)
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const remainingBalance = Math.max(0, grandTotal - totalPaidSoFar);
    const progressPercent =
      grandTotal > 0 ? Math.min(100, Math.round((totalPaidSoFar / grandTotal) * 100)) : 0;
    const isLunas = remainingBalance === 0 || progressPercent === 100;

    let paymentStatus = 'BELUM_BAYAR';
    if (isLunas) {
      paymentStatus = 'LUNAS';
    } else if (totalPaidSoFar > 0) {
      const paidStagesCount = payments.filter((p) => p.isPaid).length;
      paymentStatus = paidStagesCount > 1 ? 'CICILAN_2' : 'DP_DITERIMA';
    }

    return {
      ...inv,
      payments,
      summary: {
        ...(inv.summary || {}),
        grandTotal,
        totalPaidSoFar,
        remainingBalance,
        progressPercent,
      },
      paymentStatus,
    };
  }

  // Generate initial payments based on existing summary
  const totalPaid =
    Number(inv.summary?.totalPaidSoFar) || Number(inv.summary?.downPaymentPaid) || 0;
  const isLunas =
    inv.docType === 'BUKTI_LUNAS' ||
    (inv.summary?.remainingBalance !== undefined && Number(inv.summary.remainingBalance) === 0);
  const dpAmount =
    Number(inv.summary?.downPaymentPaid) ||
    Math.round((Number(inv.summary?.totalPackagePrice) || grandTotal) * 0.2);

  let payments = [];
  if (isLunas) {
    payments = [
      {
        id: 'pay-1',
        stageKey: 'DP_1',
        stageCode: '01',
        title: 'Booking Fee (DP 1)',
        amount: dpAmount > 0 && dpAmount < grandTotal ? dpAmount : Math.round(grandTotal * 0.2),
        paidDate: inv.invoiceDate || '2026-01-11',
        isPaid: true,
        method: inv.paymentMethod || 'BCA TRANSFER',
        note: 'Uang Muka 20%',
      },
      {
        id: 'pay-2',
        stageKey: 'PELUNASAN',
        stageCode: '02',
        title: 'Pelunasan Final',
        amount: Math.max(
          0,
          grandTotal - (dpAmount > 0 && dpAmount < grandTotal ? dpAmount : Math.round(grandTotal * 0.2))
        ),
        paidDate: inv.event?.date || inv.invoiceDate || '2026-01-11',
        isPaid: true,
        method: inv.paymentMethod || 'BCA TRANSFER',
        note: 'Pelunasan 100%',
      },
    ];
  } else {
    payments = [
      {
        id: 'pay-1',
        stageKey: 'DP_1',
        stageCode: '01',
        title: 'Booking Fee (DP 1)',
        amount: dpAmount,
        paidDate: inv.invoiceDate || '2026-11-07',
        isPaid: totalPaid > 0,
        method: inv.paymentMethod || 'BCA TRANSFER',
        note: 'Uang Muka Booking Jadwal',
      },
      {
        id: 'pay-2',
        stageKey: 'PELUNASAN',
        stageCode: '02',
        title: 'Pelunasan Final',
        amount: Math.max(0, grandTotal - dpAmount),
        paidDate: inv.event?.date || inv.invoiceDate || '2026-12-19',
        isPaid: false,
        method: inv.paymentMethod || 'BCA TRANSFER',
        note: 'Pelunasan Maksimal H-1 Acara',
      },
    ];
  }

  const totalPaidSoFar = payments
    .filter((p) => p.isPaid)
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const remainingBalance = Math.max(0, grandTotal - totalPaidSoFar);
  const progressPercent =
    grandTotal > 0 ? Math.min(100, Math.round((totalPaidSoFar / grandTotal) * 100)) : 0;

  return {
    ...inv,
    payments,
    summary: {
      ...(inv.summary || {}),
      grandTotal,
      totalPaidSoFar,
      remainingBalance,
      progressPercent,
    },
    paymentStatus: remainingBalance === 0 ? 'LUNAS' : totalPaidSoFar > 0 ? 'DP_DITERIMA' : 'BELUM_BAYAR',
  };
};

export const CANONICAL_NOVA_YOGI = {
  id: 'inv-nova-yogi-01',
  invoiceCode: 'INV 01.09/X/01/26',
  invoiceDate: '2026-11-07',
  docType: 'BUKTI_TERMIN_2',
  stageCode: '02',
  sequenceNumber: '09',
  packageCode: 'X',
  client: {
    name: 'NOVA/YOGI',
    phone: '087736883306',
    location: 'Bale dan Resto Panghegar Purwakarta',
  },
  event: {
    date: '2026-12-19',
    timeStart: '12.15',
    timeEnd: '14.15',
    durationHours: 2,
    printType: 'Unlimited 2R',
    packageName: 'Photobooth 2 Jam 2R',
  },
  items: [
    {
      id: 'item-1',
      description: 'Photobooth 2 Jam 2R\nUnlimited 2R\n19 Desember 2026\n12.15 - 14.15',
      price: 1600000,
      paymentType: 'DOWN PAYMENT',
      amountPaid: 800000,
    },
    {
      id: 'item-2',
      description: 'Promo Diskon Booking\ns.d. 31 Desember 2026',
      price: 300000,
      paymentType: 'DISCOUNT',
      amountPaid: -300000,
    },
  ],
  payments: [
    {
      id: 'pay-1',
      stageKey: 'DP_1',
      stageCode: '01',
      title: 'Booking Fee (DP 1)',
      amount: 300000,
      paidDate: '2026-11-07',
      isPaid: true,
      method: 'BCA TRANSFER',
      note: 'DP Awal Booking Tanggal',
    },
    {
      id: 'pay-2',
      stageKey: 'TERMIN_2',
      stageCode: '02',
      title: 'Pembayaran Ke-2 (Cicilan)',
      amount: 500000,
      paidDate: '2026-11-20',
      isPaid: true,
      method: 'BCA TRANSFER',
      note: 'Pembayaran Termin 2 Diterima',
    },
    {
      id: 'pay-3',
      stageKey: 'PELUNASAN',
      stageCode: '03',
      title: 'Pelunasan Final',
      amount: 500000,
      paidDate: '2026-12-19',
      isPaid: false,
      method: 'BCA TRANSFER',
      note: 'Pelunasan Maksimal H-1 Acara',
    },
  ],
  summary: {
    totalPackagePrice: 1600000,
    totalAdditionals: 0,
    totalDiscounts: 300000,
    grandTotal: 1300000,
    downPaymentPaid: 300000,
    totalPaidSoFar: 800000,
    remainingBalance: 500000,
    progressPercent: 62,
  },
  paymentMethod: 'BCA TRANSFER',
  accountNumber: 'BCA 7045166686',
  accountHolder: 'Sasiera Diva P',
  hasStamp: true,
  paymentStatus: 'CICILAN_2',
  notes: 'Pembayaran DP (Rp 300.000) dan Termin 2 (Rp 500.000) telah diterima. Sisa pelunasan Rp 500.000 sebelum acara.',
  eventLinktree: {
    slug: 'NovaYogi',
    title: 'THE SPECIAL EVENT OF NOVA & YOGI',
    subtitle: '19 Desember 2026 • Bale dan Resto Panghegar Purwakarta',
    welcomeText: 'Selamat datang di Photobooth! Silakan akses tautan foto dan informasi di bawah ini:',
    driveUrl: 'https://drive.google.com',
    orderUrl: 'https://photobo.pics/?order=1',
    instagramUrl: 'https://instagram.com/Photobo_Studio',
    links: [
      {
        id: 'link-1',
        title: 'Download Foto & Video Acara',
        subtitle: 'Akses seluruh softfile foto, video & GIF hasil cetak photobooth hari ini',
        url: 'https://drive.google.com',
        badge: 'Google Drive',
        iconType: 'drive',
      },
      {
        id: 'link-2',
        title: 'Price List & Booking Photobooth',
        subtitle: 'Tertarik sewa photobooth untuk acara Anda berikutnya? Lihat paket & promo',
        url: 'https://photobo.pics/?order=1',
        badge: 'Promo Booking',
        iconType: 'order',
      },
      {
        id: 'link-3',
        title: 'Instagram & Kirim Ucapan',
        subtitle: 'Ikuti karya terbaru @Photobo_Studio & berikan ulasan terbaik Anda',
        url: 'https://instagram.com/Photobo_Studio',
        badge: 'Instagram',
        iconType: 'instagram',
      },
    ],
  },
};

export const INITIAL_SAMPLE_INVOICES = [
  CANONICAL_NOVA_YOGI,
  {
    id: 'inv-vira-01',
    invoiceCode: 'INV 01.08/I/03/26',
    invoiceDate: '2026-01-11',
    docType: 'BUKTI_LUNAS',
    stageCode: '02',
    sequenceNumber: '08',
    packageCode: '03',
    client: {
      name: 'VIRA APRILIANII',
      phone: '0857-2489-4972',
      location: 'Purwakarta, Jawa Barat',
    },
    event: {
      date: '2026-05-10',
      timeStart: '10.00',
      timeEnd: '14.00',
      durationHours: 4,
      printType: 'Unlimited 2R',
      packageName: 'Photobooth 4 Hours',
    },
    items: [
      {
        id: 'item-1',
        description: 'Photobooth 4 Hours\nUnlimited 2R\n10 Mei 2026\n10.00 - 14.00',
        price: 2500000,
        paymentType: 'PELUNASAN',
        amountPaid: 2500000,
      },
      {
        id: 'item-2',
        description: 'Transportasi',
        price: 150000,
        paymentType: 'ADDITIONAL',
        amountPaid: 150000,
      },
      {
        id: 'item-3',
        description: 'Promo 2026\nBooking s.d 31 Jan 2026',
        price: -300000,
        paymentType: 'DISCOUNT',
        amountPaid: -300000,
      },
    ],
    payments: [
      {
        id: 'pay-1',
        stageKey: 'DP_1',
        stageCode: '01',
        title: 'Booking Fee (DP 1)',
        amount: 500000,
        paidDate: '2026-01-11',
        isPaid: true,
        method: 'BCA TRANSFER',
        note: 'DP 20% Diterima',
      },
      {
        id: 'pay-2',
        stageKey: 'PELUNASAN',
        stageCode: '02',
        title: 'Pelunasan Final',
        amount: 1850000,
        paidDate: '2026-05-09',
        isPaid: true,
        method: 'BCA TRANSFER',
        note: 'Lunas 100%',
      },
    ],
    summary: {
      totalPackagePrice: 2500000,
      totalAdditionals: 150000,
      totalDiscounts: 300000,
      grandTotal: 2350000,
      downPaymentPaid: 500000,
      totalPaidSoFar: 2350000,
      remainingBalance: 0,
      progressPercent: 100,
    },
    paymentMethod: 'BCA TRANSFER',
    accountNumber: 'BCA 7045166686',
    accountHolder: 'Sasiera Diva P',
    hasStamp: true,
    paymentStatus: 'LUNAS',
    createdAt: '2026-01-11T10:00:00.000Z',
  },
  {
    id: 'inv-eka-02',
    invoiceCode: 'INV 01.02/III/03/26',
    invoiceDate: '2026-03-07',
    docType: 'BUKTI_LUNAS',
    stageCode: '02',
    sequenceNumber: '02',
    packageCode: '03',
    client: {
      name: 'EKA APRIYANI',
      phone: '0857-2489-4972',
      location: 'Purwakarta, Jawa Barat',
    },
    event: {
      date: '2026-04-04',
      timeStart: '10.00',
      timeEnd: '14.00',
      durationHours: 4,
      printType: 'Unlimited 2R',
      packageName: 'Photobooth 4 Hours',
    },
    items: [
      {
        id: 'item-1',
        description: 'Photobooth 4 Hours\nUnlimited 2R\n4 April 2026\n10.00 - 14.00',
        price: 2500000,
        paymentType: 'PELUNASAN',
        amountPaid: 2500000,
      },
      {
        id: 'item-2',
        description: 'Promo 2026\nBooking s.d 31 Mar 2026',
        price: 300000,
        paymentType: 'DISCOUNT',
        amountPaid: -300000,
      },
      {
        id: 'item-3',
        description: 'Voucher THR',
        price: 200000,
        paymentType: 'DISCOUNT',
        amountPaid: -200000,
      },
    ],
    payments: [
      {
        id: 'pay-1',
        stageKey: 'DP_1',
        stageCode: '01',
        title: 'Booking Fee (DP 1)',
        amount: 1000000,
        paidDate: '2026-03-07',
        isPaid: true,
        method: 'BCA TRANSFER',
        note: 'DP Booking Diterima',
      },
      {
        id: 'pay-2',
        stageKey: 'PELUNASAN',
        stageCode: '02',
        title: 'Pelunasan Final',
        amount: 1000000,
        paidDate: '2026-04-03',
        isPaid: true,
        method: 'BCA TRANSFER',
        note: 'Lunas 100%',
      },
    ],
    summary: {
      totalPackagePrice: 2500000,
      totalAdditionals: 0,
      totalDiscounts: 500000,
      grandTotal: 2000000,
      downPaymentPaid: 1000000,
      totalPaidSoFar: 2000000,
      remainingBalance: 0,
      progressPercent: 100,
    },
    paymentMethod: 'BCA TRANSFER',
    accountNumber: 'BCA 7045166686',
    accountHolder: 'Sasiera Diva P',
    hasStamp: true,
    paymentStatus: 'LUNAS',
    createdAt: '2026-03-07T10:00:00.000Z',
  },
  {
    id: 'inv-despiana-03',
    invoiceCode: 'INV 02.03/I/11/26',
    invoiceDate: '2026-02-18',
    docType: 'BUKTI_LUNAS',
    stageCode: '02',
    sequenceNumber: '03',
    packageCode: '11',
    client: {
      name: 'DESPIANA NURSYIFA K',
      phone: '0821-2331-4026',
      location: 'Karawang, Jawa Barat',
    },
    event: {
      date: '2026-04-25',
      timeStart: '11.00',
      timeEnd: '14.00',
      durationHours: 3,
      printType: 'Unlimited 2R',
      packageName: 'Photobooth 3 Hours',
    },
    items: [
      {
        id: 'item-1',
        description: 'Photobooth 3 Hours\nUnlimited 2R\n25 April 2026\n11.00 - 14.00',
        price: 2000000,
        paymentType: 'PELUNASAN',
        amountPaid: 2000000,
      },
      {
        id: 'item-2',
        description: 'Promo 2026\nBooking s.d 28 Feb 2026',
        price: 300000,
        paymentType: 'DISCOUNT',
        amountPaid: -300000,
      },
    ],
    payments: [
      {
        id: 'pay-1',
        stageKey: 'DP_1',
        stageCode: '01',
        title: 'Booking Fee (DP 1)',
        amount: 400000,
        paidDate: '2026-02-18',
        isPaid: true,
        method: 'BCA TRANSFER',
        note: 'DP Booking Diterima',
      },
      {
        id: 'pay-2',
        stageKey: 'PELUNASAN',
        stageCode: '02',
        title: 'Pelunasan Final',
        amount: 1300000,
        paidDate: '2026-04-24',
        isPaid: true,
        method: 'BCA TRANSFER',
        note: 'Lunas 100%',
      },
    ],
    summary: {
      totalPackagePrice: 2000000,
      totalAdditionals: 0,
      totalDiscounts: 300000,
      grandTotal: 1700000,
      downPaymentPaid: 400000,
      totalPaidSoFar: 1700000,
      remainingBalance: 0,
      progressPercent: 100,
    },
    paymentMethod: 'BCA TRANSFER',
    accountNumber: 'BCA 7045166686',
    accountHolder: 'Sasiera Diva P',
    hasStamp: true,
    paymentStatus: 'LUNAS',
    createdAt: '2026-02-18T10:00:00.000Z',
  },
];

export const isNovaYogi = (inv) => {
  if (!inv) return false;
  const name = (inv.client?.name || '').toUpperCase();
  const phone = (inv.client?.phone || '').replace(/\D/g, '');
  const id = (inv.id || '').toLowerCase();
  const code = (inv.invoiceCode || '').toUpperCase();
  return (
    name.includes('NOVA') ||
    name.includes('YOGI') ||
    phone.includes('87736883306') ||
    id.includes('nova') ||
    id.includes('yogi') ||
    code.includes('01.09/X')
  );
};

export const makeInvoiceLunas = (inv) => {
  if (!inv) return inv;
  const grandTotal = Number(inv.summary?.grandTotal) || 0;
  const existingPayments =
    Array.isArray(inv.payments) && inv.payments.length > 0
      ? inv.payments
      : normalizeInvoicePayments(inv).payments;

  const payments = existingPayments.map((p) => ({
    ...p,
    isPaid: true,
  }));

  return {
    ...inv,
    docType: 'BUKTI_LUNAS',
    hasStamp: true,
    payments,
    summary: {
      ...(inv.summary || {}),
      grandTotal,
      totalPaidSoFar: grandTotal,
      remainingBalance: 0,
      progressPercent: 100,
    },
    paymentStatus: 'LUNAS',
  };
};

export const sanitizeAndDeduplicateInvoices = (invoices) => {
  if (!Array.isArray(invoices) || invoices.length === 0) {
    return INITIAL_SAMPLE_INVOICES;
  }

  const result = [];
  let novaYogiAdded = false;

  for (const inv of invoices) {
    if (!inv) continue;

    if (isNovaYogi(inv)) {
      if (!novaYogiAdded) {
        // Keep ONLY 1 Nova/Yogi entry with DP and 2nd payment done, not yet lunas
        const mergedNova = {
          ...CANONICAL_NOVA_YOGI,
          eventLinktree: inv.eventLinktree || CANONICAL_NOVA_YOGI.eventLinktree,
        };
        result.push(mergedNova);
        novaYogiAdded = true;
      }
      // Any additional duplicate copy of Nova/Yogi is dropped
    } else {
      // Per user instruction: all other invoices are already LUNAS and finished
      result.push(makeInvoiceLunas(inv));
    }
  }

  // If Nova/Yogi was not in the list, ensure canonical Nova/Yogi is present at top
  if (!novaYogiAdded) {
    result.unshift(CANONICAL_NOVA_YOGI);
  }

  // Deduplicate any other exact duplicate entries
  const seenKeys = new Set();
  const uniqueResult = [];
  for (const inv of result) {
    const key = (inv.client?.name || inv.invoiceCode || inv.id).trim().toUpperCase();
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      uniqueResult.push(inv);
    }
  }

  return uniqueResult;
};

const ALL_STORAGE_KEYS = [
  'photobo_invoices_v5',
  'photobo_invoices_v4',
  'photobo_invoices_v3',
  'photobo_invoices_v2',
  'photobo_invoices_v1',
  'photobo_invoices',
];

const ALL_SETTINGS_KEYS = [
  'photobo_settings_v5',
  'photobo_settings_v4',
  'photobo_settings_v3',
  'photobo_settings_v2',
  'photobo_settings_v1',
  'photobo_settings',
];

const SYNC_FLAG_KEY = 'photobo_sync_novayogi_lunas_v2026_11_30';

export const loadInvoices = async () => {
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('invoices')
        .select('*')
        .order('createdAt', { ascending: false });
      if (!error && data && data.length > 0) {
        return sanitizeAndDeduplicateInvoices(data);
      }
    } catch (err) {
      console.warn('Supabase fetch error, fallback to local:', err);
    }
  }

  // Scan and gather invoices from all previous storage versions to guarantee 0 data loss
  const invoiceMap = new Map();

  // 1. First add initial sample invoices as baseline
  INITIAL_SAMPLE_INVOICES.forEach((inv) => {
    const key = inv.invoiceCode || inv.id;
    if (key) invoiceMap.set(key, inv);
  });

  // 2. Then load from all localStorage keys (newer keys override older ones)
  const reversedKeys = [...ALL_STORAGE_KEYS].reverse();
  reversedKeys.forEach((storageKey) => {
    try {
      const local = localStorage.getItem(storageKey);
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) {
          parsed.forEach((inv) => {
            const key = inv.invoiceCode || inv.id;
            if (key) {
              invoiceMap.set(key, inv);
            }
          });
        }
      }
    } catch (_) {}
  });

  const rawInvoices = Array.from(invoiceMap.values()).map(normalizeInvoicePayments);

  // Apply automatic deduplication and status synchronization
  const mergedInvoices = sanitizeAndDeduplicateInvoices(rawInvoices);

  // Re-save sanitized result to all keys to keep storage clean and synchronized
  ALL_STORAGE_KEYS.forEach((k) => {
    try {
      localStorage.setItem(k, JSON.stringify(mergedInvoices));
    } catch (_) {}
  });

  try {
    localStorage.setItem(SYNC_FLAG_KEY, 'true');
  } catch (_) {}

  return mergedInvoices;
};

export const saveInvoice = async (invoice) => {
  const normalized = normalizeInvoicePayments(invoice);
  const current = await loadInvoices();
  const existsIndex = current.findIndex((item) => {
    if (isNovaYogi(item) && isNovaYogi(normalized)) return true;
    return item.id === normalized.id || item.invoiceCode === normalized.invoiceCode;
  });

  let updated;
  if (existsIndex >= 0) {
    updated = [...current];
    updated[existsIndex] = { ...normalized, updatedAt: new Date().toISOString() };
  } else {
    updated = [{ ...normalized, createdAt: new Date().toISOString() }, ...current];
  }

  const finalInvoices = sanitizeAndDeduplicateInvoices(updated);

  ALL_STORAGE_KEYS.forEach((k) => {
    try {
      localStorage.setItem(k, JSON.stringify(finalInvoices));
    } catch (_) {}
  });

  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase.from('invoices').upsert(normalized);
    } catch (err) {
      console.warn('Supabase sync error:', err);
    }
  }

  return finalInvoices;
};

export const deleteInvoice = async (id) => {
  const current = await loadInvoices();
  const updated = current.filter((item) => item.id !== id && item.invoiceCode !== id);

  ALL_STORAGE_KEYS.forEach((k) => {
    try {
      localStorage.setItem(k, JSON.stringify(updated));
    } catch (_) {}
  });

  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase.from('invoices').delete().eq('id', id);
    } catch (err) {
      console.warn('Supabase delete error:', err);
    }
  }

  return updated;
};

export const loadSettings = () => {
  let foundSettings = null;
  for (const k of ALL_SETTINGS_KEYS) {
    try {
      const local = localStorage.getItem(k);
      if (local) {
        const parsed = JSON.parse(local);
        if (parsed && typeof parsed === 'object') {
          foundSettings = parsed;
          break;
        }
      }
    } catch (_) {}
  }

  const merged = {
    ...DEFAULT_STUDIO_SETTINGS,
    ...(foundSettings || {}),
    packages: Array.isArray(foundSettings?.packages) && foundSettings.packages.length > 0
      ? foundSettings.packages
      : DEFAULT_STUDIO_SETTINGS.packages,
  };

  ALL_SETTINGS_KEYS.forEach((k) => {
    try {
      localStorage.setItem(k, JSON.stringify(merged));
    } catch (_) {}
  });

  return merged;
};

export const saveSettings = (newSettings) => {
  const merged = { ...DEFAULT_STUDIO_SETTINGS, ...newSettings };
  ALL_SETTINGS_KEYS.forEach((k) => {
    try {
      localStorage.setItem(k, JSON.stringify(merged));
    } catch (_) {}
  });
  return merged;
};
