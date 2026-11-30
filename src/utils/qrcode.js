import QRCode from 'qrcode';
import { INITIAL_SAMPLE_INVOICES } from '../services/storage';

// Helper to encode string to UTF-8 base64url
export const encodeBase64Url = (str) => {
  try {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  } catch (e) {
    return encodeURIComponent(str);
  }
};

// Helper to decode UTF-8 base64url
export const decodeBase64Url = (base64url) => {
  try {
    let base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch (e) {
    return decodeURIComponent(base64url);
  }
};

/**
 * Generate ultra-short verification link so the resulting QR code matrix
 * has minimal dot density (Version 3/4) and scans effortlessly on any mobile camera.
 */
export const getVerificationUrl = (invoice) => {
  if (!invoice) return 'https://photobo.pics/';

  const baseUrl = 'https://photobo.pics/';

  const isLunas =
    invoice.docType === 'BUKTI_LUNAS' ||
    (invoice.summary?.remainingBalance !== undefined && Number(invoice.summary?.remainingBalance) === 0);

  // Compact code: e.g. "INV 01.09/X/01/26" -> "01.09-X-01-26"
  const rawCode = (invoice.invoiceCode || '').trim();
  const cleanCode = rawCode.replace(/^INV\s*/i, '').replace(/\//g, '-');

  // Client name (shortened/clean without special characters)
  const rawName = (invoice.client?.name || 'Klien').trim();
  const name = rawName.replace(/[\/\\]/g, '-').replace(/\s+/g, ' ');

  // Amounts in thousands (k) to dramatically reduce character length
  const grandTotal = Number(invoice.summary?.grandTotal) || 0;
  const totalPaid = Number(invoice.summary?.totalPaidSoFar) || (isLunas ? grandTotal : 0);
  const totK = Math.round(grandTotal / 1000);
  const paidK = Math.round(totalPaid / 1000);

  // Status code: L (Lunas 100%), T2 (Termin 2 / Cicilan), DP (DP Masuk), D (Draft)
  let st = 'D';
  if (isLunas || totalPaid >= grandTotal) {
    st = 'L';
  } else if (
    invoice.docType === 'BUKTI_TERMIN_2' ||
    (Array.isArray(invoice.payments) && invoice.payments.filter((p) => p.isPaid).length > 1)
  ) {
    st = 'T2';
  } else if (totalPaid > 0 || invoice.docType === 'BUKTI_DP') {
    st = 'DP';
  }

  // Event date (YYYY-MM-DD or empty)
  const date = (invoice.event?.date || '').trim();
  const pkgCode = (invoice.packageCode || '03').trim();

  // Concise format: cleanCode~name~totK~paidK~st~date~pkgCode (typically only ~55-68 characters)
  const fields = [
    encodeURIComponent(cleanCode),
    encodeURIComponent(name),
    totK,
    paidK,
    st,
    date,
    pkgCode,
  ];

  return `${baseUrl}?v=${fields.join('~')}`;
};

export const parseVerificationData = (searchParams) => {
  const v = searchParams.get('v');
  if (v) {
    // 1. Format delimited by '~'
    if (v.includes('~')) {
      const parts = v.split('~');

      // Check if it's the new ultra-concise format (parts.length <= 8)
      if (parts.length <= 8) {
        try {
          const rawCode = decodeURIComponent(parts[0] || '').trim();
          let invoiceCode = rawCode;
          if (invoiceCode && !invoiceCode.toUpperCase().startsWith('INV')) {
            invoiceCode = `INV ${invoiceCode.replace(/-/g, '/')}`;
          }

          const clientName = decodeURIComponent(parts[1] || '').trim().replace(/-/g, '/') || 'Klien';
          const grandTotal = (Number(parts[2]) || 0) * 1000;
          let totalPaid = (Number(parts[3]) || 0) * 1000;
          const statusCode = (parts[4] || 'DP').trim().toUpperCase();
          const eventDate = parts[5] || '';
          const packageCode = parts[6] || '03';

          const isLunas = statusCode === 'L' || totalPaid >= grandTotal;
          if (isLunas && totalPaid === 0) totalPaid = grandTotal;
          const remainingBalance = isLunas ? 0 : Math.max(0, grandTotal - totalPaid);
          const progressPercent = grandTotal > 0 ? Math.min(100, Math.round((totalPaid / grandTotal) * 100)) : 0;

          // Check if invoice exists in storage or initial sample invoices for rich details
          let storedInvoice = null;
          try {
            const local =
              typeof window !== 'undefined'
                ? JSON.parse(
                    localStorage.getItem('photobo_invoices_v5') ||
                    localStorage.getItem('photobo_invoices_v4') ||
                    '[]'
                  )
                : [];
            const allCandidates = [...local, ...(INITIAL_SAMPLE_INVOICES || [])];
            const cleanTarget = rawCode.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
            storedInvoice = allCandidates.find((inv) => {
              const codeC = (inv.invoiceCode || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
              const nameC = (inv.client?.name || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
              return (
                cleanTarget && (codeC.includes(cleanTarget) || cleanTarget.includes(codeC))
              ) || (nameC && nameC === clientName.toLowerCase().replace(/[^a-zA-Z0-9]/g, ''));
            });
          } catch (_) {}

          if (storedInvoice) {
            return {
              id: storedInvoice.id,
              invoiceCode: storedInvoice.invoiceCode || invoiceCode,
              clientName: storedInvoice.client?.name || clientName,
              clientPhone: storedInvoice.client?.phone || '',
              clientLocation: storedInvoice.client?.location || '',
              eventDate: storedInvoice.event?.date || eventDate,
              packageName: storedInvoice.event?.packageName || 'Photobooth',
              printType: storedInvoice.event?.printType || 'Unlimited 2R',
              packagePrice: storedInvoice.summary?.totalPackagePrice || grandTotal,
              discounts: storedInvoice.summary?.totalDiscounts || 0,
              additionals: storedInvoice.summary?.totalAdditionals || 0,
              grandTotal: storedInvoice.summary?.grandTotal || grandTotal,
              totalPaid: storedInvoice.summary?.totalPaidSoFar || totalPaid,
              remainingBalance:
                storedInvoice.summary?.remainingBalance !== undefined
                  ? storedInvoice.summary.remainingBalance
                  : remainingBalance,
              progressPercent:
                storedInvoice.summary?.progressPercent !== undefined
                  ? storedInvoice.summary.progressPercent
                  : progressPercent,
              payments: storedInvoice.payments || [],
              currentStage:
                storedInvoice.docType ||
                (isLunas ? 'BUKTI_LUNAS' : statusCode === 'T2' ? 'BUKTI_TERMIN_2' : 'BUKTI_DP'),
              status: isLunas ? 'LUNAS' : statusCode === 'T2' ? 'CICILAN_2' : 'DP_DITERIMA',
              accountNumber: 'BCA 7045166686 a.n. Sasiera Diva P',
              invoiceDate: storedInvoice.invoiceDate || eventDate,
              isLunas,
            };
          }

          // Dynamic fallback payments
          let payments = [];
          if (isLunas) {
            payments = [
              {
                id: 'p1',
                stageKey: 'DP_1',
                title: 'Booking Fee (DP 1)',
                amount: Math.round(grandTotal * 0.2),
                isPaid: true,
              },
              {
                id: 'p2',
                stageKey: 'PELUNASAN',
                title: 'Pelunasan Final',
                amount: grandTotal - Math.round(grandTotal * 0.2),
                isPaid: true,
              },
            ];
          } else if (statusCode === 'T2') {
            const dp = Math.round(grandTotal * 0.25);
            const t2 = Math.max(0, totalPaid - dp);
            payments = [
              {
                id: 'p1',
                stageKey: 'DP_1',
                title: 'Booking Fee (DP 1)',
                amount: dp,
                isPaid: true,
              },
              {
                id: 'p2',
                stageKey: 'TERMIN_2',
                title: 'Pembayaran Ke-2 (Cicilan)',
                amount: t2,
                isPaid: true,
              },
              {
                id: 'p3',
                stageKey: 'PELUNASAN',
                title: 'Pelunasan Final',
                amount: remainingBalance,
                isPaid: false,
              },
            ];
          } else {
            payments = [
              {
                id: 'p1',
                stageKey: 'DP_1',
                title: 'Booking Fee (DP 1)',
                amount: totalPaid || Math.round(grandTotal * 0.2),
                isPaid: totalPaid > 0,
              },
              {
                id: 'p2',
                stageKey: 'PELUNASAN',
                title: 'Pelunasan Final',
                amount: remainingBalance,
                isPaid: false,
              },
            ];
          }

          return {
            id: `inv-${rawCode}`,
            invoiceCode,
            clientName,
            clientPhone: '',
            clientLocation: 'Purwakarta',
            eventDate,
            packageName: 'Photobooth Specialist',
            printType: 'Unlimited 2R',
            packagePrice: grandTotal,
            discounts: 0,
            additionals: 0,
            grandTotal,
            totalPaid,
            remainingBalance,
            progressPercent,
            payments,
            currentStage:
              isLunas ? 'BUKTI_LUNAS' : statusCode === 'T2' ? 'BUKTI_TERMIN_2' : 'BUKTI_DP',
            status: isLunas ? 'LUNAS' : statusCode === 'T2' ? 'CICILAN_2' : 'DP_DITERIMA',
            accountNumber: 'BCA 7045166686 a.n. Sasiera Diva P',
            invoiceDate: eventDate,
            isLunas,
          };
        } catch (err) {
          console.warn('Error parsing concise verification data:', err);
        }
      }

      // 2. Legacy verbose format (> 8 parts)
      try {
        const rawCode = decodeURIComponent(parts[0] || '').trim();
        let invoiceCode = rawCode;
        if (invoiceCode && !invoiceCode.toUpperCase().startsWith('INV')) {
          invoiceCode = `INV ${invoiceCode.replace(/-/g, '/')}`;
        }

        const clientName = decodeURIComponent(parts[1] || '').trim() || 'Klien';
        const clientPhone = decodeURIComponent(parts[2] || '').trim();
        const clientLocation = decodeURIComponent(parts[3] || '').trim();
        const eventDate = decodeURIComponent(parts[4] || '').trim();

        let rawPkg = decodeURIComponent(parts[5] || '').trim();
        const packageName = rawPkg
          ? rawPkg.toLowerCase().startsWith('photobooth')
            ? rawPkg
            : `Photobooth ${rawPkg}`
          : 'Photobooth';

        let rawPt = decodeURIComponent(parts[6] || '').trim();
        const printType = rawPt
          ? rawPt.toLowerCase().startsWith('unlimited')
            ? rawPt
            : `Unlimited ${rawPt}`
          : 'Unlimited 2R';

        const packagePrice = (Number(parts[7]) || 0) * 1000;
        const discounts = (Number(parts[8]) || 0) * 1000;
        const additionals = (Number(parts[9]) || 0) * 1000;
        let totalPaid = (Number(parts[10]) || 0) * 1000;
        const isLunas = parts[11] === '1';

        const grandTotal = Math.max(0, packagePrice + additionals - discounts);
        if (isLunas && totalPaid === 0) totalPaid = grandTotal;
        const remainingBalance = isLunas ? 0 : Math.max(0, grandTotal - totalPaid);

        const currentStage = parts[12]
          ? decodeURIComponent(parts[12])
          : isLunas
          ? 'LUNAS'
          : totalPaid > 0
          ? 'DP_DITERIMA'
          : 'TAGIHAN_DP';
        let payments = [];
        if (parts[13]) {
          try {
            const rawPayList = decodeURIComponent(parts[13]).split(',');
            payments = rawPayList
              .filter(Boolean)
              .map((item, idx) => {
                const segs = item.split(':');
                const key = segs[0] || `T${idx + 1}`;
                const amount = (Number(segs[1]) || 0) * 1000;
                const isPaid = segs[2] === '1';
                let title = `Pembayaran Ke-${idx + 1}`;
                if (key.toUpperCase().includes('DP')) title = 'Booking Fee (DP 1)';
                else if (key.toUpperCase().includes('LUNAS')) title = 'Pelunasan Final';
                else if (key.toUpperCase().startsWith('T'))
                  title = `Pembayaran Ke-${key.replace(/\D/g, '') || idx + 1}`;
                return {
                  id: `pay-${idx + 1}`,
                  stageKey: key,
                  title,
                  amount,
                  isPaid,
                };
              });
          } catch (_) {}
        }

        const progressPercent =
          grandTotal > 0 ? Math.min(100, Math.round((totalPaid / grandTotal) * 100)) : 0;

        return {
          id: `inv-${rawCode}`,
          invoiceCode,
          clientName,
          clientPhone,
          clientLocation,
          eventDate,
          packageName,
          printType,
          packagePrice,
          discounts,
          additionals,
          grandTotal,
          totalPaid,
          remainingBalance,
          progressPercent,
          currentStage,
          payments,
          status: isLunas ? 'LUNAS' : totalPaid > 0 ? 'DP_DITERIMA' : 'TAGIHAN_PELUNASAN',
          accountNumber: 'BCA 7045166686 a.n. Sasiera Diva P',
          invoiceDate: eventDate,
          isLunas,
        };
      } catch (err) {
        console.warn('Error parsing legacy compact verification payload:', err);
      }
    }

    // 3. Legacy Base64 JSON fallback for older invoices
    try {
      const decodedJson = decodeBase64Url(v);
      const parsed = JSON.parse(decodedJson);
      return {
        id: parsed.id,
        invoiceCode: parsed.c,
        clientName: parsed.n,
        clientPhone: parsed.p,
        clientLocation: parsed.l,
        eventDate: parsed.d,
        packageName: parsed.pkg,
        printType: parsed.pt || 'Unlimited 2R',
        packagePrice: Number(parsed.pr) || 0,
        discounts: Number(parsed.dc) || 0,
        additionals: Number(parsed.ad) || 0,
        grandTotal: Number(parsed.tot) || 0,
        totalPaid: Number(parsed.paid) || 0,
        remainingBalance: Number(parsed.rem) || 0,
        status: parsed.st,
        accountNumber: parsed.acc || 'BCA 7045166686 a.n. Sasiera Diva P',
        invoiceDate: parsed.dt,
        isLunas: parsed.st === 'LUNAS' || Number(parsed.rem) === 0,
      };
    } catch (err) {
      console.warn('Error parsing base64url verification payload:', err);
    }
  }

  // Fallback direct params
  const code = searchParams.get('code') || 'INV 01.08/I/03/26';
  const client = searchParams.get('client') || 'Klien';
  const rem = Number(searchParams.get('rem') || 0);
  const total = Number(searchParams.get('total') || 0);
  const status = searchParams.get('status') || (rem === 0 ? 'LUNAS' : 'BELUM_LUNAS');

  return {
    invoiceCode: code,
    clientName: client,
    remainingBalance: rem,
    grandTotal: total,
    status,
    isLunas: status === 'LUNAS' || rem === 0,
  };
};

export const generateQrDataUrl = async (text) => {
  try {
    return await QRCode.toDataURL(text, {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'L',
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    });
  } catch (err) {
    console.error('Failed to generate QR data URL:', err);
    return null;
  }
};
