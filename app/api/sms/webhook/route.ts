import { NextRequest, NextResponse } from 'next/server';
import { isValidServerDeviceId, normalizeDeviceIdFilter, smsStore } from '@/lib/sms-store';
import {
  buildCbeSmsText,
  buildOfficialReceiptUrl,
  formatCbeDateTime,
  formatCbeShortDateTime,
  generateCbeDlTxnId,
} from '@/lib/sms-webhook';
import {
  buildEbirrOtherBankSmsText,
  buildEbirrP2pSmsText,
  buildEbirrReceiptUrl,
  formatEbirrEatTimestamp,
} from '@/lib/ebirr-receipt-mapper';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-api-key, x-device-id, Authorization',
  'Cache-Control': 'no-store',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const rawFilter = [
    url.searchParams.get('deviceIds'),
    url.searchParams.get('deviceId'),
    req.headers.get('x-device-id'),
  ]
    .filter(Boolean)
    .join(',');

  const allowedIds = Array.from(normalizeDeviceIdFilter(rawFilter));
  const unsyncedOnly = url.searchParams.get('unsynced') === 'true';

  if (allowedIds.length === 0) {
    return NextResponse.json(
      {
        success: true,
        count: 0,
        deviceId: '',
        deviceIds: [],
        messages: [],
      },
      { headers: CORS_HEADERS }
    );
  }

  const messages = await smsStore.getAllMessagesAsync(allowedIds, unsyncedOnly);

  return NextResponse.json(
    {
      success: true,
      count: messages.length,
      deviceId: allowedIds[0],
      deviceIds: allowedIds,
      messages,
    },
    { headers: CORS_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  try {
    const apiKey =
      req.headers.get('x-api-key') ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ||
      new URL(req.url).searchParams.get('apiKey');

    smsStore.validateApiKey(apiKey);

    const payload = await req.json().catch(() => ({}));
    const headerDeviceId = req.headers.get('x-device-id');
    const items = Array.isArray(payload) ? payload : [payload];
    const createdMessages = [];

    for (const item of items) {
      const targetDeviceId = String(
        item?.deviceId || (!Array.isArray(payload) ? payload?.deviceId : '') || headerDeviceId || ''
      ).trim();

      if (!isValidServerDeviceId(targetDeviceId)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Valid per-device deviceId is required (shared "all" or placeholder IDs are rejected)',
          },
          { status: 400, headers: CORS_HEADERS }
        );
      }

      const isDashenSms =
        item.bankBrand === 'dashen' ||
        String(item.sender || item.senderName || '').toLowerCase().includes('dashen');
      const senderLow = String(item.sender || item.senderName || '').toLowerCase();
      const rawBodyLow = String(item.text || item.message || item.body || item.sms || '').toLowerCase();
      const receiptLow = String(item.receiptUrl || '').toLowerCase();
      const isExplicitCbeSms =
        item.bankBrand === 'cbebirr' ||
        senderLow.includes('cbebirr') ||
        senderLow.includes('cbe birr') ||
        senderLow.includes('cbe-birr') ||
        rawBodyLow.includes('cbebirr') ||
        rawBodyLow.includes('cbe birr') ||
        rawBodyLow.includes('cbe-birr') ||
        rawBodyLow.includes('cbepay') ||
        rawBodyLow.includes('cbe-pay1-aureceipt-et') ||
        rawBodyLow.includes('cbepay1.cbe.com.et') ||
        receiptLow.includes('cbe-pay1-aureceipt-et') ||
        receiptLow.includes('cbepay1.cbe.com.et');
      const isExplicitEbirrSms =
        rawBodyLow.includes('ebirr-kaafi') ||
        rawBodyLow.includes('ebirr kaafi') ||
        rawBodyLow.includes('reciept-ebirr-com') ||
        rawBodyLow.includes('/kaafimf/') ||
        receiptLow.includes('ebirr-kaafi') ||
        receiptLow.includes('reciept-ebirr-com') ||
        receiptLow.includes('/kaafimf/');
      const isEbirrSms =
        !isDashenSms &&
        (isExplicitEbirrSms ||
          (!isExplicitCbeSms &&
            (item.bankBrand === 'ebirr' || /\bebirr\b/.test(senderLow) || senderLow.includes('kaafi'))));
      let sender = item.sender || item.senderName || item.bank;
      if (isDashenSms) {
        sender = 'DashenBank';
      } else if (isEbirrSms) {
        sender = 'EBIRR';
      } else if (!sender || sender === 'All Banks' || sender.toLowerCase().includes('cbe')) {
        sender = 'CBEBirr';
      }
      let conversationId =
        item.conversationId ||
        (isDashenSms
          ? 'DashenBank'
          : isEbirrSms
            ? 'EBIRR'
            : sender.toLowerCase().includes('cbe')
              ? 'CBEBirr'
              : sender);
      if (conversationId === 'All Banks') {
        conversationId = isDashenSms ? 'DashenBank' : isEbirrSms ? 'EBIRR' : 'CBEBirr';
      }
      let text = item.text || item.message || item.body || item.sms || '';
      const isWrongPinMsg =
        Boolean(item.isWrongPin) ||
        /ሚስጥር\s*ቁጥር\s*የተሳሳተ|PIN\s+you\s+entered\s+is\s+incorrect/i.test(text);
      const isStatementMsg =
        Boolean(item.isStatement) ||
        /^\s*(?:ዉድ|ውድ)\s+ደንበኛ\s+የሂሳብ\s+ዝርዝር/i.test(text);
      const isInformationalOnly = isWrongPinMsg || isStatementMsg;
      const lang: 'en' | 'am' = item.lang === 'am' ? 'am' : 'en';

      const txnId = isInformationalOnly
        ? ''
        : item.txnId || item.reference || item.orderId || (text.match(/([A-Z0-9]{8,14})/)?.[1]) || generateCbeDlTxnId();
      const amount = isWrongPinMsg ? '0.00' : isStatementMsg ? '' : item.amount ? String(item.amount) : undefined;
      const balance = isInformationalOnly ? '' : item.balance ? String(item.balance) : undefined;
      const recipient = isInformationalOnly ? '' : item.recipient || item.receiverName || item.name;
      const recipientAccount = isInformationalOnly ? '' : item.recipientAccount || item.receiverAccount || item.rec;
      const fullName = item.fullName || item.user || 'Customer';
      const senderPhone = item.userPhone || item.phone || '';
      const serviceCharge = isInformationalOnly
        ? undefined
        : item.serviceCharge !== undefined
          ? String(item.serviceCharge)
          : item.fee !== undefined
            ? String(item.fee)
            : undefined;
      const vat = isInformationalOnly ? undefined : item.vat !== undefined ? String(item.vat) : undefined;
      const totalPaid = isInformationalOnly
        ? undefined
        : item.totalPaid !== undefined
          ? String(item.totalPaid)
          : item.totalPaidAmount !== undefined
            ? String(item.totalPaidAmount)
            : undefined;
      const rawDestBank = item.destBank || item.bank || '';
      const destBank =
        rawDestBank && !/^(all banks|cbebirr|cbe birr|cbe|dashen|dashen bank|dashenbank|ebirr)$/i.test(String(rawDestBank).trim())
          ? String(rawDestBank).trim()
          : undefined;
      const isPhoneRec = Boolean(recipientAccount && (String(recipientAccount).startsWith('09') || String(recipientAccount).startsWith('07')));
      const transferLabel =
        (item.transferLabel && String(item.transferLabel).trim()) ||
        destBank ||
        (isDashenSms ? 'Dashen Bank' : isEbirrSms ? (isPhoneRec ? 'EBIRR' : 'Ebirr Bank') : isPhoneRec ? 'CBEBirr' : 'CBE');
      let receiptUrl = isInformationalOnly ? '' : item.receiptUrl;

      if (!isInformationalOnly && !receiptUrl && txnId && (isDashenSms || isEbirrSms || sender.toLowerCase().includes('cbe') || item.isBank)) {
        receiptUrl = isEbirrSms
          ? buildEbirrReceiptUrl(txnId)
          : buildOfficialReceiptUrl(
              txnId,
              senderPhone,
              amount,
              recipient,
              fullName,
              recipientAccount,
              item.date,
              item.reason || (destBank ? `Transfer to ${destBank}` : isPhoneRec ? 'Customer transfer to other banks via IPS' : undefined),
              destBank,
              serviceCharge,
              vat,
              totalPaid,
              isDashenSms ? 'dashen' : 'cbebirr'
            );
      }

      if (!text) {
        if (isDashenSms) {
          text = `Dear ${fullName}, ETB ${amount || '50.00'} has been debited from your Dashen Bank account to ${recipientAccount || ''} - ${recipient || 'Dashen Customer'} (${transferLabel}) on ${new Date().toLocaleString()}. Ref: ${txnId || 'FT26114DSH88'}. Current balance: ETB ${balance || '500.00'}. Thank you for banking with Dashen Bank! Receipt: ${receiptUrl || ''}`;
        } else if (isEbirrSms) {
          const isEbirrBank = Boolean(destBank) || !isPhoneRec;
          text = isEbirrBank
            ? buildEbirrOtherBankSmsText({
                transferId: txnId,
                amount: amount || '50.00',
                charges: serviceCharge || '0.02',
                vat: vat || '0.00',
                accountNumber: recipientAccount || '',
                receiverName: recipient || 'Ebirr Customer',
                balance: balance || '0.00',
              })
            : buildEbirrP2pSmsText({
                transferId: txnId,
                amount: amount || '50.00',
                charges: serviceCharge || '0.00',
                vat: vat || '0.00',
                receiverName: recipient || 'Ebirr Customer',
                receiverMobile: recipientAccount || '',
                dateText: formatEbirrEatTimestamp(item.date ? new Date(item.date) : new Date()),
                balance: balance || '0.00',
              });
        } else {
          text = buildCbeSmsText({
            fullName,
            amount: amount || (item.isDeposit ? '100.00' : '50.00'),
            receiverAccount: recipientAccount || '',
            receiverName: recipient || 'CBE Customer',
            dateTimeStr: formatCbeDateTime(item.date),
            shortDateTimeStr: formatCbeShortDateTime(item.date),
            txnId,
            ftRef: item.ftRef,
            balance: balance || '500.00',
            receiptUrl,
            isDeposit: !!item.isDeposit,
            isWrongPin: isWrongPinMsg,
            lang,
            userPhone: senderPhone,
            transferLabel,
            bank: destBank,
            serviceCharge,
            vat,
          });
        }
      }

      const msg = await smsStore.addMessageAsync({
        sender,
        senderName: sender,
        conversationId,
        text,
        amount,
        balance,
        recipient,
        recipientAccount,
        fullName,
        userPhone: senderPhone || undefined,
        serviceCharge,
        vat,
        totalPaid,
        txnId,
        reference: item.reference || txnId,
        receiptUrl,
        date: item.date,
        createdAt: item.createdAt || Date.now(),
        deviceId: targetDeviceId,
        isOutgoing: false,
        status: 'delivered',
        isBank: true,
        bankName: sender,
        bankBrand: isDashenSms ? 'dashen' : isEbirrSms ? 'ebirr' : 'cbebirr',
        destBank,
        transferLabel,
        reason: item.reason || (destBank ? `Transfer to ${destBank}` : undefined),
        creditAccountType: item.creditAccountType,
        isDeposit: item.isDeposit,
      });

      createdMessages.push(msg);
    }

    return NextResponse.json(
      {
        success: true,
        message: `Processed and saved ${createdMessages.length} device-scoped message(s)`,
        count: createdMessages.length,
        messages: createdMessages,
      },
      { headers: CORS_HEADERS }
    );
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to process webhook',
      },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
