import { generateCbeDlTxnId } from '@/lib/sms-webhook';

export type ScreenStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19;

export function sanitizeResolvedReceiverName(raw: string): string {
  let s = (raw || '')
    .replace(/\u00A0|\u1361/g, ' ')
    .replace(/[\u1365\u1366\uFF1A\u2236]/g, ':')
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, '')
    .replace(/\b99\s*(?:ቀጣይ(?:\s*ገጽ)?|Next(?:\s*Page)?).*$/i, '')
    .replace(
      /(?:^|\s)(?:እባክዎ|ይላኩ|ለ?መላክ|ለ?ማውጣት|ለ?መሰረዝ|ያረጋግጡ|ያስገቡ|እርግጠኛ(?:\s*ነዎት)?|ነዎት|የሚላከው|የሚላክ|መጠን|ብር|ቁጥር|ፒን|ሚስጥር|1\s*[.):\-]?\s*(?:ok|yes|confirm|continue|ቀጥል|አዎ|እሺ)|0\s*[.):\-]?\s*(?:cancel|abort|no|ሰርዝ|ለመሰረዝ|አቋርጥ|አይ)|enter\s*amount|account\s*(?:number|no\.?)|bank\s*account|amount)(?:[\s:.,;\-]|$).*$/i,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  s = s
    .replace(
      /^(?:የኢትዮጵያ\s*ንግድ\s*ባንክ\s*(?:ወደ|ለ)?|Commercial\s*Bank\s*of\s*Ethiopia\s*(?:to|for)?|CBE\s*Birr\s*(?:to|ወደ|ለ)?|CBEBirr\s*(?:to|ወደ|ለ)?|CBE\s*(?:to|ወደ|ለ)|ወደ|ለ|To|For)\s*[:\-–—]?\s*/i,
      ''
    )
    .replace(/^[\s.:,;\-–—_()?!\u1361-\u1368]+|[\s.:,;\-–—_()?!\u1361-\u1368]+$/g, '')
    .trim();
  if (!s || s.length < 2 || !/[A-Za-z\u1200-\u137F]/.test(s)) return '';
  if (
    /(?:^|\s)(?:መላክ|ለመላክ|ይላኩ|ላክ|ማውጣት|ለማውጣት|ያስገቡ|ያረጋግጡ|እርግጠኛ|ነዎት|እባክዎ|ይምረጡ|ቀጥል|ቀጣይ|አቋርጥ|ሰርዝ|ለመሰረዝ|ለመመለስ|ይቅር|ዝጋ|አዎ|አይ|እሺ|ወደ|ለ|ብር|ገንዘብ|ሂሳብ|ሒሳብ|አካውንት|ቁጥር|ስልክ|ሞባይል|ተቀባይ|ተቀባዩ|ባለቤት|መጠን|ፒን|ሚስጥር|ባንክ|ሲቢኢ|ሲቢኢብር|ቴሌብር|ይጠብቁ|ስህተት|ይቅርታ|ክፍያ)(?:\s|$)/.test(
      s
    )
  ) {
    return '';
  }
  const lower = s.toLowerCase();
  if (
    lower === 'to' ||
    lower === 'for' ||
    lower === 'from' ||
    lower === 'cbe' ||
    lower === 'cbebirr' ||
    lower === 'cbe birr' ||
    lower === 'telebirr' ||
    lower === 'mpesa' ||
    lower === 'm-pesa' ||
    lower === 'send' ||
    lower === 'transfer' ||
    lower === 'confirm' ||
    lower === 'cancel' ||
    lower === 'abort' ||
    lower === 'continue' ||
    lower === 'ok' ||
    lower === 'yes' ||
    lower === 'no' ||
    lower === 'next' ||
    lower === 'back' ||
    lower === 'reply' ||
    lower === 'close' ||
    lower === 'dismiss' ||
    lower === 'amount' ||
    lower === 'pin' ||
    lower === 'account' ||
    lower === 'phone' ||
    lower === 'mobile' ||
    lower === 'receiver' ||
    lower === 'recipient' ||
    lower === 'customer' ||
    lower === 'bank' ||
    lower === 'wallet' ||
    lower.includes('bank account') ||
    lower.includes('bank transfer') ||
    lower.includes('wallet transfer') ||
    lower.includes('transfer pin') ||
    lower.includes('proceed to') ||
    lower.includes('add reason') ||
    lower.includes('cbebirr plus') ||
    lower.includes('login authentication') ||
    lower.includes('select bank') ||
    lower.includes('select wallet') ||
    /(?:^|\s)recent(?:\s|$)/.test(lower) ||
    lower.includes('accountname') ||
    lower.includes('account name') ||
    lower.includes('account number') ||
    lower.includes('phone number') ||
    lower.includes('mobile number') ||
    lower.includes('enter amount') ||
    lower.includes('enter pin') ||
    lower.includes('send money') ||
    lower.includes('transfer to') ||
    lower.includes('please confirm')
  ) {
    return '';
  }
  return s;
}

export interface SavedReceiver {
  id: string;
  accountNumber: string;
  accountName: string;
  dupTag?: string;
  shortId?: string;
  regLabel?: string;
}

export interface UssdProfile {
  id: string;
  label: string;
  template: string;
  isDefault?: boolean;
}

export const DEFAULT_USSD_PROFILE: UssdProfile = {
  id: 'ussd-default-cbe',
  label: 'CBEBirr Default (*847*1*2*)',
  template: '*847*1*2*{account}#',
  isDefault: true,
};

export const SAFARICOM_CBE_TRANSFER_USSD: UssdProfile = {
  id: 'ussd-safaricom-cbe',
  label: 'Safaricom M-PESA (*733*3*1*1*)',
  template: '*733*3*1*1*{account}*{amount}#',
  isDefault: false,
};

export const TELEBIRR_CBE_LOOKUP_USSD: UssdProfile = {
  id: 'ussd-telebirr-cbe',
  label: 'Telebirr CBE Lookup (*127#)',
  template: '*127*2*2*99*99*9*{account}#',
  isDefault: false,
};

export const DEFAULT_PHONE_USSD_PROFILE: UssdProfile = {
  id: 'ussd-default-phone',
  label: 'Send Money Default (*847*1*1*)',
  template: '*847*1*1*{phone}#',
  isDefault: true,
};

export const TELEBIRR_PHONE_USSD_PROFILE: UssdProfile = {
  id: 'ussd-telebirr-phone',
  label: 'Telebirr (*127*2*1*1*)',
  template: '*127*2*1*1*{phone}#',
  isDefault: false,
};

export const DEFAULT_WALLET_USSD_PROFILE: UssdProfile = {
  id: 'ussd-default-wallet',
  label: 'Auto Per-Wallet (*127# / *733#)',
  template: '*127*2*1*1*{phone}#',
  isDefault: true,
};

export const DEFAULT_BANK_USSD_PROFILE: UssdProfile = {
  id: 'ussd-default-bank',
  label: 'Safaricom M-PESA Per-Bank (*733#)',
  template: '*733*3*1*{bankMenu}*{account}*5#',
  isDefault: false,
};

export const CBEBIRR_BANK_USSD_PROFILE: UssdProfile = {
  id: 'ussd-cbebirr-bank',
  label: 'CBEBirr Per-Bank (*847#)',
  template: '*847*1*4*{bankMenuPath}*{account}#',
  isDefault: true,
};

export interface BankUssdConfig {
  bankId: string;
  mpesaSupported: boolean;
  mpesaMenuNumber: number;
  mpesaPage: number;
  amharicName: string;
  nameHints: string;
  cbe847Supported: boolean;
  cbe847MenuNumber: number;
  cbe847Page: number;
  cbe847MenuPath: string;
  cbe847NameHints: string;
  cbe847DefaultTemplate: string;
  minAccountLength: number;
  maxAccountLength: number;
  sampleAccount: string;
  defaultTemplate: string;
}

export const BANK_USSD_CONFIGS: BankUssdConfig[] = [
  // Page 1 of *847# (1=Abay, 2=Addis, 3=Ahadu, 4=Amhara, 5=Awash, 6=Abyssinia, 7=Berhan)
  {
    bankId: 'abay',
    mpesaSupported: true,
    mpesaMenuNumber: 9,
    mpesaPage: 2,
    amharicName: 'ዓባይ ባንክ',
    nameHints: 'ዓባይ|አባይ|abay',
    cbe847Supported: true,
    cbe847MenuNumber: 1,
    cbe847Page: 1,
    cbe847MenuPath: '1',
    cbe847NameHints: 'abay|ዓባይ|አባይ',
    cbe847DefaultTemplate: '*847*1*4*1*{account}#',
    minAccountLength: 10,
    maxAccountLength: 18,
    sampleAccount: '1000123456789',
    defaultTemplate: '*733*3*1*99*9*{account}*5#',
  },
  {
    bankId: 'addis_intl',
    mpesaSupported: true,
    mpesaMenuNumber: 14,
    mpesaPage: 3,
    amharicName: 'አዲስ ኢንተርናሽናል ባንክ',
    nameHints: 'አዲስ|addis',
    cbe847Supported: true,
    cbe847MenuNumber: 2,
    cbe847Page: 1,
    cbe847MenuPath: '2',
    cbe847NameHints: 'addis|አዲስ',
    cbe847DefaultTemplate: '*847*1*4*2*{account}#',
    minAccountLength: 9,
    maxAccountLength: 18,
    sampleAccount: '0012345678901',
    defaultTemplate: '*733*3*1*99*99*14*{account}*5#',
  },
  {
    bankId: 'ahadu',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'አሀዱ ባንክ',
    nameHints: 'አሀዱ|አሐዱ|ahadu',
    cbe847Supported: true,
    cbe847MenuNumber: 3,
    cbe847Page: 1,
    cbe847MenuPath: '3',
    cbe847NameHints: 'ahadu|አሀዱ|አሐዱ',
    cbe847DefaultTemplate: '*847*1*4*3*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*3*{account}#',
  },
  {
    bankId: 'amhara',
    mpesaSupported: true,
    mpesaMenuNumber: 4,
    mpesaPage: 1,
    amharicName: 'አማራ ባንክ',
    nameHints: 'አማራ|amhara',
    cbe847Supported: true,
    cbe847MenuNumber: 4,
    cbe847Page: 1,
    cbe847MenuPath: '4',
    cbe847NameHints: 'amhara|አማራ',
    cbe847DefaultTemplate: '*847*1*4*4*{account}#',
    minAccountLength: 10,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*733*3*1*4*{account}*5#',
  },
  {
    bankId: 'awash',
    mpesaSupported: true,
    mpesaMenuNumber: 2,
    mpesaPage: 1,
    amharicName: 'አዋሽ ባንክ',
    nameHints: 'አዋሽ|awash',
    cbe847Supported: true,
    cbe847MenuNumber: 5,
    cbe847Page: 1,
    cbe847MenuPath: '5',
    cbe847NameHints: 'awash|አዋሽ',
    cbe847DefaultTemplate: '*847*1*4*5*{account}#',
    minAccountLength: 10,
    maxAccountLength: 18,
    sampleAccount: '014251536119300',
    defaultTemplate: '*733*3*1*2*{account}*5#',
  },
  {
    bankId: 'abyssinia',
    mpesaSupported: true,
    mpesaMenuNumber: 3,
    mpesaPage: 1,
    amharicName: 'አቢሲኒያ ባንክ',
    nameHints: 'አቢሲኒያ|abyssinia',
    cbe847Supported: true,
    cbe847MenuNumber: 6,
    cbe847Page: 1,
    cbe847MenuPath: '6',
    cbe847NameHints: 'abyssinia|አቢሲኒያ',
    cbe847DefaultTemplate: '*847*1*4*6*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '123456789',
    defaultTemplate: '*733*3*1*3*{account}*5#',
  },
  {
    bankId: 'berhan',
    mpesaSupported: true,
    mpesaMenuNumber: 7,
    mpesaPage: 2,
    amharicName: 'ብርሃን ባንክ',
    nameHints: 'ብርሃን|berhan',
    cbe847Supported: true,
    cbe847MenuNumber: 7,
    cbe847Page: 1,
    cbe847MenuPath: '7',
    cbe847NameHints: 'berhan|ብርሃን|ብርሀን',
    cbe847DefaultTemplate: '*847*1*4*7*{account}#',
    minAccountLength: 10,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*733*3*1*99*7*{account}*5#',
  },
  // Page 2 of *847# (1=Bunna, 2=Cooperative, 3=Dashen, 4=Debub Global, 5=Enat, 6=Geda)
  {
    bankId: 'bunna',
    mpesaSupported: true,
    mpesaMenuNumber: 11,
    mpesaPage: 3,
    amharicName: 'ቡና ባንክ',
    nameHints: 'ቡና|bunna',
    cbe847Supported: true,
    cbe847MenuNumber: 1,
    cbe847Page: 2,
    cbe847MenuPath: '8*1',
    cbe847NameHints: 'bunna|ቡና',
    cbe847DefaultTemplate: '*847*1*4*8*1*{account}#',
    minAccountLength: 10,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*733*3*1*99*99*11*{account}*5#',
  },
  {
    bankId: 'cooperative_oromia',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'የኦሮሚያ ህብረት ስራ ባንክ',
    nameHints: 'cooperative|coop|ህብረት ስራ',
    cbe847Supported: true,
    cbe847MenuNumber: 2,
    cbe847Page: 2,
    cbe847MenuPath: '8*2',
    cbe847NameHints: 'cooperative|coop|ህብረት ስራ',
    cbe847DefaultTemplate: '*847*1*4*8*2*{account}#',
    minAccountLength: 10,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*2*{account}#',
  },
  {
    bankId: 'dashen',
    mpesaSupported: true,
    mpesaMenuNumber: 5,
    mpesaPage: 1,
    amharicName: 'ዳሽን ባንክ',
    nameHints: 'ዳሽን|dashen',
    cbe847Supported: true,
    cbe847MenuNumber: 3,
    cbe847Page: 2,
    cbe847MenuPath: '8*3',
    cbe847NameHints: 'dashen|ዳሽን',
    cbe847DefaultTemplate: '*847*1*4*8*3*{account}#',
    minAccountLength: 10,
    maxAccountLength: 16,
    sampleAccount: '5012345678901',
    defaultTemplate: '*733*3*1*5*{account}*5#',
  },
  {
    bankId: 'debub_global',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ደቡብ ግሎባል ባንክ',
    nameHints: 'debub|global|ደቡብ',
    cbe847Supported: true,
    cbe847MenuNumber: 4,
    cbe847Page: 2,
    cbe847MenuPath: '8*4',
    cbe847NameHints: 'debub|global|ደቡብ',
    cbe847DefaultTemplate: '*847*1*4*8*4*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*4*{account}#',
  },
  {
    bankId: 'enat',
    mpesaSupported: true,
    mpesaMenuNumber: 13,
    mpesaPage: 3,
    amharicName: 'እናት ባንክ',
    nameHints: 'እናት|enat',
    cbe847Supported: true,
    cbe847MenuNumber: 5,
    cbe847Page: 2,
    cbe847MenuPath: '8*5',
    cbe847NameHints: 'enat|እናት',
    cbe847DefaultTemplate: '*847*1*4*8*5*{account}#',
    minAccountLength: 10,
    maxAccountLength: 18,
    sampleAccount: '0012345678901',
    defaultTemplate: '*733*3*1*99*99*13*{account}*5#',
  },
  {
    bankId: 'gada',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ገዳ ባንክ',
    nameHints: 'geda|gada|ገዳ',
    cbe847Supported: true,
    cbe847MenuNumber: 6,
    cbe847Page: 2,
    cbe847MenuPath: '8*6',
    cbe847NameHints: 'geda|gada|ገዳ',
    cbe847DefaultTemplate: '*847*1*4*8*6*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*6*{account}#',
  },
  // Page 3 of *847# (1=Goh Betoch, 2=Hibret, 3=Hijira, 4=Nib, 5=Oromia, 6=Lion)
  {
    bankId: 'goh_betoch',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ጎህ ቤቶች ባንክ',
    nameHints: 'goh betoch|goh|ጎህ',
    cbe847Supported: true,
    cbe847MenuNumber: 1,
    cbe847Page: 3,
    cbe847MenuPath: '8*7*1',
    cbe847NameHints: 'goh betoch|goh|ጎህ',
    cbe847DefaultTemplate: '*847*1*4*8*7*1*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*7*1*{account}#',
  },
  {
    bankId: 'hibret',
    mpesaSupported: true,
    mpesaMenuNumber: 10,
    mpesaPage: 2,
    amharicName: 'ኅብረት ባንክ',
    nameHints: 'ኅብረት|ህብረት|hibret|united',
    cbe847Supported: true,
    cbe847MenuNumber: 2,
    cbe847Page: 3,
    cbe847MenuPath: '8*7*2',
    cbe847NameHints: 'hibret|united|ኅብረት|ህብረት',
    cbe847DefaultTemplate: '*847*1*4*8*7*2*{account}#',
    minAccountLength: 10,
    maxAccountLength: 18,
    sampleAccount: '1000123456789',
    defaultTemplate: '*733*3*1*99*10*{account}*5#',
  },
  {
    bankId: 'hijira',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ሂጅራ ባንክ',
    nameHints: 'hijira|hijra|ሂጅራ',
    cbe847Supported: true,
    cbe847MenuNumber: 3,
    cbe847Page: 3,
    cbe847MenuPath: '8*7*3',
    cbe847NameHints: 'hijira|hijra|ሂጅራ',
    cbe847DefaultTemplate: '*847*1*4*8*7*3*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*7*3*{account}#',
  },
  {
    bankId: 'nib',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ንብ ባንክ',
    nameHints: 'nib|ንብ',
    cbe847Supported: true,
    cbe847MenuNumber: 4,
    cbe847Page: 3,
    cbe847MenuPath: '8*7*4',
    cbe847NameHints: 'nib|ንብ',
    cbe847DefaultTemplate: '*847*1*4*8*7*4*{account}#',
    minAccountLength: 10,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*7*4*{account}#',
  },
  {
    bankId: 'oromia',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ኦሮሚያ ባንክ',
    nameHints: 'oromia bank|oromia|ኦሮሚያ ባንክ',
    cbe847Supported: true,
    cbe847MenuNumber: 5,
    cbe847Page: 3,
    cbe847MenuPath: '8*7*5',
    cbe847NameHints: 'oromia bank|oromia|ኦሮሚያ ባንክ',
    cbe847DefaultTemplate: '*847*1*4*8*7*5*{account}#',
    minAccountLength: 10,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*7*5*{account}#',
  },
  {
    bankId: 'lion',
    mpesaSupported: true,
    mpesaMenuNumber: 8,
    mpesaPage: 2,
    amharicName: 'አንበሳ ባንክ',
    nameHints: 'አንበሳ|lion',
    cbe847Supported: true,
    cbe847MenuNumber: 6,
    cbe847Page: 3,
    cbe847MenuPath: '8*7*6',
    cbe847NameHints: 'lion|anbesa|አንበሳ',
    cbe847DefaultTemplate: '*847*1*4*8*7*6*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '00123456789',
    defaultTemplate: '*733*3*1*99*8*{account}*5#',
  },
  // Page 4 of *847# (1=Tseday, 2=Tsehay, 3=Rammis, 4=Wegagen, 5=Zamzam, 6=Zemen)
  {
    bankId: 'tsedey',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ጸደይ ባንክ',
    nameHints: 'tseday|tsedey|ጸደይ|ፀደይ',
    cbe847Supported: true,
    cbe847MenuNumber: 1,
    cbe847Page: 4,
    cbe847MenuPath: '8*7*7*1',
    cbe847NameHints: 'tseday|tsedey|ጸደይ|ፀደይ',
    cbe847DefaultTemplate: '*847*1*4*8*7*7*1*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*7*7*1*{account}#',
  },
  {
    bankId: 'tsehay',
    mpesaSupported: true,
    mpesaMenuNumber: 15,
    mpesaPage: 4,
    amharicName: 'ፀሀይ ባንክ',
    nameHints: 'ፀሀይ|ጸሀይ|ፀሐይ|tsehay',
    cbe847Supported: true,
    cbe847MenuNumber: 2,
    cbe847Page: 4,
    cbe847MenuPath: '8*7*7*2',
    cbe847NameHints: 'tsehay|ፀሀይ|ጸሀይ|ፀሐይ',
    cbe847DefaultTemplate: '*847*1*4*8*7*7*2*{account}#',
    minAccountLength: 10,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*733*3*1*99*99*99*15*{account}*5#',
  },
  {
    bankId: 'rammis',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ራሚስ ባንክ',
    nameHints: 'rammis|ramis|ራሚስ',
    cbe847Supported: true,
    cbe847MenuNumber: 3,
    cbe847Page: 4,
    cbe847MenuPath: '8*7*7*3',
    cbe847NameHints: 'rammis|ramis|ራሚስ',
    cbe847DefaultTemplate: '*847*1*4*8*7*7*3*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*7*7*3*{account}#',
  },
  {
    bankId: 'wegagen',
    mpesaSupported: true,
    mpesaMenuNumber: 6,
    mpesaPage: 2,
    amharicName: 'ወጋገን ባንክ',
    nameHints: 'ወጋገን|wegagen',
    cbe847Supported: true,
    cbe847MenuNumber: 4,
    cbe847Page: 4,
    cbe847MenuPath: '8*7*7*4',
    cbe847NameHints: 'wegagen|ወጋገን',
    cbe847DefaultTemplate: '*847*1*4*8*7*7*4*{account}#',
    minAccountLength: 10,
    maxAccountLength: 16,
    sampleAccount: '0012345678901',
    defaultTemplate: '*733*3*1*99*6*{account}*5#',
  },
  {
    bankId: 'zamzam',
    mpesaSupported: true,
    mpesaMenuNumber: 16,
    mpesaPage: 4,
    amharicName: 'ዘምዘም ባንክ',
    nameHints: 'ዘምዘም|zamzam',
    cbe847Supported: true,
    cbe847MenuNumber: 5,
    cbe847Page: 4,
    cbe847MenuPath: '8*7*7*5',
    cbe847NameHints: 'zamzam|ዘምዘም',
    cbe847DefaultTemplate: '*847*1*4*8*7*7*5*{account}#',
    minAccountLength: 10,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*733*3*1*99*99*99*16*{account}*5#',
  },
  {
    bankId: 'zemen',
    mpesaSupported: true,
    mpesaMenuNumber: 12,
    mpesaPage: 3,
    amharicName: 'ዘመን ባንክ',
    nameHints: 'ዘመን|zemen',
    cbe847Supported: true,
    cbe847MenuNumber: 6,
    cbe847Page: 4,
    cbe847MenuPath: '8*7*7*6',
    cbe847NameHints: 'zemen|ዘመን',
    cbe847DefaultTemplate: '*847*1*4*8*7*7*6*{account}#',
    minAccountLength: 10,
    maxAccountLength: 18,
    sampleAccount: '1032410012345678',
    defaultTemplate: '*733*3*1*99*99*12*{account}*5#',
  },
  // Page 5 of *847# (1=Sahal, 2=Sidama, 3=Siket, [4=Shabelle not in ALL_BANKS], 5=Omo)
  {
    bankId: 'sahal',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ሳሀል ባንክ',
    nameHints: 'sahal|ሳሀል|ሳሃል',
    cbe847Supported: true,
    cbe847MenuNumber: 1,
    cbe847Page: 5,
    cbe847MenuPath: '8*7*7*7*1',
    cbe847NameHints: 'sahal|ሳሀል|ሳሃል',
    cbe847DefaultTemplate: '*847*1*4*8*7*7*7*1*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*7*7*7*1*{account}#',
  },
  {
    bankId: 'sidama',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ሲዳማ ባንክ',
    nameHints: 'sidama|ሲዳማ',
    cbe847Supported: true,
    cbe847MenuNumber: 2,
    cbe847Page: 5,
    cbe847MenuPath: '8*7*7*7*2',
    cbe847NameHints: 'sidama|ሲዳማ',
    cbe847DefaultTemplate: '*847*1*4*8*7*7*7*2*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*7*7*7*2*{account}#',
  },
  {
    bankId: 'siket',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ስኬት ባንክ',
    nameHints: 'siket|ስኬት',
    cbe847Supported: true,
    cbe847MenuNumber: 3,
    cbe847Page: 5,
    cbe847MenuPath: '8*7*7*7*3',
    cbe847NameHints: 'siket|ስኬት',
    cbe847DefaultTemplate: '*847*1*4*8*7*7*7*3*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*7*7*7*3*{account}#',
  },
  {
    bankId: 'shabelle',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ሸበሌ ባንክ',
    nameHints: 'shabelle|shebelle|ሸበሌ',
    cbe847Supported: true,
    cbe847MenuNumber: 4,
    cbe847Page: 5,
    cbe847MenuPath: '8*7*7*7*4',
    cbe847NameHints: 'shabelle|shebelle|ሸበሌ',
    cbe847DefaultTemplate: '*847*1*4*8*7*7*7*4*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*7*7*7*4*{account}#',
  },
  {
    bankId: 'omo',
    mpesaSupported: false,
    mpesaMenuNumber: 0,
    mpesaPage: 0,
    amharicName: 'ኦሞ ባንክ',
    nameHints: 'omo|ኦሞ',
    cbe847Supported: true,
    cbe847MenuNumber: 5,
    cbe847Page: 5,
    cbe847MenuPath: '8*7*7*7*5',
    cbe847NameHints: 'omo|ኦሞ',
    cbe847DefaultTemplate: '*847*1*4*8*7*7*7*5*{account}#',
    minAccountLength: 8,
    maxAccountLength: 16,
    sampleAccount: '1000123456789',
    defaultTemplate: '*847*1*4*8*7*7*7*5*{account}#',
  },
];

export const BANK_USSD_CONFIG_MAP: Record<string, BankUssdConfig> = BANK_USSD_CONFIGS.reduce(
  (acc, item) => {
    acc[item.bankId] = item;
    return acc;
  },
  {} as Record<string, BankUssdConfig>
);

export function buildUssdDialUri(
  template: string,
  cleanTarget: string,
  cleanAmt: string,
  isDefault?: boolean,
  mode: 'cbe_account' | 'phone_number' | 'other_banks' | 'other_wallets' = 'cbe_account',
  bankId?: string
): string {
  const bankCfg = bankId ? BANK_USSD_CONFIG_MAP[bankId] : undefined;

  if (isDefault) {
    if (mode === 'other_wallets') {
      if (bankId === 'wallet_mpesa') {
        return `tel:*733*99*5*1*${cleanTarget}*5%23`;
      }
      return `tel:*127*2*1*1*${cleanTarget}%23`;
    }
    if (mode === 'other_banks') {
      const menuVal847 = String(bankCfg?.cbe847MenuNumber || 5);
      const path847 = bankCfg?.cbe847MenuPath || menuVal847;
      const tpl = bankCfg?.cbe847DefaultTemplate || '*847*1*4*{bankMenuPath}*{account}#';
      const resolved = tpl
        .replace(/\{bankMenuPath\}|\[bankMenuPath\]/gi, path847)
        .replace(/\{bankMenu\}|\[bankMenu\]|\{menu\}/gi, menuVal847)
        .replace(/\{account\}/gi, cleanTarget);
      return `tel:${resolved.replace(/#/g, '%23')}`;
    }
    const prefix = mode === 'phone_number' ? '*847*1*1*' : '*847*1*2*';
    return cleanAmt
      ? `tel:${prefix}${cleanTarget}*${cleanAmt}%23`
      : `tel:${prefix}${cleanTarget}%23`;
  }

  let raw = (template || '').trim().replace(/^tel:/i, '');
  if (!raw) {
    if (mode === 'other_wallets') {
      if (bankId === 'wallet_mpesa') {
        return `tel:*733*99*5*1*${cleanTarget}*5%23`;
      }
      return `tel:*127*2*1*1*${cleanTarget}%23`;
    }
    if (mode === 'other_banks') {
      const menuVal847 = String(bankCfg?.cbe847MenuNumber || 5);
      const path847 = bankCfg?.cbe847MenuPath || menuVal847;
      const tpl = bankCfg?.cbe847DefaultTemplate || '*847*1*4*{bankMenuPath}*{account}#';
      const resolved = tpl
        .replace(/\{bankMenuPath\}|\[bankMenuPath\]/gi, path847)
        .replace(/\{bankMenu\}|\[bankMenu\]|\{menu\}/gi, menuVal847)
        .replace(/\{account\}/gi, cleanTarget);
      return `tel:${resolved.replace(/#/g, '%23')}`;
    }
    const prefix = mode === 'phone_number' ? '*847*1*1*' : '*847*1*2*';
    return cleanAmt
      ? `tel:${prefix}${cleanTarget}*${cleanAmt}%23`
      : `tel:${prefix}${cleanTarget}%23`;
  }

  // Convert URL-encoded # back temporarily so normalization handles both consistently
  raw = raw.replace(/%23/gi, '#').replace(/\s+/g, '');

  // Substitute per-bank menu path/number for either CBEBirr (*847#) or Safaricom M-PESA (*733#)
  if (mode === 'other_banks') {
    const isCbe847Template = /^\*847(?:\*|$|#)/i.test(raw);
    if (isCbe847Template) {
      const menuVal847 = String(bankCfg?.cbe847MenuNumber || 5);
      const path847 = bankCfg?.cbe847MenuPath || menuVal847;
      raw = raw.replace(/\{bankMenuPath\}|\[bankMenuPath\]/gi, path847);
      raw = raw.replace(/\{bankMenu\}|\[bankMenu\]|\{menu\}/gi, menuVal847);
    } else {
      const menuVal = String(bankCfg?.mpesaMenuNumber || 2);
      const pagePrefix =
        bankCfg && bankCfg.mpesaPage > 1
          ? `${Array(bankCfg.mpesaPage - 1).fill('99').join('*')}*${menuVal}`
          : menuVal;
      raw = raw.replace(/\{bankMenuPath\}|\[bankMenuPath\]/gi, pagePrefix);
      raw = raw.replace(/\{bankMenu\}|\[bankMenu\]|\{menu\}/gi, menuVal);
    }
  }

  // Substitute target placeholder variants (including {account number} / {accountnumber} / {account} / {phone})
  raw = raw.replace(
    /\{phone(?:_?number)?\}|\[phone(?:_?number)?\]|\{number\}|\[number\]|\{mobile\}|\[mobile\]|\{account(?:_?number)?\}|\[account(?:_?number)?\]|\{acc\}|\[acc\]/gi,
    cleanTarget
  );

  // Safaricom M-PESA (*733#) always uses 5 Birr to reach the confirmation screen and retrieve receiver name
  const isSafaricomMpesa = /^\*733(?:\*|$|#)/i.test(raw);
  const resolvedAmt = isSafaricomMpesa ? '5' : cleanAmt || '5';

  // Substitute amount placeholder variants
  raw = raw.replace(
    /\{amount(?:_?birr)?\}|\[amount(?:_?birr)?\]|\{amt\}|\[amt\]/gi,
    resolvedAmt
  );

  // If user saved *733*...*{target}# without trailing amount, automatically append *5 before #
  if (isSafaricomMpesa) {
    const bodyWithoutHash = raw.replace(/#$/, '');
    const parts = bodyWithoutHash.replace(/^\*/, '').split('*');
    if (parts[0] === '733' && parts.length >= 4 && parts[parts.length - 1] === cleanTarget) {
      raw = `${bodyWithoutHash}*5#`;
    } else if (cleanTarget && parts[0] === '733' && !raw.includes(cleanTarget) && mode === 'other_wallets') {
      raw = `*733*99*5*1*${cleanTarget}*5#`;
    }
  }

  // If user saved a bare *127# Telebirr profile without {phone}/{account}, preserve target in the tel URI
  // so Android runs the matching *127# step-by-step flow (CBE bank lookup vs phone-to-phone lookup).
  if (cleanTarget && /^\*127(?:\*|$|#)/i.test(raw) && !raw.includes(cleanTarget)) {
    const bodyWithoutHash = raw.replace(/#$/, '');
    if (mode === 'cbe_account' && /^\*127(?:\*2(?:\*2)?)?$/i.test(bodyWithoutHash)) {
      raw = `*127*2*2*99*99*9*${cleanTarget}#`;
    } else {
      raw = `${bodyWithoutHash}*${cleanTarget}#`;
    }
  }

  // If user saved a bare *847# or *847*1*2# CBE Account profile without {account}, preserve target account in the tel URI
  // so Android extracts isCbe847DirectAccount and runs *847# -> 1 -> 2 step-by-step.
  if (mode === 'cbe_account' && cleanTarget && /^\*847(?:\*|$|#)/i.test(raw) && !raw.includes(cleanTarget)) {
    const bodyWithoutHash = raw.replace(/#$/, '');
    if (/^\*847(?:\*1\*2?)?$/i.test(bodyWithoutHash)) {
      raw = `*847*1*2*${cleanTarget}#`;
    } else {
      raw = `${bodyWithoutHash}*${cleanTarget}#`;
    }
  }

  // Ensure USSD terminates with #
  if (!raw.endsWith('#')) {
    raw = `${raw}#`;
  }

  return `tel:${raw.replace(/#/g, '%23')}`;
}

export function formatUssdPreview(
  template: string,
  isDefault?: boolean,
  mode: 'cbe_account' | 'phone_number' | 'other_banks' | 'other_wallets' = 'cbe_account',
  bankId?: string
): string {
  const bankCfg = mode === 'other_banks' ? (bankId ? BANK_USSD_CONFIG_MAP[bankId] : BANK_USSD_CONFIG_MAP['awash']) : undefined;
  const sampleTarget =
    mode === 'other_wallets'
      ? bankId === 'wallet_mpesa' || /^\*733/.test((template || '').trim())
        ? '0711223344'
        : '0911223344'
      : mode === 'phone_number'
        ? '0911223344'
        : mode === 'other_banks'
          ? bankCfg?.sampleAccount || '014251536119300'
          : '1000123456789';
  const uri = buildUssdDialUri(template, sampleTarget, '', isDefault, mode, mode === 'other_banks' ? bankCfg?.bankId || bankId : bankId);
  return uri.replace(/^tel:/i, '').replace(/%23/gi, '#');
}

export interface BankItem {
  id: string;
  name: string;
  image: string;
  shortName?: string;
}

export interface SavedBankReceiver {
  id: string;
  bankId: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  dupTag?: string;
  shortId?: string;
  regLabel?: string;
}

export const ALL_BANKS: BankItem[] = [
  { id: 'abay', name: 'Abay Bank', image: '/assets/banks/bank_abay.png' },
  { id: 'addis_intl', name: 'Addis International Bank', image: '/assets/banks/bank_addis_international.png' },
  { id: 'ahadu', name: 'Ahadu Bank', image: '/assets/banks/bank_ahadu.png' },
  { id: 'amhara', name: 'Amhara Bank', image: '/assets/banks/bank_amhara.png' },
  { id: 'awash', name: 'Awash International Bank', image: '/assets/banks/bank_awash.png' },
  { id: 'abyssinia', name: 'Bank of Abyssinia', image: '/assets/banks/bank_abyssinia.png' },
  { id: 'berhan', name: 'Berhan International Bank', image: '/assets/banks/bank_berhan.png' },
  { id: 'bunna', name: 'Bunna International Bank', image: '/assets/banks/bank_bunna.png' },
  { id: 'cooperative_oromia', name: 'Cooperative Bank of Oromia', image: '/assets/banks/bank_cooperative_oromia.png' },
  { id: 'dashen', name: 'Dashen Bank', image: '/assets/banks/bank_dashen.png' },
  { id: 'debub_global', name: 'Debub Global bank', image: '/assets/banks/bank_debub_global.png' },
  { id: 'enat', name: 'Enat Bank', image: '/assets/banks/bank_enat.png' },
  { id: 'gada', name: 'Gada Bank', image: '/assets/banks/bank_gada.png' },
  { id: 'goh_betoch', name: 'Goh Betoch', image: '/assets/banks/bank_goh_betoch.png' },
  { id: 'hibret', name: 'Hibret Bank', image: '/assets/banks/bank_hibret.png' },
  { id: 'hijira', name: 'Hijira Bank', image: '/assets/banks/bank_hijira.png' },
  { id: 'lion', name: 'Lion Bank(P2P switched)', image: '/assets/banks/bank_lion.png' },
  { id: 'nib', name: 'Nib International Bank', image: '/assets/banks/bank_nib.png' },
  { id: 'nisr_microfinance', name: 'Nisr Micro Finance', image: '/assets/banks/bank_nisr_microfinance.png' },
  { id: 'omo', name: 'Omo Bank', image: '/assets/banks/bank_omo.png' },
  { id: 'oromia', name: 'Oromia Bank', image: '/assets/banks/bank_oromia.png' },
  { id: 'rammis', name: 'Rammis Bank', image: '/assets/banks/bank_rammis.png' },
  { id: 'sahal', name: 'Sahal Bank', image: '/assets/banks/bank_sahal.png' },
  { id: 'shabelle', name: 'Shabelle Bank', image: '' },
  { id: 'sidama', name: 'Sidama Bank', image: '/assets/banks/bank_sidama.png' },
  { id: 'siinqee', name: 'Siinqee Bank', image: '/assets/banks/bank_siinqee.png' },
  { id: 'siket', name: 'Siket Bank', image: '/assets/banks/bank_siket.png' },
  { id: 'tsedey', name: 'Tsedey Bank', image: '/assets/banks/bank_tsedey.png' },
  { id: 'tsehay', name: 'Tsehay Bank', image: '/assets/banks/bank_tsehay.png' },
  { id: 'wegagen', name: 'Wegagen Bank', image: '/assets/banks/bank_wegagen.png' },
  { id: 'zamzam', name: 'ZamZam Bank', image: '/assets/banks/bank_zamzam.png' },
  { id: 'zemen', name: 'Zemen Bank', image: '/assets/banks/bank_zemen.png' },
];

export const DEFAULT_SAVED_BANK_RECEIVERS: SavedBankReceiver[] = [];

export interface WalletItem {
  id: string;
  name: string;
  image: string;
}

export interface SavedWalletReceiver {
  id: string;
  walletId: string;
  walletName: string;
  accountNumber: string;
  accountName: string;
  dupTag?: string;
  shortId?: string;
  regLabel?: string;
}

export const ALL_WALLETS: WalletItem[] = [
  { id: 'wallet_nisir', name: 'Nisir Micro Finance', image: '/assets/wallets/wallet_nisir.png' },
  { id: 'wallet_halal_pay', name: 'Halal Pay', image: '/assets/wallets/wallet_halal_pay.png' },
  { id: 'wallet_vision_fund', name: 'Vision Fund MF', image: '/assets/wallets/wallet_vision_fund.png' },
  { id: 'wallet_yaya', name: 'Yaya Wallet', image: '/assets/wallets/wallet_yaya.png' },
  { id: 'wallet_vitabirr', name: 'VitaBirr Financial Services SC', image: '/assets/wallets/wallet_vitabirr.png' },
  { id: 'wallet_decsi', name: 'DECSI-Microfinance', image: '/assets/wallets/wallet_decsi.png' },
  { id: 'wallet_hcash', name: 'H-CASH', image: '/assets/wallets/wallet_hcash.png' },
  { id: 'wallet_sahay_pay', name: 'SAHAY PAY', image: '/assets/wallets/wallet_sahay_pay.png' },
  { id: 'wallet_amigos_saccos', name: 'Amigos SACCOS Ltd', image: '/assets/wallets/wallet_amigos_saccos.png' },
  { id: 'wallet_kacha_dfs', name: 'Kacha DFS', image: '/assets/wallets/wallet_kacha_dfs.png' },
  { id: 'wallet_kaafi_mf', name: 'KAAFI Micro Finance', image: '/assets/wallets/wallet_kaafi_mf.png' },
  { id: 'wallet_rays_mf', name: 'Rays Micro Finance', image: '/assets/wallets/wallet_rays_mf.png' },
  { id: 'wallet_coopay_ebirr', name: 'Coopay E-Birr', image: '/assets/wallets/wallet_coopay_ebirr.png' },
  { id: 'wallet_metemamen_mfi', name: 'Metemamen MFI', image: '/assets/wallets/wallet_metemamen_mfi.png' },
  { id: 'wallet_dire_mf', name: 'DIRE Micro Finance', image: '/assets/wallets/wallet_dire_mf.png' },
  { id: 'wallet_sahal_mfi', name: 'Sahal MFI', image: '/assets/wallets/wallet_sahal_mfi.png' },
  { id: 'wallet_telebirr', name: 'TELEBIRR', image: '/assets/wallets/wallet_telebirr.png' },
  { id: 'wallet_ahadu_ebirr', name: 'Ahadu E-Birr', image: '/assets/wallets/wallet_ahadu_ebirr.png' },
  { id: 'wallet_nib_ebirr', name: 'NIB EBIRR', image: '/assets/wallets/wallet_nib_ebirr.png' },
  { id: 'wallet_digaf_mf', name: 'Digaf Micro Credit Provider S.C', image: '/assets/wallets/wallet_digaf_mf.png' },
  { id: 'wallet_wegagen_ebirr', name: 'Wegagen E-Birr', image: '/assets/wallets/wallet_wegagen_ebirr.png' },
  { id: 'wallet_one_mf', name: 'One Micro Finance', image: '/assets/wallets/wallet_one_mf.png' },
  { id: 'wallet_dedebit_mfi', name: 'Dedebit MFI', image: '/assets/wallets/wallet_dedebit_mfi.png' },
  { id: 'wallet_mpesa', name: 'MPESA', image: '/assets/wallets/wallet_mpesa.png' },
  { id: 'wallet_yehulu_saccos', name: 'Yehulu SACCOS', image: '/assets/wallets/wallet_yehulu_saccos.png' },
];

export const DEFAULT_SAVED_WALLET_RECEIVERS: SavedWalletReceiver[] = [];


export interface TransactionItem {
  id: string;
  title: string;
  date: string;
  amount: string | number;
  type: 'credit' | 'debit';
  ref?: string;
  account?: string;
  receiverName?: string;
  orderId?: string;
  status?: string;
  debitAccountType?: string;
  creditAccountType?: string;
  bank?: string;
  reason?: string;
  serviceCharge?: string | number;
  vat?: string | number;
  totalCharges?: string | number;
  totalPaidAmount?: string | number;
}

export const DEFAULT_TRANSACTIONS: TransactionItem[] = [];

export const RECENT_TRANSFER_TTL_MS = 24 * 60 * 60 * 1000;

export function normalizeInstitutionKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function getRecentTxTimestampMs(tx: TransactionItem): number {
  const idMatch = typeof tx.id === 'string' ? tx.id.match(/^tx-(\d{13})$/) : null;
  if (idMatch) {
    const parsedIdMs = Number(idMatch[1]);
    if (Number.isFinite(parsedIdMs) && parsedIdMs > 0) return parsedIdMs;
  }
  if (typeof tx.date === 'string' && tx.date.trim()) {
    const parsedDateMs = Date.parse(tx.date.trim().replace(' ', 'T'));
    if (Number.isFinite(parsedDateMs) && parsedDateMs > 0) return parsedDateMs;
  }
  return 0;
}

export function resolveRecentBankLogo(bankName?: string): string {
  const raw = (bankName || '').trim().toLowerCase();
  if (!raw) return '/assets/cbe_recent_coin_icon.png';
  const norm = normalizeInstitutionKey(raw);
  const matched = ALL_BANKS.find(
    (b) =>
      b.name.toLowerCase() === raw ||
      b.id.toLowerCase() === raw ||
      normalizeInstitutionKey(b.name) === norm
  );
  return matched ? matched.image : '/assets/cbe_recent_coin_icon.png';
}

export function resolveRecentWalletLogo(walletName?: string): string {
  const raw = (walletName || '').trim().toLowerCase();
  if (!raw) return '/assets/cbe_recent_coin_icon.png';
  const norm = normalizeInstitutionKey(raw);
  const matched = ALL_WALLETS.find(
    (w) =>
      w.name.toLowerCase() === raw ||
      w.id.toLowerCase() === raw ||
      normalizeInstitutionKey(w.name) === norm
  );
  return matched ? matched.image : '/assets/cbe_recent_coin_icon.png';
}

export const DEFAULT_SAVED_ACCOUNT_RECEIVERS: SavedReceiver[] = [];

export const DEFAULT_SAVED_PHONE_RECEIVERS: SavedReceiver[] = [];

export const ALL_APP_ASSETS: string[] = [
  '/screens/screen_send_money_phone.png',
  '/screens/screen_1_splash.png',
  '/screens/screen_splash_2.png',
  '/screens/screen_2_phone_clean.png',
  '/screens/screen_3_pin.png',
  '/screens/screen_transfer_pin_clean.png',
  '/screens/confirm_pin_page.png',
  '/screens/screen_cbe_send_money_clean.png',
  '/screens/receipt_page.png',
  '/screens/official_receipt_hq.png',
  '/screens/transaction_detail.png',
  '/assets/aistudio/transaction__1724e170.png',
  '/screens/recent_tx_header_tabs.png',
  '/screens/tx_arrow_up_icon.png',
  '/screens/tx_arrow_down_green_icon.png',
  '/screens/map_fab_perfect.png',
  '/assets/aistudio/Screenshot_20261027-145909_9889e698.png',
  '/assets/aistudio/loding__d053620a.png',
  '/assets/aistudio/cbe_transfer_logo_static.png',
  '/assets/aistudio/cbe_transfer_ring_spinner.png',
  '/assets/aistudio/cbe_birr_center_logo_clean.png',
  '/assets/cbe_authentic_receipt_qr_exact.png',
  '/assets/eye_open_icon.png',
  '/assets/eye_off_icon.png',
  '/assets/next_button_active.png',
  '/assets/banners/cbe_banner_card_1.png',
  '/assets/banners/cbe_banner_card_2.png',
  '/assets/banners/cbe_banner_card_3.png',
  '/assets/banners/cbe_banner_card_4.png',
  '/assets/banners/cbe_banner_card_5.png',
  '/assets/banners/cbe_banner_dots_1.png',
  '/assets/banners/cbe_banner_dots_2.png',
  '/assets/banners/cbe_banner_dots_3.png',
  '/assets/banners/cbe_banner_dots_4.png',
  '/assets/banners/cbe_banner_dots_5.png',
  '/screens/clean/home_bottom_nav_notext.png',
  '/screens/clean/floating_qr_notext.png',
  '/screens/clean/send_money_popup_notext.png',
  '/screens/clean/pay_fixed_top_notext.png',
  '/screens/clean/pay_middle_scroll_notext.png',
  '/screens/clean/pay_fixed_bottom_notext.png',
  '/screens/clean/cbe_beje_notext.png',
  '/screens/clean/mini_apps_notext.png',
  '/screens/clean/others_fixed_top_notext.png',
  '/screens/clean/others_menu_notext.png',
  '/screens/clean/others_logout_notext.png',
  '/screens/clean/others_fixed_bottom_notext.png',
  '/assets/clean/home_top_bs_rh_notext.png',
  '/assets/clean/home_top_bh_rh_notext.png',
  '/assets/clean/home_top_bs_rs_notext.png',
  '/assets/clean/home_top_bh_rs_notext.png',
  '/assets/clean/white_card_services_notext.png',
  '/assets/clean/home_scroll_down_notext.png',
  '/assets/banks/screen_bank_transfer_base.png',
  '/assets/banks/sheet_header.png',
  '/assets/wallets/screen_wallet_transfer_base_clean.png',
  '/assets/wallets/sheet_header.png',
];

export function generateTxRef() {
  // Always generates a unified CBEBirr Transaction ID starting with "DL" + mixed letters and digits
  return generateCbeDlTxnId();
}
