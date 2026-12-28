'use client';

import { numberToWords } from '@/lib/receipt-format';

export interface EbirrOfficialReceiptData {
  dateText: string;
  receiptNo: string;
  currency: string;
  amount: number;
  discountAmount: number;
  charges: number;
  disasterManagementCharge: number;
  vat: number;
  totalAmountPaid: number;
  senderName: string;
  senderEbirrNo: string;
  senderType: string;
  receiverName: string;
  receiverAccount: string;
  status: string;
  amountInWords?: string;
  paymentMode: string;
  paymentReason: string;
  paymentChannel: string;
}

/**
 * Default sample data matching the attached receipt.ebirr.com screenshot for browser preview.
 */
export const SAMPLE_EBIRR_OFFICIAL_RECEIPT: EbirrOfficialReceiptData = {
  dateText: '2026-12-28 13:22:23 +0300 EAT',
  receiptNo: '803040301334',
  currency: 'ETB',
  amount: 10,
  discountAmount: 0,
  charges: 0,
  disasterManagementCharge: 0,
  vat: 0,
  totalAmountPaid: 10,
  senderName: 'CBE',
  senderEbirrNo: '231402',
  senderType: 'Other Partner',
  receiverName: 'Ayimen Nigatu Yimam',
  receiverAccount: '251959754788',
  status: 'Completed',
  amountInWords: 'ten birr only',
  paymentMode: 'ProcessMMTPartnerRemittance',
  paymentReason: 'TMT Mobile Deposit: Received ETB10 from CBE(CBE) to 251959754788',
  paymentChannel: 'P;3832322131128;RgD9Z',
};

function formatPlainNum(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '');
}

function formatDiscountNum(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0.0';
  return Number.isInteger(value) ? value.toFixed(1) : value.toFixed(2).replace(/\.?0+$/, '');
}

function formatEbirrAmountWords(amount: number): string {
  const safe = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  const intPart = Math.floor(safe);
  const centsPart = Math.round((safe - intPart) * 100);
  const base = numberToWords(intPart).toLowerCase();
  if (centsPart > 0) {
    return `${base} birr and ${numberToWords(centsPart).toLowerCase()} cents only`;
  }
  return `${base} birr only`;
}

function splitDateParts(dateText: string): { dateLine: string; tzLine: string } {
  const match = dateText.match(/^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})\s+(.*)$/);
  if (!match) {
    return { dateLine: dateText, tzLine: '' };
  }
  return { dateLine: match[1], tzLine: match[2] };
}

interface EbirrOfficialReceiptViewProps {
  receipt?: Partial<EbirrOfficialReceiptData>;
}

/**
 * Exact 720px-proportioned browser receipt matching receipt.ebirr.com/kaafimf/...
 * Put @container on the unpadded outer box so 1cqw === 1% of full viewport width
 * (7.2px at 720px), keeping exact font weights, sizes, stamp size/offset, and spacing.
 */
export function EbirrOfficialReceiptView({ receipt }: EbirrOfficialReceiptViewProps) {
  const data: EbirrOfficialReceiptData = {
    ...SAMPLE_EBIRR_OFFICIAL_RECEIPT,
    ...receipt,
  };
  const currency = (data.currency || 'ETB').trim().toUpperCase();
  const { dateLine, tzLine } = splitDateParts(data.dateText);
  const wordsText =
    data.amountInWords?.trim() || formatEbirrAmountWords(data.totalAmountPaid);

  const handleDownloadPdf = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <div className="h-screen w-full overflow-x-hidden overflow-y-auto bg-white text-[#111111] font-sans print:h-auto print:overflow-visible">
      <div className="@container mx-auto w-full max-w-[1000px] bg-white print:max-w-none">
        <div className="w-full pt-[1.2cqw] pb-[10cqw] pl-[6.8%] pr-[7.8%] print:px-8 print:py-6">
          {/* Top Header: KAAFI | E-Birr lockup & Institution Details */}
          <header className="flex items-start justify-between pb-[1.1cqw]">
            <div className="w-[56%] pt-[3.6cqw]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/ebirr-assets/official-kaafi-ebirr-lockup.png"
                alt="KAAFI Microfinance | E-Birr Fast & Secure Payments"
                className="block h-auto w-[31cqw] max-w-none object-contain"
                draggable={false}
              />
            </div>

            <table className="w-[39%] border-collapse text-[1.68cqw] font-medium leading-[1.34] text-[#151515]">
              <tbody>
                <tr>
                  <td colSpan={2} className="pb-[0.35cqw] align-top">
                    Kaafii Micro Finance
                    <br />
                    Institution S.C
                  </td>
                </tr>
                <tr>
                  <td className="w-[50%] py-[0.15cqw] pr-[1cqw] align-top whitespace-nowrap">
                    VAT Reg.
                  </td>
                  <td className="py-[0.15cqw] align-top" />
                </tr>
                <tr>
                  <td className="py-[0.15cqw] pr-[1cqw] align-top whitespace-nowrap">
                    TIN No.
                  </td>
                  <td className="py-[0.15cqw] align-top whitespace-nowrap">0051252630</td>
                </tr>
                <tr>
                  <td className="py-[0.15cqw] pr-[1cqw] align-top whitespace-nowrap">
                    VAT Reg. Date
                  </td>
                  <td className="py-[0.15cqw] align-top" />
                </tr>
                <tr>
                  <td className="py-[0.15cqw] pr-[1cqw] align-top whitespace-nowrap">
                    P.O.Box
                  </td>
                  <td className="py-[0.15cqw] align-top whitespace-nowrap">
                    23211 Addis Ababa
                  </td>
                </tr>
                <tr>
                  <td className="py-[0.15cqw] pr-[1cqw] align-top whitespace-nowrap">
                    Tel .
                  </td>
                  <td className="py-[0.15cqw] align-top whitespace-nowrap">
                    251(0) 115 588 195
                  </td>
                </tr>
              </tbody>
            </table>
          </header>

          {/* Green-bordered Transaction Information Banner */}
          <div className="border-t-[0.28cqw] border-b-[0.28cqw] border-[#24a456] py-[0.5cqw] text-center text-[1.72cqw] font-medium leading-none text-[#111111]">
            የክፍያ መረጃ/Transaction information
          </div>

          {/* Main Receipt Body Box */}
          <section className="relative mt-[0.65cqw] overflow-hidden border border-[#cfcfcf] bg-white pb-[2.8cqw]">
            {/* Subtle Diagonal E-BIRR Watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden select-none"
            >
              <svg
                viewBox="0 0 615 470"
                className="h-full w-full"
                preserveAspectRatio="xMidYMid slice"
              >
                <g transform="translate(295 235) rotate(-38)">
                  <text
                    x="0"
                    y="0"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#24a456"
                    fillOpacity="0.14"
                    fontFamily="Arial, Helvetica, sans-serif"
                    fontWeight="900"
                    fontSize="126"
                    letterSpacing="8"
                  >
                    E-BIRR
                  </text>
                </g>
              </svg>
            </div>

            <div className="relative z-10">
              {/* Top-Right Summary Table (DATE / RECEIPT NO / AMOUNT) */}
              <div className="flex justify-end pr-[5.2%] pt-[0.2cqw]">
                <table className="w-[46.5%] border-collapse text-[1.64cqw] font-medium leading-[1.28] text-[#111111]">
                  <tbody>
                    <tr className="border-b border-[#cfcfcf]">
                      <td className="w-[43%] py-[0.55cqw] pr-[1cqw] text-left whitespace-nowrap">
                        DATE:
                      </td>
                      <td className="py-[0.55cqw] text-right">
                        {tzLine ? (
                          <>
                            <div className="whitespace-nowrap">{dateLine}</div>
                            <div className="whitespace-nowrap">{tzLine}</div>
                          </>
                        ) : (
                          <span className="whitespace-nowrap">{dateLine}</span>
                        )}
                      </td>
                    </tr>
                    <tr className="border-b border-[#cfcfcf]">
                      <td className="py-[0.75cqw] pr-[1cqw] text-left whitespace-nowrap">
                        RECEIPT NO:
                      </td>
                      <td className="py-[0.75cqw] text-right whitespace-nowrap">
                        {data.receiptNo}
                      </td>
                    </tr>
                    <tr className="border-b border-[#cfcfcf]">
                      <td className="py-[0.75cqw] pr-[1cqw] text-left whitespace-nowrap">
                        AMOUNT:
                      </td>
                      <td className="py-[0.75cqw] text-right font-extrabold whitespace-nowrap">
                        {currency} {formatPlainNum(data.amount)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Sender Info / Receiver Info */}
              <div className="mt-[2.6cqw] flex items-start gap-[7.8%] pl-[5.7%] pr-[5.2%] text-[1.62cqw] font-medium leading-[1.42] text-[#111111]">
                {/* Sender Info */}
                <div className="w-[41%]">
                  <div className="flex h-[3.2cqw] items-center bg-[#24a456] px-[0.8cqw] font-bold text-white">
                    Sender Info
                  </div>
                  <div className="space-y-[0.42cqw] px-[0.3cqw] pt-[0.65cqw]">
                    <div>
                      <div className="text-[#1a1a1a]">የከፋይ ስም/Sender Name</div>
                      <div className="font-extrabold text-[#000000] break-words">
                        {data.senderName}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#1a1a1a]">የከፋይ ኢ-ብር ቁጥር./Sender Ebirr no.</div>
                      <div className="font-extrabold text-[#000000] break-words">
                        {data.senderEbirrNo}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#1a1a1a]">የከፋይ አካውንት አይነት/Sender Type</div>
                      <div className="font-extrabold text-[#000000] break-words">
                        {data.senderType}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Receiver Info */}
                <div className="w-[41%]">
                  <div className="flex h-[3.2cqw] items-center bg-[#24a456] px-[0.8cqw] font-bold text-white">
                    Receiver Info
                  </div>
                  <div className="space-y-[0.42cqw] px-[0.3cqw] pt-[0.65cqw]">
                    <div>
                      <div className="text-[#1a1a1a]">የተቀባይ ስም/Receiver name</div>
                      <div className="font-extrabold text-[#000000] break-words">
                        {data.receiverName}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#1a1a1a]">ተቀባይ ሞባይል.Receiver Account/Mobile</div>
                      <div className="font-extrabold text-[#000000] break-words">
                        {data.receiverAccount}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#1a1a1a]">የክፍያው ሁኔታ/transaction status</div>
                      <div className="font-extrabold text-[#000000] break-words">
                        {data.status}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Transaction Details Table with Official Blue Stamp */}
              <div className="relative ml-[5.2%] mr-[5.2%] mt-[3.4cqw]">
                <table className="w-full table-fixed border-collapse border border-[#969696] text-[1.58cqw] font-medium leading-[1.32] text-[#111111]">
                  <thead>
                    <tr>
                      <th
                        colSpan={3}
                        className="h-[3.35cqw] border border-[#24a456] bg-[#24a456] px-[1cqw] text-center font-bold text-white"
                      >
                        የክፍያ ዝርዝር/Transaction details
                      </th>
                    </tr>
                    <tr className="bg-white/75 text-left">
                      <th className="w-[22.2%] border border-[#a3a3a3] px-[0.55cqw] py-[0.42cqw] align-top font-medium">
                        የክፍያ ቁጥር/Receipt No.
                      </th>
                      <th className="w-[48.8%] border border-[#a3a3a3] px-[0.55cqw] py-[0.42cqw] align-middle font-medium">
                        የክፍያ ቀን/Payment date
                      </th>
                      <th className="w-[29%] border border-[#a3a3a3] px-[0.55cqw] py-[0.42cqw] align-top font-medium">
                        የተከፈለው መጠን/Settled Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-white/60">
                      <td className="border border-[#a3a3a3] px-[0.55cqw] py-[0.4cqw] align-top whitespace-nowrap">
                        {data.receiptNo}
                      </td>
                      <td className="border border-[#a3a3a3] px-[0.55cqw] py-[0.4cqw] align-top whitespace-nowrap">
                        {data.dateText}
                      </td>
                      <td className="border border-[#a3a3a3] px-[0.55cqw] py-[0.4cqw] align-top font-extrabold text-[#000000]">
                        {formatPlainNum(data.amount)}
                      </td>
                    </tr>
                    <tr className="bg-white/50">
                      <td
                        colSpan={2}
                        className="border border-[#a3a3a3] px-[0.8cqw] py-[0.34cqw] text-right"
                      >
                        ቅናሽ/Discount Amount
                      </td>
                      <td className="border border-[#a3a3a3] px-[0.55cqw] py-[0.34cqw] font-extrabold text-[#000000]">
                        {currency} {formatDiscountNum(data.discountAmount)}
                      </td>
                    </tr>
                    <tr className="bg-white/50">
                      <td
                        colSpan={2}
                        className="border border-[#a3a3a3] px-[0.8cqw] py-[0.34cqw] text-right"
                      >
                        ክፍያዎች /CHARGES
                      </td>
                      <td className="border border-[#a3a3a3] px-[0.55cqw] py-[0.34cqw] font-extrabold text-[#000000]">
                        {currency} {formatPlainNum(data.charges)}
                      </td>
                    </tr>
                    <tr className="bg-white/50">
                      <td
                        colSpan={2}
                        className="border border-[#a3a3a3] px-[0.8cqw] py-[0.34cqw] text-right"
                      >
                        5% የአደጋ አስተዳደር ክፍያ/Disaster Management
                        <br />
                        Charge
                      </td>
                      <td className="border border-[#a3a3a3] px-[0.55cqw] py-[0.34cqw] align-middle font-extrabold text-[#000000]">
                        {currency} {formatPlainNum(data.disasterManagementCharge)}
                      </td>
                    </tr>
                    <tr className="bg-white/50">
                      <td
                        colSpan={2}
                        className="border border-[#a3a3a3] px-[0.8cqw] py-[0.34cqw] text-right"
                      >
                        15% ቫት/VAT
                      </td>
                      <td className="border border-[#a3a3a3] px-[0.55cqw] py-[0.34cqw] font-extrabold text-[#000000]">
                        {currency} {formatPlainNum(data.vat)}
                      </td>
                    </tr>
                    <tr className="bg-white/50">
                      <td
                        colSpan={2}
                        className="border border-[#a3a3a3] px-[0.8cqw] py-[0.34cqw] text-right"
                      >
                        ጠቅላላ የተከፈለ/Total Amount Paid
                      </td>
                      <td className="border border-[#a3a3a3] px-[0.55cqw] py-[0.34cqw] font-extrabold text-[#000000]">
                        {currency} {formatPlainNum(data.totalAmountPaid)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Authentic Blue Circular Stamp — exact 100×102px ratio centered over 3rd column */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/ebirr-assets/official-ebirr-stamp.png"
                  alt="EBIRR Mobile Financial Services PLC Stamp"
                  draggable={false}
                  className="pointer-events-none absolute right-[13.8%] bottom-[-14%] h-[15cqw] w-auto select-none opacity-95"
                />
              </div>
            </div>
          </section>

          {/* Bottom Metadata Table (Amount in word / Payment Mode / Reason / Channel) */}
          <section className="mt-[3.4cqw] text-[1.62cqw] font-medium leading-[1.34] text-[#111111]">
            <table className="w-full border-collapse">
              <tbody>
                <tr>
                  <td className="w-[33%] py-[0.45cqw] pr-[1.2cqw] align-bottom">
                    የገንዘቡ ልክ በፊደል/Total Amount in word
                  </td>
                  <td className="border-b border-[#888888] px-[0.4cqw] py-[0.45cqw] align-bottom">
                    {wordsText}
                  </td>
                </tr>
                <tr>
                  <td className="py-[0.45cqw] pr-[1.2cqw] align-bottom">
                    የክፍያ ዘዴ/Payment Mode
                  </td>
                  <td className="border-b border-[#888888] px-[0.4cqw] py-[0.45cqw] align-bottom break-words">
                    {data.paymentMode}
                  </td>
                </tr>
                <tr>
                  <td className="py-[0.45cqw] pr-[1.2cqw] align-bottom">
                    የክፍያ ምክንያት/Payment Reason
                  </td>
                  <td className="border-b border-[#888888] px-[0.4cqw] py-[0.45cqw] align-bottom break-words">
                    {data.paymentReason}
                  </td>
                </tr>
                <tr>
                  <td className="py-[0.45cqw] pr-[1.2cqw] align-bottom">
                    የክፍያ መንገድ/Payment channel
                  </td>
                  <td className="border-b border-[#888888] px-[0.4cqw] py-[0.45cqw] align-bottom break-words">
                    {data.paymentChannel}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Right-aligned Green Pill Banner (408..634px out of 720px) */}
          <div className="mt-[0.55cqw] flex justify-end pr-[4.6%]">
            <div className="inline-flex h-[4.7cqw] w-[37%] items-center justify-center rounded-l-full bg-[#139c23] px-[1.5cqw] text-[1.68cqw] font-medium tracking-[0.02em] text-white uppercase whitespace-nowrap">
              FAST SECURE PAYMENT
            </div>
          </div>

          {/* Footer Thank You & Contact Info */}
          <footer className="mt-[-1.8cqw] text-[1.6cqw] font-medium leading-[1.46] text-[#111111]">
            <div>ኢ-ብር ስለተጠቀሙ እናመሰግናለን/ Thank you for using ebirr</div>
            <div className="mt-[0.55cqw]">ለተጨማሪ መረጃ/Please contact us:</div>
            <div className="mt-[0.25cqw] pl-[1.4cqw] font-extrabold text-[#000000]">
              <div>Call center: 6836 Telephone: 25116153740</div>
              <div>Email: noreply@ebirr.com</div>
            </div>
          </footer>

          {/* Download PDF Button (Browser only — hidden when printing/saving as PDF) */}
          <div className="mt-[1.1cqw] flex justify-center print:hidden">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="h-[4.3cqw] w-[20.8cqw] cursor-pointer rounded-[0.28cqw] bg-[#4caf50] text-[1.68cqw] font-medium text-white transition-colors hover:bg-[#43a047] active:bg-[#388e3c]"
            >
              Download PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
