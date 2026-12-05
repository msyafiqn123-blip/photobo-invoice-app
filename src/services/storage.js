import { getSupabase, resetSupabaseClient } from './supabase';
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
        downPaymentPaid: payments[0]?.amount ?? inv.summary?.downPaymentPaid ?? 0,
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
  invoiceCode: 'INV 02.09/X/26',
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
      paymentType: 'PEMBAYARAN KE-2',
      amountPaid: 500000,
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
      amount: 240000,
      paidDate: '2026-11-07',
      isPaid: true,
      method: 'BCA TRANSFER',
      note: 'DP Awal Booking Tanggal',
    },
    {
      id: 'pay-2',
      stageKey: 'TERMIN_2',
      stageCode: '02',
      title: 'Pembayaran Ke-2',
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
      amount: 560000,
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
    downPaymentPaid: 240000,
    totalPaidSoFar: 740000,
    remainingBalance: 560000,
    progressPercent: 57,
  },
  paymentMethod: 'BCA TRANSFER',
  accountNumber: 'BCA 7045166686',
  accountHolder: 'Sasiera Diva P',
  hasStamp: true,
  paymentStatus: 'CICILAN_2',
  notes: 'Pembayaran DP (Rp 240.000) dan Termin 2 (Rp 500.000) telah diterima. Sisa pelunasan Rp 560.000 sebelum acara.',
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
  {
    id: 'inv-sherly-09',
    invoiceCode: 'INV 02.09/X/02/26',
    invoiceDate: '2026-11-30',
    docType: 'BUKTI_LUNAS',
    stageCode: '02',
    sequenceNumber: '09',
    packageCode: '02',
    client: {
      name: 'SHERLY KUSUMA W',
      phone: '0812-9676-2941',
      location: 'Sindangreret Karawang',
    },
    event: {
      date: '2026-12-05',
      timeStart: '10.00',
      timeEnd: '13.00',
      durationHours: 3,
      printType: 'Unlimited 2R',
      packageName: 'Photobooth 3 Hours',
    },
    items: [
      {
        id: 'item-1',
        description: 'Photobooth 3 Hours\nUnlimited 2R\n5 Desember 2026\n10.00 - 13.00',
        price: 2100000,
        paymentType: 'PELUNASAN',
        amountPaid: 1800000,
      },
      {
        id: 'item-2',
        description: 'Promo 2026 Booking s.d 31 Jul 2026',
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
        amount: 420000,
        paidDate: '2026-11-30',
        isPaid: true,
        method: 'BCA TRANSFER',
        note: 'DP 20% Diterima',
      },
      {
        id: 'pay-2',
        stageKey: 'PELUNASAN',
        stageCode: '02',
        title: 'Pelunasan Final',
        amount: 1380000,
        paidDate: '2026-11-30',
        isPaid: true,
        method: 'BCA TRANSFER',
        note: 'Lunas 100%',
      },
    ],
    summary: {
      totalPackagePrice: 2100000,
      totalAdditionals: 0,
      totalDiscounts: 300000,
      grandTotal: 1800000,
      downPaymentPaid: 420000,
      totalPaidSoFar: 1800000,
      remainingBalance: 0,
      progressPercent: 100,
    },
    paymentMethod: 'BCA TRANSFER',
    accountNumber: 'BCA 7045166686',
    accountHolder: 'Sasiera Diva P',
    hasStamp: true,
    paymentStatus: 'LUNAS',
    notes: 'Pelunasan 100% telah diterima.',
    eventLinktree: {
      slug: 'Sherly',
      title: 'THE SPECIAL EVENT OF SHERLY',
      subtitle: '5 Desember 2026 • Sindangreret Karawang',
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
    createdAt: '2026-11-30T10:00:00.000Z',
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
    code.includes('01.09/X') ||
    code.includes('02.09/X')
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
    return INITIAL_SAMPLE_INVOICES.map(normalizeInvoicePayments);
  }

  const seenKeys = new Set();
  const result = [];
  let novaYogiAdded = false;

  for (const inv of invoices) {
    if (!inv) continue;

    const normalized = normalizeInvoicePayments(inv);

    if (isNovaYogi(normalized)) {
      if (!novaYogiAdded) {
        // Keep ONLY 1 Nova/Yogi entry - ALWAYS preserve the user's updated invoice & payment amounts!
        result.push(normalized);
        novaYogiAdded = true;
        seenKeys.add('NOVA_YOGI');
      }
      // Any additional duplicate copy is dropped
    } else {
      const key = (normalized.id || normalized.invoiceCode || normalized.client?.name || '').trim().toUpperCase();
      if (key && !seenKeys.has(key)) {
        seenKeys.add(key);
        result.push(normalized);
      }
    }
  }

  // If Nova/Yogi was not in the list at all, ensure canonical Nova/Yogi is added
  if (!novaYogiAdded) {
    result.unshift(normalizeInvoicePayments(CANONICAL_NOVA_YOGI));
  }

  return result;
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

const toSupabaseInvoicePayload = (inv) => ({
  id: inv.id,
  invoiceCode: inv.invoiceCode || '',
  invoiceDate: inv.invoiceDate || new Date().toISOString().split('T')[0],
  docType: inv.docType || 'TAGIHAN_DP',
  stageCode: inv.stageCode || '01',
  sequenceNumber: inv.sequenceNumber || '01',
  methodCode: inv.methodCode || '02',
  packageCode: inv.packageCode || '03',
  client: inv.client || {},
  event: inv.event || {},
  items: inv.items || [],
  payments: inv.payments || [],
  summary: inv.summary || {},
  paymentMethod: inv.paymentMethod || 'BCA TRANSFER',
  accountNumber: inv.accountNumber || 'BCA 7045166686',
  accountHolder: inv.accountHolder || 'Sasiera Diva P',
  hasStamp: inv.hasStamp !== false,
  paymentStatus: inv.paymentStatus || 'BELUM_BAYAR',
  notes: inv.notes || '',
  eventLinktree: inv.eventLinktree || null,
  createdAt: inv.createdAt || new Date().toISOString(),
  updatedAt: inv.updatedAt || new Date().toISOString(),
});

const readLocalInvoices = () => {
  let storedList = null;
  for (const storageKey of ALL_STORAGE_KEYS) {
    try {
      const local = localStorage.getItem(storageKey);
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed) && parsed.length > 0) {
          storedList = parsed;
          break;
        }
      }
    } catch (_) {}
  }

  let baseInvoices = [];
  if (Array.isArray(storedList) && storedList.length > 0) {
    baseInvoices = storedList.map((inv) => {
      if (isNovaYogi(inv)) {
        const dpStage = inv.payments?.[0];
        if (dpStage && dpStage.amount === 300000 && (Number(inv.summary?.grandTotal) || 1300000) === 1300000) {
          return {
            ...inv,
            payments: (inv.payments || []).map((p, i) => {
              if (i === 0) return { ...p, amount: 240000 };
              if (i === 2) return { ...p, amount: 560000 };
              return p;
            }),
            summary: {
              ...(inv.summary || {}),
              downPaymentPaid: 240000,
              totalPaidSoFar: 740000,
              remainingBalance: 560000,
              progressPercent: 57,
            },
          };
        }
      }
      return inv;
    });
  } else {
    baseInvoices = [...INITIAL_SAMPLE_INVOICES];
  }

  const existingKeys = new Set(
    baseInvoices.map((inv) =>
      isNovaYogi(inv)
        ? 'NOVA_YOGI'
        : (inv.id || inv.invoiceCode || inv.client?.name || '').trim().toUpperCase()
    )
  );

  INITIAL_SAMPLE_INVOICES.forEach((sample) => {
    const key = isNovaYogi(sample)
      ? 'NOVA_YOGI'
      : (sample.id || sample.invoiceCode || sample.client?.name || '').trim().toUpperCase();
    if (key && !existingKeys.has(key)) {
      baseInvoices.push(sample);
      existingKeys.add(key);
    }
  });

  return sanitizeAndDeduplicateInvoices(baseInvoices);
};

const writeLocalInvoices = (list) => {
  ALL_STORAGE_KEYS.forEach((k) => {
    try {
      localStorage.setItem(k, JSON.stringify(list));
    } catch (_) {}
  });
};

export const loadInvoices = async () => {
  const localInvoices = readLocalInvoices();
  const supabase = getSupabase();

  if (supabase) {
    try {
      const { data: remoteData, error } = await supabase
        .from('invoices')
        .select('*')
        .order('createdAt', { ascending: false });

      if (!error && Array.isArray(remoteData)) {
        if (remoteData.length === 0) {
          // Database is fresh: seed all local invoices into Supabase
          const payloads = localInvoices.map(toSupabaseInvoicePayload);
          await supabase.from('invoices').upsert(payloads);
          writeLocalInvoices(localInvoices);
          return localInvoices;
        }

        // Merge remote & local by ID, keeping whichever has newer updatedAt
        const mapById = new Map();
        remoteData.forEach((r) => {
          if (r && r.id) mapById.set(r.id, r);
        });

        const missingInRemote = [];
        localInvoices.forEach((l) => {
          if (!l || !l.id) return;
          const existing = mapById.get(l.id);
          if (!existing) {
            // Do not duplicate Nova/Yogi if already present under another ID
            if (!(isNovaYogi(l) && remoteData.some(isNovaYogi))) {
              mapById.set(l.id, l);
              missingInRemote.push(toSupabaseInvoicePayload(l));
            }
          } else {
            const localTime = new Date(l.updatedAt || l.createdAt || 0).getTime();
            const remoteTime = new Date(existing.updatedAt || existing.createdAt || 0).getTime();
            if (localTime > remoteTime) {
              mapById.set(l.id, l);
              missingInRemote.push(toSupabaseInvoicePayload(l));
            }
          }
        });

        if (missingInRemote.length > 0) {
          try {
            await supabase.from('invoices').upsert(missingInRemote);
          } catch (_) {}
        }

        const merged = sanitizeAndDeduplicateInvoices(Array.from(mapById.values()));
        writeLocalInvoices(merged);
        return merged;
      }
    } catch (err) {
      console.warn('Supabase fetch error, fallback to local:', err);
    }
  }

  writeLocalInvoices(localInvoices);
  try {
    localStorage.setItem(SYNC_FLAG_KEY, 'true');
  } catch (_) {}

  return localInvoices;
};

export const saveInvoice = async (invoice) => {
  const normalized = normalizeInvoicePayments(invoice);
  const nowIso = new Date().toISOString();
  const stamped = {
    ...normalized,
    createdAt: normalized.createdAt || nowIso,
    updatedAt: nowIso,
  };

  // Read current local first to avoid race condition overwrite
  const current = readLocalInvoices();
  const existsIndex = current.findIndex((item) => {
    if (isNovaYogi(item) && isNovaYogi(stamped)) return true;
    return item.id === stamped.id;
  });

  let updated;
  if (existsIndex >= 0) {
    updated = [...current];
    updated[existsIndex] = stamped;
  } else {
    updated = [stamped, ...current];
  }

  const finalInvoices = sanitizeAndDeduplicateInvoices(updated);
  writeLocalInvoices(finalInvoices);

  const supabase = getSupabase();
  if (supabase) {
    try {
      const { error } = await supabase
        .from('invoices')
        .upsert(toSupabaseInvoicePayload(stamped));
      if (error) {
        console.warn('Supabase upsert warning:', error.message);
      }
    } catch (err) {
      console.warn('Supabase sync error:', err);
    }
  }

  return finalInvoices;
};

export const deleteInvoice = async (id) => {
  const current = readLocalInvoices();
  const updated = current.filter((item) => item.id !== id && item.invoiceCode !== id);
  writeLocalInvoices(updated);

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

export const loadSettingsFromCloud = async () => {
  const localSettings = loadSettings();
  const supabase = getSupabase();
  if (!supabase) return localSettings;

  try {
    const { data, error } = await supabase
      .from('studio_settings')
      .select('data')
      .eq('id', 'default')
      .maybeSingle();

    if (!error && data?.data) {
      const merged = {
        ...DEFAULT_STUDIO_SETTINGS,
        ...data.data,
        packages:
          Array.isArray(data.data.packages) && data.data.packages.length > 0
            ? data.data.packages
            : localSettings.packages,
      };
      ALL_SETTINGS_KEYS.forEach((k) => {
        try {
          localStorage.setItem(k, JSON.stringify(merged));
        } catch (_) {}
      });
      return merged;
    }
  } catch (_) {}
  return localSettings;
};

export const saveSettings = (newSettings) => {
  const merged = { ...DEFAULT_STUDIO_SETTINGS, ...newSettings };
  ALL_SETTINGS_KEYS.forEach((k) => {
    try {
      localStorage.setItem(k, JSON.stringify(merged));
    } catch (_) {}
  });

  const supabase = getSupabase();
  if (supabase) {
    supabase
      .from('studio_settings')
      .upsert({ id: 'default', data: merged, updatedAt: new Date().toISOString() })
      .then(() => {})
      .catch(() => {});
  }

  return merged;
};

export const syncAllLocalToSupabase = async () => {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error('Konfigurasi Supabase belum diisi.');
  }

  const localInvoices = readLocalInvoices();
  const payloads = localInvoices.map(toSupabaseInvoicePayload);
  const { error: invErr } = await supabase.from('invoices').upsert(payloads);
  if (invErr) throw new Error(invErr.message);

  const localSettings = loadSettings();
  await supabase
    .from('studio_settings')
    .upsert({ id: 'default', data: localSettings, updatedAt: new Date().toISOString() })
    .catch(() => {});

  return loadInvoices();
};

export const testAndSaveSupabaseConfig = async (url, key) => {
  const cleanUrl = (url || '').trim();
  const cleanKey = (key || '').trim();

  if (!cleanUrl || !cleanKey) {
    localStorage.removeItem('photobo_supabase_url');
    localStorage.removeItem('photobo_supabase_key');
    resetSupabaseClient();
    return { connected: false, invoices: readLocalInvoices() };
  }

  localStorage.setItem('photobo_supabase_url', cleanUrl);
  localStorage.setItem('photobo_supabase_key', cleanKey);
  resetSupabaseClient();

  const supabase = getSupabase();
  if (!supabase) throw new Error('URL atau Anon Key Supabase tidak valid.');

  const { error } = await supabase.from('invoices').select('id').limit(1);
  if (error) {
    throw new Error(`Gagal terhubung ke tabel invoices: ${error.message}`);
  }

  const synced = await syncAllLocalToSupabase();
  return { connected: true, invoices: synced };
};

export const exportBackupPayload = () => ({
  app: 'photobo-invoice-app',
  exportedAt: new Date().toISOString(),
  invoices: readLocalInvoices(),
  settings: loadSettings(),
});

export const importBackupPayload = async (payload) => {
  if (!payload || !Array.isArray(payload.invoices)) {
    throw new Error('Format file backup tidak valid.');
  }
  const merged = sanitizeAndDeduplicateInvoices(payload.invoices);
  writeLocalInvoices(merged);

  let updatedSettings = loadSettings();
  if (payload.settings && typeof payload.settings === 'object') {
    updatedSettings = saveSettings(payload.settings);
  }

  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase.from('invoices').upsert(merged.map(toSupabaseInvoicePayload));
    } catch (_) {}
  }

  return { invoices: merged, settings: updatedSettings };
};
