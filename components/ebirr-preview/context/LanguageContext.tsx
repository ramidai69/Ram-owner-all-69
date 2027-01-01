'use client';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type AppLanguage = 'amharic' | 'afaan_oromo' | 'somali' | 'english';

const LANG_STORAGE_KEY = 'ebirr_app_language_v1';

function loadSavedLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'english';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (
      saved === 'amharic' ||
      saved === 'afaan_oromo' ||
      saved === 'somali' ||
      saved === 'english'
    ) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'english';
}

export interface TranslationDict {
  // Common UI
  selectAccount: string;
  ebirrAccount: string;
  bankAccount: string;
  amount: string;
  description: string;
  submit: string;
  next: string;
  update: string;
  ok: string;
  cancel: string;
  save: string;
  reset: string;
  search: string;
  alert: string;
  startDate: string;
  endDate: string;
  phoneNumber: string;
  emailAddress: string;
  enterAmount: string;
  submitted: string;
  noReportsToShow: string;

  // Home
  goodMorning: string;
  goodAfternoon: string;
  goodNight: string;
  accountBalance: string;
  shadowBalance: string;
  sendMoney: string;
  cashOut: string;
  payBills: string;
  merchantPayments: string;
  mobileTopUps: string;
  ebirrToCbe: string;
  reports: string;
  transferOtherBanks: string;
  money: string;
  scanPay: string;
  feres: string;

  // Send Money
  receiverMobile: string;
  verifyReceiver: string;
  receiverName: string;

  // Transfer to other banks / CBE
  transferOtherBanksHeader: string;
  selectBank: string;
  beneficiaryAccountNumber: string;
  verifyBeneficiary: string;
  beneficiaryName: string;

  // Cash Out
  cashOutAgent: string;
  cashOutAtm: string;
  agentId: string;
  verifyAgent: string;
  agentName: string;
  atmNoticeTitle: string;
  withdraw: string;

  // Merchant Payments
  merchantId: string;
  verifyMerchant: string;
  merchantName: string;
  invoiceDescriptionOptional: string;
  tipAmountOptional: string;

  // Reports
  myActivity: string;
  filterByCustomer: string;
  miniStatement: string;
  emailMyActivity: string;
  bankActivityReport: string;

  // TopUp
  topUp: string;
  airtimeRecharge: string;
  bundleRecharge: string;
  rechargeForFriend: string;
  payNow: string;
  buyNow: string;

  // Pay Bills
  myBillers: string;
  billerCategory: string;
  billerList: string;
  billHistory: string;
  billPayment: string;
  addBillerBeneficiary: string;
  forSelf: string;
  forOther: string;
  billingCompany: string;
  serviceNumber: string;
  consumerNumber: string;
  nickShortName: string;
  historyNotFound: string;
  billerCats: Record<
    | 'ethio-telecom'
    | 'tax-government'
    | 'education'
    | 'electric-utility'
    | 'entertainment'
    | 'water-supply'
    | 'airline-tickets'
    | 'haji-payments'
    | 'associations-memberships'
    | 'clean-city',
    string
  >;

  // Settings
  settings: string;
  verifyFayda: string;
  myAccount: string;
  generateQr: string;
  fuelPayment: string;
  referrals: string;
  security: string;
  appearance: string;
  shareApp: string;
  switchBank: string;
  logout: string;
  aboutEbirr: string;

  // My Account
  customerProfile: string;
  addressInformation: string;
  identityInformation: string;
  subscriptionInfo: string;
  firstName: string;
  middleName: string;
  lastName: string;
  gender: string;
  male: string;
  female: string;
  contactNumber: string;
  passportNumber: string;
  idNumberSsn: string;
  languageLabel: string;
  customerClass: string;
  houseApartment: string;
  street: string;
  zipPostalCode: string;
  country: string;
  state: string;
  city: string;
  selectCountry: string;
  selectState: string;
  selectCity: string;
  frontCaptureScan: string;
  backCaptureScan: string;
  noImageAvailable: string;
  subscriptionIdMobile: string;
  subscriberId: string;
  payMode: string;
  productBrand: string;
  username: string;
  deviceId: string;
  accountTitleDefault: string;
  accountCurrencyDefault: string;

  // Confirm Dialog & common feedback
  confirmTitle: string;
  confirmSendPrefix: string;
  confirmSendTo: string;
  receiverNotFound: string;
  fillAllFields: string;
  errorTitle: string;

  // KAAFI Dashboard & Sub-Pages
  kaafiBalanceQuery: string;
  kaafiEbirrToBank: string;
  kaafiBankToEbirr: string;
  kaafiActToAct: string;
  kaafiMiniStatement: string;
  kaafiExchangeRate: string;
  kaafiExchangeRates: string;
  kaafiOpenBankAccount: string;
  noAccount: string;
  bankAccountNumber: string;
  ac2acTransfer: string;
  savedTab: string;
  newTab: string;
  beneficiariesList: string;
  nameLabel: string;
  numberLabel: string;
  saveBeneficiary: string;
  codeLabel: string;
  enquire: string;
  openKaafiTitle: string;
  openKaafiHero: string;
  openNewAccountHero: string;
  instructions: string;
  personalDetails: string;
  kaafiInstr1: string;
  kaafiInstr2: string;
  kaafiInstr3: string;
  startBtn: string;
  backBtn: string;
  fullNameLabel: string;
  fullNameHint: string;
  motherNameLabel: string;
  dobLabel: string;
  dobHint: string;
  pobLabel: string;
  sexLabel: string;
  maritalStatusLabel: string;
  jobStatusLabel: string;
  employerNameLabel: string;
  jobLocationLabel: string;
  jobTypeLabel: string;
  jobTitleLabel: string;
  purposeLabel: string;
  sourceIncomeLabel: string;
  taxCountryLabel: string;
  taxNumberLabel: string;
  selectOption: string;

  // Settings Sub-Screens
  verifyFriend: string;
  friendMobilePlaceholder: string;
  continueBtn: string;
  accountQrCode: string;
  transactionQrCode: string;
  invoiceDescLabel: string;
  generateBtn: string;
  payFuelBill: string;
  myCars: string;
  billId: string;
  payBtn: string;
  plateNumber: string;
  changePassword: string;
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
  passwordUpdated: string;
  incorrectOldPassword: string;
  passwordsDoNotMatch: string;
  changeUssdPin: string;
  oldPin: string;
  newPin: string;
  confirmNewPin: string;
  ussdPinUpdated: string;
  incorrectOldPin: string;
  pinsDoNotMatch: string;
  changeEmail: string;
  emailUpdated: string;
  notificationSettings: string;
  referralBalance: string;
  leftLabel: string;
  minAmountAlert: string;
  fieldRequired: string;
  serverErrorMsg: string;
  confirmationTitle: string;
  bankFeeChargeLine: string;
  bankFeeConfirmLine: string;
}

const ENGLISH: TranslationDict = {
  selectAccount: 'Select account',
  ebirrAccount: 'Ebirr Account',
  bankAccount: 'Bank Account',
  amount: 'Amount',
  description: 'Description',
  submit: 'Submit',
  next: 'Next',
  update: 'Update',
  ok: 'OK',
  cancel: 'Cancel',
  save: 'Save',
  reset: 'Reset',
  search: 'Search',
  alert: 'Alert!',
  startDate: 'Start date',
  endDate: 'End date',
  phoneNumber: 'Phone number',
  emailAddress: 'Email Address',
  enterAmount: 'Enter Amount',
  submitted: 'Submitted',
  noReportsToShow: 'No reports to show!',

  goodMorning: 'Good Morning',
  goodAfternoon: 'Good Afternoon',
  goodNight: 'Good Night',
  accountBalance: 'Account Balance',
  shadowBalance: 'Shadow Balance',
  sendMoney: 'Send Money',
  cashOut: 'Cash Out',
  payBills: 'Pay Bills',
  merchantPayments: 'Merchant Payments',
  mobileTopUps: 'Mobile Top Ups',
  ebirrToCbe: 'Ebirr To CBE Bank',
  reports: 'Reports',
  transferOtherBanks: 'Transfer to other banks',
  money: 'Money',
  scanPay: 'Scan & Pay',
  feres: 'Feres',

  receiverMobile: 'Receiver Mobile',
  verifyReceiver: 'Verify Receiver',
  receiverName: 'Receiver Name',

  transferOtherBanksHeader: 'Ebirr To Other Banks',
  selectBank: 'Select Bank',
  beneficiaryAccountNumber: 'Beneficiary Account Number',
  verifyBeneficiary: 'Verify Beneficiary',
  beneficiaryName: 'Beneficiary Name',

  cashOutAgent: 'Cash out via agent',
  cashOutAtm: 'Cash out via ATM',
  agentId: 'Agent ID',
  verifyAgent: 'Verify Agent',
  agentName: 'Agent Name',
  atmNoticeTitle: 'Cash out via ATM',
  withdraw: 'Withdraw',

  merchantId: 'Merchant Id',
  verifyMerchant: 'Verify Merchant',
  merchantName: 'Merchant Name',
  invoiceDescriptionOptional: 'Invoice / Description (Optional)',
  tipAmountOptional: 'Tip Amount (Optional)',

  myActivity: 'My Activity',
  filterByCustomer: 'Filter by Customer',
  miniStatement: 'Mini Statement',
  emailMyActivity: 'Email My Activity',
  bankActivityReport: 'Bank Activity Report',

  topUp: 'TopUp',
  airtimeRecharge: 'AIRTIME RECHARGE',
  bundleRecharge: 'BUNDLE RECHARGE',
  rechargeForFriend: 'Recharge for a friend',
  payNow: 'Pay Now',
  buyNow: 'Buy Now',

  myBillers: 'My Billers',
  billerCategory: 'Biller Category',
  billerList: 'Biller List',
  billHistory: 'Bill History',
  billPayment: 'Bill Payment',
  addBillerBeneficiary: 'Add Biller Beneficiary',
  forSelf: 'For Self',
  forOther: 'For Other',
  billingCompany: 'Billing Company',
  serviceNumber: 'Service Number',
  consumerNumber: 'Consumer Number',
  nickShortName: 'Nick/Short Name',
  historyNotFound: 'History not found!',
  billerCats: {
    'ethio-telecom': 'Pay Ethio Telecom Bill',
    'tax-government': 'Tax and Goverment Services',
    education: 'Education',
    'electric-utility': 'Electric Utility',
    entertainment: 'Entertainment',
    'water-supply': 'Water supply',
    'airline-tickets': 'Airline Tickets',
    'haji-payments': 'Haji Instance Payments',
    'associations-memberships': 'Associations AND Memberships',
    'clean-city': 'Clean City',
  },

  settings: 'Settings',
  verifyFayda: 'Verify with Fayda (NID)',
  myAccount: 'My Account',
  generateQr: 'Generate QR Code',
  fuelPayment: 'Fuel Payment',
  referrals: 'Referrals',
  security: 'Security',
  appearance: 'Appearance',
  shareApp: 'Share App',
  switchBank: 'Switch Bank',
  logout: 'Logout',
  aboutEbirr: 'About Ebirr',

  customerProfile: 'Customer Profile',
  addressInformation: 'Address Information',
  identityInformation: 'Identity Information',
  subscriptionInfo: 'Subscription Info',
  firstName: 'First name',
  middleName: 'Middle Name',
  lastName: 'Last Name',
  gender: 'Gender',
  male: 'Male',
  female: 'Female',
  contactNumber: 'Contact Number',
  passportNumber: 'Passport Number',
  idNumberSsn: 'ID Number/SSN',
  languageLabel: 'Language',
  customerClass: 'Customer Class',
  houseApartment: 'House/ Apartment',
  street: 'Street',
  zipPostalCode: 'ZIP/Postal Code',
  country: 'Country',
  state: 'State',
  city: 'City',
  selectCountry: 'Select Country',
  selectState: 'Select State',
  selectCity: 'Select City',
  frontCaptureScan: 'Front Capture/Scan',
  backCaptureScan: 'Back Capture/Scan',
  noImageAvailable: 'NO IMAGE\nAVAILABLE',
  subscriptionIdMobile: 'Subscription ID (Mobile Number)',
  subscriberId: 'Subscriber ID',
  payMode: 'Pay Mode',
  productBrand: 'Product Brand',
  username: 'Username',
  deviceId: 'Device ID',
  accountTitleDefault: 'Account Title (Default)',
  accountCurrencyDefault: 'Account Currency (Default)',

  confirmTitle: 'Confirm',
  confirmSendPrefix: 'Are you sure you want to send',
  confirmSendTo: 'to',
  receiverNotFound: 'Receiver not found',
  fillAllFields: 'Fill all fields',
  errorTitle: 'Error!',

  kaafiBalanceQuery: 'Bank Balance Query',
  kaafiEbirrToBank: 'Ebirr to Bank',
  kaafiBankToEbirr: 'Bank to Ebirr',
  kaafiActToAct: 'Act. to Act',
  kaafiMiniStatement: 'Bank Mini Statement',
  kaafiExchangeRate: 'Exchange Rate',
  kaafiExchangeRates: 'Exchange Rates',
  kaafiOpenBankAccount: 'Open Bank Account',
  noAccount: 'No account',
  bankAccountNumber: 'Bank Account Number',
  ac2acTransfer: 'Ac2Ac Transfer',
  savedTab: 'SAVED',
  newTab: 'NEW',
  beneficiariesList: 'Beneficiaries List',
  nameLabel: 'Name',
  numberLabel: 'Number',
  saveBeneficiary: 'save beneficiary',
  codeLabel: 'Code',
  enquire: 'Enquire',
  openKaafiTitle: 'Open Kaafi Bank Account',
  openKaafiHero: 'Open Kaafi Micro Finance Account',
  openNewAccountHero: 'Open New Account',
  instructions: 'Instructions',
  personalDetails: 'Personal Details',
  kaafiInstr1:
    'Your new Kaafi Micro Finance account will soon be available for use; just follow a few simple procedures, and you can start using it any where any time.',
  kaafiInstr2:
    'Before you begin the procedure make sure you have all the necessary documents such as passport or other government-issued identification.',
  kaafiInstr3:
    'We will ask you to upload your documents along the process, so be sure to have them ready on your device.',
  startBtn: 'Start',
  backBtn: 'Back',
  fullNameLabel: 'Full Name:',
  fullNameHint: 'Type your name as it is written on your document',
  motherNameLabel: "Mother's Name:",
  dobLabel: 'Date Of Birth:',
  dobHint: 'Example 01/01/1999',
  pobLabel: 'Place Of Birth:',
  sexLabel: 'Sex :',
  maritalStatusLabel: 'Marital Status:',
  jobStatusLabel: 'Job Status:',
  employerNameLabel: "Employer's Name:",
  jobLocationLabel: 'Job Location:',
  jobTypeLabel: 'Job Type:',
  jobTitleLabel: 'Job Title:',
  purposeLabel: 'Purpose of account opening:',
  sourceIncomeLabel: 'Source of Income:',
  taxCountryLabel: 'Country do you pay tax:',
  taxNumberLabel: 'Tax SSN or ITIN number:',
  selectOption: 'Select',

  verifyFriend: 'Verify a friend',
  friendMobilePlaceholder: "Friend's mobile number",
  continueBtn: 'Continue',
  accountQrCode: 'Account QR Code',
  transactionQrCode: 'Transaction QR Code',
  invoiceDescLabel: 'Invoice / Description',
  generateBtn: 'Generate',
  payFuelBill: 'Pay fuel Bill',
  myCars: 'My Cars',
  billId: 'Bill Id',
  payBtn: 'Pay',
  plateNumber: 'Plate Number',
  changePassword: 'Change Password',
  oldPassword: 'Old Password',
  newPassword: 'New Password',
  confirmPassword: 'Confirm Password',
  passwordUpdated: 'Password updated',
  incorrectOldPassword: 'Incorrect old password',
  passwordsDoNotMatch: 'Passwords do not match',
  changeUssdPin: 'Change USSD PIN',
  oldPin: 'Old PIN',
  newPin: 'New PIN',
  confirmNewPin: 'Confirm New PIN',
  ussdPinUpdated: 'USSD PIN updated',
  incorrectOldPin: 'Incorrect old PIN',
  pinsDoNotMatch: 'PINs do not match',
  changeEmail: 'Change Email',
  emailUpdated: 'Email updated',
  notificationSettings: 'Notification Settings',
  referralBalance: 'Referral Balance',
  leftLabel: 'Left',
  minAmountAlert: 'Receiver transaction amount must be greater than 5',
  fieldRequired: 'This field is required',
  serverErrorMsg: 'Something went wrong with the server. Please contact support center.',
  confirmationTitle: 'Confirmation',
  bankFeeChargeLine:
    'The charge for {currency}{amount} is {currency}{charge} with VAT PLUS 5% Disaster Risk  Management Commission: {currency}{drmc}',
  bankFeeConfirmLine:
    'Are you sure to Transfer {currency}{amount} to {receiver} ({account}) on {bank}?',
};

const AMHARIC: TranslationDict = {
  selectAccount: 'ሂሳብ ይምረጡ',
  ebirrAccount: 'የኢብር ሂሳብ',
  bankAccount: 'የባንክ ሂሳብ',
  amount: 'መጠን',
  description: 'መግለጫ',
  submit: 'ላክ',
  next: 'ቀጣይ',
  update: 'አዘምን',
  ok: 'እሺ',
  cancel: 'ሰርዝ',
  save: 'አስቀምጥ',
  reset: 'ዳግም አስጀምር',
  search: 'ፈልግ',
  alert: 'ማስጠንቀቂያ!',
  startDate: 'የመጀመሪያ ቀን',
  endDate: 'የመጨረሻ ቀን',
  phoneNumber: 'ስልክ ቁጥር',
  emailAddress: 'ኢሜይል አድራሻ',
  enterAmount: 'መጠን ያስገቡ',
  submitted: 'ተልኳል',
  noReportsToShow: 'ምንም ሪፖርት አልተገኘም!',

  goodMorning: 'እንደምን አደሩ',
  goodAfternoon: 'እንደምን ዋሉ',
  goodNight: 'እንደምን አመሹ',
  accountBalance: 'የሂሳብ ቀሪ',
  shadowBalance: 'ተጨማሪ ቀሪ',
  sendMoney: 'ገንዘብ ይላኩ',
  cashOut: 'ገንዘብ ማውጣት',
  payBills: 'ሂሳብ ይክፈሉ',
  merchantPayments: 'የነጋዴ ክፍያዎች',
  mobileTopUps: 'ሞባይል ካርድ መሙላት',
  ebirrToCbe: 'ኢብር ወደ ንግድ ባንክ',
  reports: 'ሪፖርቶች',
  transferOtherBanks: 'ወደ ሌሎች ባንኮች ያስተላልፉ',
  money: 'ገንዘብ',
  scanPay: 'ስካን እና ክፍያ',
  feres: 'ፈረስ',

  receiverMobile: 'የተቀባይ ስልክ ቁጥር',
  verifyReceiver: 'ተቀባይን ያረጋግጡ',
  receiverName: 'የተቀባይ ስም',

  transferOtherBanksHeader: 'ኢብር ወደ ሌሎች ባንኮች',
  selectBank: 'ባንክ ይምረጡ',
  beneficiaryAccountNumber: 'የተቀባይ ሂሳብ ቁጥር',
  verifyBeneficiary: 'ተቀባይን ያረጋግጡ',
  beneficiaryName: 'የተቀባይ ስም',

  cashOutAgent: 'በወኪል ገንዘብ ማውጣት',
  cashOutAtm: 'በኤቲኤም ገንዘብ ማውጣት',
  agentId: 'የወኪል መለያ',
  verifyAgent: 'ወኪልን ያረጋግጡ',
  agentName: 'የወኪል ስም',
  atmNoticeTitle: 'በኤቲኤም ገንዘብ ማውጣት',
  withdraw: 'አውጣ',

  merchantId: 'የነጋዴ መለያ',
  verifyMerchant: 'ነጋዴን ያረጋግጡ',
  merchantName: 'የነጋዴ ስም',
  invoiceDescriptionOptional: 'ደረሰኝ / መግለጫ (አማራጭ)',
  tipAmountOptional: 'የቲፕ መጠን (አማራጭ)',

  myActivity: 'የእኔ እንቅስቃሴ',
  filterByCustomer: 'በደንበኛ አጣራ',
  miniStatement: 'አጭር መግለጫ',
  emailMyActivity: 'እንቅስቃሴዬን በኢሜይል ላክ',
  bankActivityReport: 'የባንክ እንቅስቃሴ ሪፖርት',

  topUp: 'ካርድ መሙላት',
  airtimeRecharge: 'የአየር ሰዓት መሙላት',
  bundleRecharge: 'ፓኬጅ መሙላት',
  rechargeForFriend: 'ለጓደኛ ይሙሉ',
  payNow: 'አሁን ይክፈሉ',
  buyNow: 'አሁን ይግዙ',

  myBillers: 'የእኔ ከፋዮች',
  billerCategory: 'የከፋይ ምድብ',
  billerList: 'የከፋዮች ዝርዝር',
  billHistory: 'የክፍያ ታሪክ',
  billPayment: 'የሂሳብ ክፍያ',
  addBillerBeneficiary: 'ከፋይ ተጠቃሚ ያክሉ',
  forSelf: 'ለራስ',
  forOther: 'ለሌላ',
  billingCompany: 'ክፍያ ድርጅት',
  serviceNumber: 'የአገልግሎት ቁጥር',
  consumerNumber: 'የደንበኛ ቁጥር',
  nickShortName: 'አጭር ስም',
  historyNotFound: 'ታሪክ አልተገኘም!',
  billerCats: {
    'ethio-telecom': 'የኢትዮ ቴሌኮም ሂሳብ',
    'tax-government': 'ግብር እና የመንግስት አገልግሎቶች',
    education: 'ትምህርት',
    'electric-utility': 'ኤሌክትሪክ አገልግሎት',
    entertainment: 'መዝናኛ',
    'water-supply': 'የውሃ አቅርቦት',
    'airline-tickets': 'የአየር መንገድ ትኬቶች',
    'haji-payments': 'የሐጅ ክፍያዎች',
    'associations-memberships': 'ማህበራት እና አባልነቶች',
    'clean-city': 'ንጹህ ከተማ',
  },

  settings: 'ቅንብሮች',
  verifyFayda: 'በፋይዳ ያረጋግጡ (NID)',
  myAccount: 'የእኔ መለያ',
  generateQr: 'QR ኮድ ይፍጠሩ',
  fuelPayment: 'የነዳጅ ክፍያ',
  referrals: 'ግብዣዎች',
  security: 'ደህንነት',
  appearance: 'መልክ',
  shareApp: 'መተግበሪያውን ያጋሩ',
  switchBank: 'ባንክ ይቀይሩ',
  logout: 'ውጣ',
  aboutEbirr: 'ስለ ኢብር',

  customerProfile: 'የደንበኛ መገለጫ',
  addressInformation: 'የአድራሻ መረጃ',
  identityInformation: 'የማንነት መረጃ',
  subscriptionInfo: 'የደንበኝነት መረጃ',
  firstName: 'የመጀመሪያ ስም',
  middleName: 'የአባት ስም',
  lastName: 'የአያት ስም',
  gender: 'ጾታ',
  male: 'ወንድ',
  female: 'ሴት',
  contactNumber: 'ስልክ ቁጥር',
  passportNumber: 'የፓስፖርት ቁጥር',
  idNumberSsn: 'የመታወቂያ ቁጥር',
  languageLabel: 'ቋንቋ',
  customerClass: 'የደንበኛ ደረጃ',
  houseApartment: 'ቤት / አፓርታማ',
  street: 'ጎዳና',
  zipPostalCode: 'የፖስታ ኮድ',
  country: 'ሀገር',
  state: 'ክልል',
  city: 'ከተማ',
  selectCountry: 'ሀገር ይምረጡ',
  selectState: 'ክልል ይምረጡ',
  selectCity: 'ከተማ ይምረጡ',
  frontCaptureScan: 'የፊት ምስል / ስካን',
  backCaptureScan: 'የኋላ ምስል / ስካን',
  noImageAvailable: 'ምስል\nየለም',
  subscriptionIdMobile: 'የደንበኝነት መለያ (ስልክ ቁጥር)',
  subscriberId: 'የተመዝጋቢ መለያ',
  payMode: 'የክፍያ ሁኔታ',
  productBrand: 'የምርት ስም',
  username: 'የተጠቃሚ ስም',
  deviceId: 'የመሳሪያ መለያ',
  accountTitleDefault: 'የመለያ ስም (ነባሪ)',
  accountCurrencyDefault: 'የመለያ ምንዛሬ (ነባሪ)',

  confirmTitle: 'አረጋግጥ',
  confirmSendPrefix: 'በእርግጥ',
  confirmSendTo: 'መላክ ይፈልጋሉ? ተቀባይ፦',
  receiverNotFound: 'ተቀባይ አልተገኘም',
  fillAllFields: 'ሁሉንም መስኮች ይሙሉ',
  errorTitle: 'ስህተት!',

  kaafiBalanceQuery: 'የባንክ ቀሪ ሂሳብ መጠየቂያ',
  kaafiEbirrToBank: 'ኢብር ወደ ባንክ',
  kaafiBankToEbirr: 'ባንክ ወደ ኢብር',
  kaafiActToAct: 'ከሂሳብ ወደ ሂሳብ',
  kaafiMiniStatement: 'የባንክ አጭር መግለጫ',
  kaafiExchangeRate: 'የምንዛሬ ተመን',
  kaafiExchangeRates: 'የምንዛሬ ተመኖች',
  kaafiOpenBankAccount: 'የባንክ ሂሳብ ክፈት',
  noAccount: 'ሂሳብ የለም',
  bankAccountNumber: 'የባንክ ሂሳብ ቁጥር',
  ac2acTransfer: 'ከሂሳብ ወደ ሂሳብ ዝውውር',
  savedTab: 'የተቀመጡ',
  newTab: 'አዲስ',
  beneficiariesList: 'የተቀባዮች ዝርዝር',
  nameLabel: 'ስም',
  numberLabel: 'ቁጥር',
  saveBeneficiary: 'ተቀባዩን አስቀምጥ',
  codeLabel: 'ኮድ',
  enquire: 'ጠይቅ',
  openKaafiTitle: 'የካፊ ባንክ ሂሳብ ክፈት',
  openKaafiHero: 'የካፊ ማይክሮ ፋይናንስ ሂሳብ ክፈት',
  openNewAccountHero: 'አዲስ ሂሳብ ክፈት',
  instructions: 'መመሪያዎች',
  personalDetails: 'የግል መረጃ',
  kaafiInstr1:
    'አዲሱ የካፊ ማይክሮ ፋይናንስ ሂሳብዎ በቅርቡ ለአገልግሎት ዝግጁ ይሆናል፤ ጥቂት ቀላል ደረጃዎችን ይከተሉ እና በማንኛውም ጊዜ እና ቦታ መጠቀም ይችላሉ።',
  kaafiInstr2:
    'ሂደቱን ከመጀመርዎ በፊት እንደ ፓስፖርት ወይም ሌላ በመንግስት የተሰጠ መታወቂያ ያሉ አስፈላጊ ሰነዶች መኖራቸውን ያረጋግጡ።',
  kaafiInstr3:
    'በሂደቱ ውስጥ ሰነዶችዎን እንዲጭኑ እንጠይቅዎታለን፣ ስለዚህ በመሳሪያዎ ላይ ዝግጁ አድርገው ይያዙ።',
  startBtn: 'ጀምር',
  backBtn: 'ተመለስ',
  fullNameLabel: 'ሙሉ ስም:',
  fullNameHint: 'ስምዎን በሰነድዎ ላይ እንደተጻፈው ይጻፉ',
  motherNameLabel: 'የእናት ስም:',
  dobLabel: 'የትውልድ ቀን:',
  dobHint: 'ምሳሌ 01/01/1999',
  pobLabel: 'የትውልድ ቦታ:',
  sexLabel: 'ጾታ :',
  maritalStatusLabel: 'የጋብቻ ሁኔታ:',
  jobStatusLabel: 'የስራ ሁኔታ:',
  employerNameLabel: 'የአሰሪ ስም:',
  jobLocationLabel: 'የስራ ቦታ:',
  jobTypeLabel: 'የስራ አይነት:',
  jobTitleLabel: 'የስራ መደብ:',
  purposeLabel: 'ሂሳብ የመክፈት አላማ:',
  sourceIncomeLabel: 'የገቢ ምንጭ:',
  taxCountryLabel: 'ግብር የሚከፍሉበት ሀገር:',
  taxNumberLabel: 'የግብር መለያ (SSN/ITIN) ቁጥር:',
  selectOption: 'ይምረጡ',

  verifyFriend: 'ጓደኛ ያረጋግጡ',
  friendMobilePlaceholder: 'የጓደኛ ስልክ ቁጥር',
  continueBtn: 'ቀጥል',
  accountQrCode: 'የመለያ QR ኮድ',
  transactionQrCode: 'የግብይት QR ኮድ',
  invoiceDescLabel: 'ደረሰኝ / መግለጫ',
  generateBtn: 'ፍጠር',
  payFuelBill: 'የነዳጅ ሂሳብ ይክፈሉ',
  myCars: 'መኪኖቼ',
  billId: 'የሂሳብ መለያ',
  payBtn: 'ክፈል',
  plateNumber: 'የሰሌዳ ቁጥር',
  changePassword: 'የይለፍ ቃል ቀይር',
  oldPassword: 'የድሮ የይለፍ ቃል',
  newPassword: 'አዲስ የይለፍ ቃል',
  confirmPassword: 'የይለፍ ቃል አረጋግጥ',
  passwordUpdated: 'የይለፍ ቃል ተቀይሯል',
  incorrectOldPassword: 'የድሮው የይለፍ ቃል የተሳሳተ ነው',
  passwordsDoNotMatch: 'የይለፍ ቃሎች አይመሳሰሉም',
  changeUssdPin: 'የUSSD ፒን ቀይር',
  oldPin: 'የድሮ ፒን',
  newPin: 'አዲስ ፒን',
  confirmNewPin: 'አዲሱን ፒን አረጋግጥ',
  ussdPinUpdated: 'የUSSD ፒን ተቀይሯል',
  incorrectOldPin: 'የድሮው ፒን የተሳሳተ ነው',
  pinsDoNotMatch: 'ፒኖቹ አይመሳሰሉም',
  changeEmail: 'ኢሜይል ቀይር',
  emailUpdated: 'ኢሜይል ተቀይሯል',
  notificationSettings: 'የማሳወቂያ ቅንብሮች',
  referralBalance: 'የግብዣ ቀሪ ሂሳብ',
  leftLabel: 'የቀረ',
  minAmountAlert: 'የተቀባይ የግብይት መጠን ከ 5 መብለጥ አለበት',
  fieldRequired: 'ይህ መስክ ያስፈልጋል',
  serverErrorMsg: 'ከሰርቨር ጋር ችግር አጋጥሟል። እባክዎ የድጋፍ ማዕከልን ያነጋግሩ።',
  confirmationTitle: 'ማረጋገጫ',
  bankFeeChargeLine:
    'ለ {currency}{amount} ክፍያው ከቫት ጋር {currency}{charge} ሲሆን 5% የአደጋ ስጋት አመራር ኮሚሽን: {currency}{drmc}',
  bankFeeConfirmLine:
    '{currency}{amount} ወደ {receiver} ({account}) በ {bank} ለማስተላለፍ እርግጠኛ ነዎት?',
};

const AFAAN_OROMO: TranslationDict = {
  selectAccount: 'Herrega filadhu',
  ebirrAccount: 'Herrega Ebirr',
  bankAccount: 'Herrega Baankii',
  amount: 'Hanga',
  description: 'Ibsa',
  submit: 'Ergi',
  next: 'Itti aanu',
  update: 'Haaromsi',
  ok: 'Tole',
  cancel: 'Haqi',
  save: 'Olkaa\'i',
  reset: 'Deebisi',
  search: 'Barbaadi',
  alert: 'Akeekkachiisa!',
  startDate: 'Guyyaa jalqabaa',
  endDate: 'Guyyaa xumuraa',
  phoneNumber: 'Lakkoofsa bilbilaa',
  emailAddress: 'Teessoo Iimeeyilii',
  enterAmount: 'Hanga galchi',
  submitted: 'Ergameera',
  noReportsToShow: 'Gabaasni argame hin jiru!',

  goodMorning: 'Akkam bultan',
  goodAfternoon: 'Akkam ooltan',
  goodNight: 'Halkan gaarii',
  accountBalance: 'Haftee Herregaa',
  shadowBalance: 'Haftee Dabalataa',
  sendMoney: 'Maallaqa Ergi',
  cashOut: 'Maallaqa Baasi',
  payBills: 'Kaffaltii Biilii',
  merchantPayments: 'Kaffaltii Daldalaa',
  mobileTopUps: 'Kaardii Moobaayilaa',
  ebirrToCbe: 'Ebirr gara CBE',
  reports: 'Gabaasota',
  transferOtherBanks: 'Baankota birootti ergi',
  money: 'Maallaqa',
  scanPay: 'Iskaan & Kaffali',
  feres: 'Feres',

  receiverMobile: 'Lakkoofsa Fudhataa',
  verifyReceiver: 'Fudhataa Mirkaneessi',
  receiverName: 'Maqaa Fudhataa',

  transferOtherBanksHeader: 'Ebirr gara Baankota Biroo',
  selectBank: 'Baankii Filadhu',
  beneficiaryAccountNumber: 'Lakkoofsa Herrega Fudhataa',
  verifyBeneficiary: 'Fudhataa Mirkaneessi',
  beneficiaryName: 'Maqaa Fudhataa',

  cashOutAgent: 'Bakka bu\'aan baasi',
  cashOutAtm: 'ATM\'n baasi',
  agentId: 'Eenyummaa Bakka Bu\'aa',
  verifyAgent: 'Bakka bu\'aa Mirkaneessi',
  agentName: 'Maqaa Bakka Bu\'aa',
  atmNoticeTitle: 'ATM\'n baasi',
  withdraw: 'Baasi',

  merchantId: 'Eenyummaa Daldalaa',
  verifyMerchant: 'Daldalaa Mirkaneessi',
  merchantName: 'Maqaa Daldalaa',
  invoiceDescriptionOptional: 'Nagahee / Ibsa (Filannoo)',
  tipAmountOptional: 'Hanga Tiippii (Filannoo)',

  myActivity: 'Sochii Koo',
  filterByCustomer: 'Maamilaan Calali',
  miniStatement: 'Ibsa Gabaabaa',
  emailMyActivity: 'Sochii koo Iimeeyiliin ergi',
  bankActivityReport: 'Gabaasa Sochii Baankii',

  topUp: 'Kaardii Guuti',
  airtimeRecharge: 'YEEROO BILBILAA',
  bundleRecharge: 'PAAKEEJII GUUTI',
  rechargeForFriend: 'Hiriyaaf guuti',
  payNow: 'Amma Kaffali',
  buyNow: 'Amma Biti',

  myBillers: 'Biilotni Koo',
  billerCategory: 'Ramaddii Biilii',
  billerList: 'Tarree Biilotaa',
  billHistory: 'Seenaa Kaffaltii',
  billPayment: 'Kaffaltii Biilii',
  addBillerBeneficiary: 'Kaffalamaa Dabali',
  forSelf: 'Ofiif',
  forOther: 'Nama Biroof',
  billingCompany: 'Dhaabbata Kaffaltii',
  serviceNumber: 'Lakkoofsa Tajaajilaa',
  consumerNumber: 'Lakkoofsa Maamilaa',
  nickShortName: 'Maqaa Gabaabaa',
  historyNotFound: 'Seenaan hin argamne!',
  billerCats: {
    'ethio-telecom': 'Biilii Ethio Telecom',
    'tax-government': 'Gibira fi Tajaajila Mootummaa',
    education: 'Barnoota',
    'electric-utility': 'Tajaajila Humna Elektiriikaa',
    entertainment: 'Bashannana',
    'water-supply': 'Dhiyeessii Bishaanii',
    'airline-tickets': 'Tikeettii Xiyyaaraa',
    'haji-payments': 'Kaffaltii Hajjii',
    'associations-memberships': 'Waldaalee fi Miseensummaa',
    'clean-city': 'Magaalaa Qulqulluu',
  },

  settings: 'Qindaa\'ina',
  verifyFayda: 'Faydaan Mirkaneessi (NID)',
  myAccount: 'Herrega Koo',
  generateQr: 'Koodii QR Uumi',
  fuelPayment: 'Kaffaltii Boba\'aa',
  referrals: 'Afeerraa',
  security: 'Nageenya',
  appearance: 'Bifa',
  shareApp: 'Appii Qoodi',
  switchBank: 'Baankii Jijjiiri',
  logout: 'Ba\'i',
  aboutEbirr: 'Waa\'ee Ebirr',

  customerProfile: 'Piroofaayilii Maamilaa',
  addressInformation: 'Odeeffannoo Teessoo',
  identityInformation: 'Odeeffannoo Eenyummaa',
  subscriptionInfo: 'Odeeffannoo Galmee',
  firstName: 'Maqaa Duraa',
  middleName: 'Maqaa Abbaa',
  lastName: 'Maqaa Akaakayyuu',
  gender: 'Saala',
  male: 'Dhiira',
  female: 'Dubara',
  contactNumber: 'Lakkoofsa Bilbilaa',
  passportNumber: 'Lakkoofsa Paaspoortii',
  idNumberSsn: 'Lakkoofsa Eenyummaa',
  languageLabel: 'Afaan',
  customerClass: 'Sadarkaa Maamilaa',
  houseApartment: 'Mana / Apaartama',
  street: 'Daandii',
  zipPostalCode: 'Koodii Poostaa',
  country: 'Biyya',
  state: 'Naannoo',
  city: 'Magaalaa',
  selectCountry: 'Biyya Filadhu',
  selectState: 'Naannoo Filadhu',
  selectCity: 'Magaalaa Filadhu',
  frontCaptureScan: 'Suuraa Fuulduraa',
  backCaptureScan: 'Suuraa Duubaa',
  noImageAvailable: 'SUURAAN\nHIN JIRU',
  subscriptionIdMobile: 'ID Galmee (Lakkoofsa Bilbilaa)',
  subscriberId: 'ID Maamilaa',
  payMode: 'Haala Kaffaltii',
  productBrand: 'Maqaa Oomishaa',
  username: 'Maqaa Fayyadamaa',
  deviceId: 'ID Meeshaa',
  accountTitleDefault: 'Mata Duree Herregaa',
  accountCurrencyDefault: 'Maallaqa Herregaa',

  confirmTitle: 'Mirkaneessi',
  confirmSendPrefix: 'Dhuguma erguu barbaaddaa',
  confirmSendTo: 'gara',
  receiverNotFound: 'Fudhataan hin argamne',
  fillAllFields: 'Bakka hunda guutaa',
  errorTitle: 'Dogoggora!',

  kaafiBalanceQuery: 'Gaaffii Haftee Baankii',
  kaafiEbirrToBank: 'Ebirr gara Baankii',
  kaafiBankToEbirr: 'Baankii gara Ebirr',
  kaafiActToAct: 'Herrega gara Herregaa',
  kaafiMiniStatement: 'Ibsa Gabaabaa Baankii',
  kaafiExchangeRate: 'Gatii Sharafaa',
  kaafiExchangeRates: 'Gatiiwwan Sharafaa',
  kaafiOpenBankAccount: 'Herrega Baankii Bani',
  noAccount: 'Herregni hin jiru',
  bankAccountNumber: 'Lakkoofsa Herrega Baankii',
  ac2acTransfer: 'Dabarsa Ac2Ac',
  savedTab: 'KAN KUUFAME',
  newTab: 'HAARAA',
  beneficiariesList: 'Tarree Fudhattootaa',
  nameLabel: 'Maqaa',
  numberLabel: 'Lakkoofsa',
  saveBeneficiary: 'fudhataa kuusi',
  codeLabel: 'Koodii',
  enquire: 'Gaafadhu',
  openKaafiTitle: 'Herrega Baankii Kaafi Bani',
  openKaafiHero: 'Herrega Maayikiroo Faayinaansii Kaafi Bani',
  openNewAccountHero: 'Herrega Haaraa Bani',
  instructions: 'Qajeelfama',
  personalDetails: 'Odeeffannoo Dhuunfaa',
  kaafiInstr1:
    'Herregni Kaafi Maayikiroo Faayinaansii keessan haaraan dhiyootti tajaajilaaf ni qophaaʼa; tarkaanfiiwwan salphaa muraasa hordofaa.',
  kaafiInstr2:
    'Adeemsa osoo hin jalqabin dura sanadoota barbaachisan kan akka paaspoortii ykn waraqaa eenyummaa qabaachuu keessan mirkaneessaa.',
  kaafiInstr3:
    'Adeemsicha keessatti sanadoota keessan akka feʼan isin gaafanna, kanaaf meeshaa keessan irratti qopheessaa.',
  startBtn: 'Jalqabi',
  backBtn: 'Duubatti',
  fullNameLabel: 'Maqaa Guutuu:',
  fullNameHint: 'Maqaa keessan akkuma waraqaa eenyummaa irra jirutti barreessaa',
  motherNameLabel: 'Maqaa Haadhaa:',
  dobLabel: 'Guyyaa Dhalootaa:',
  dobHint: 'Fakkeenya 01/01/1999',
  pobLabel: 'Bakka Dhalootaa:',
  sexLabel: 'Saala :',
  maritalStatusLabel: 'Haala Gaaʼilaa:',
  jobStatusLabel: 'Haala Hojii:',
  employerNameLabel: 'Maqaa Hojjechiisaa:',
  jobLocationLabel: 'Bakka Hojii:',
  jobTypeLabel: 'Gosa Hojii:',
  jobTitleLabel: 'Mata-duree Hojii:',
  purposeLabel: 'Kaayyoo herrega banuu:',
  sourceIncomeLabel: 'Madda Galii:',
  taxCountryLabel: 'Biyya gibira itti kaffaltan:',
  taxNumberLabel: 'Lakkoofsa Gibiraa (SSN/ITIN):',
  selectOption: 'Filadhu',

  verifyFriend: 'Hiriyaa mirkaneessi',
  friendMobilePlaceholder: 'Lakkoofsa bilbilaa hiriyaa',
  continueBtn: 'Itti fufi',
  accountQrCode: 'QR Koodii Herregaa',
  transactionQrCode: 'QR Koodii Daldalaa',
  invoiceDescLabel: 'Nagahee / Ibsa',
  generateBtn: 'Uumi',
  payFuelBill: 'Kaffaltii Bobaʼaa',
  myCars: 'Konkolaattota Koo',
  billId: 'Lakkoofsa Kaffaltii',
  payBtn: 'Kaffali',
  plateNumber: 'Lakkoofsa Gabatee',
  changePassword: 'Jecha Darbii Jijjiiri',
  oldPassword: 'Jecha Darbii Duraa',
  newPassword: 'Jecha Darbii Haaraa',
  confirmPassword: 'Jecha Darbii Mirkaneessi',
  passwordUpdated: 'Jechi darbii haaromfameera',
  incorrectOldPassword: 'Jechi darbii duraa dogoggora',
  passwordsDoNotMatch: 'Jechoonni darbii wal hin siman',
  changeUssdPin: 'USSD PIN Jijjiiri',
  oldPin: 'PIN Duraa',
  newPin: 'PIN Haaraa',
  confirmNewPin: 'PIN Haaraa Mirkaneessi',
  ussdPinUpdated: 'USSD PIN haaromfameera',
  incorrectOldPin: 'PIN duraa dogoggora',
  pinsDoNotMatch: 'PIN-oonni wal hin siman',
  changeEmail: 'Imeeyilii Jijjiiri',
  emailUpdated: 'Imeeyiliin haaromfameera',
  notificationSettings: 'Sajoo Beeksisa',
  referralBalance: 'Balansii Afeerraa',
  leftLabel: 'Hafe',
  minAmountAlert: 'Hangi daddabarsa fudhataa 5 irra caaluu qaba',
  fieldRequired: 'Kun guutamuu qaba',
  serverErrorMsg: 'Sarvara irratti rakkoon uumameera. Maaloo giddugala deeggarsaa qunnamaa.',
  confirmationTitle: 'Mirkaneessa',
  bankFeeChargeLine:
    'Kaffaltiin {currency}{amount} VAT dabalatee {currency}{charge} fi 5% DRMC: {currency}{drmc}',
  bankFeeConfirmLine:
    '{currency}{amount} gara {receiver} ({account}) baankii {bank} irratti erguuf mirkanaaʼaa dhaa?',
};

const SOMALI: TranslationDict = {
  selectAccount: 'Dooro akoonka',
  ebirrAccount: 'Akoonka Ebirr',
  bankAccount: 'Akoonka Bangiga',
  amount: 'Qaddarka',
  description: 'Faahfaahin',
  submit: 'Dir',
  next: 'Xiga',
  update: 'Cusboonaysii',
  ok: 'Hagaag',
  cancel: 'Jooji',
  save: 'Kaydi',
  reset: 'Dib u deji',
  search: 'Raadi',
  alert: 'Digniin!',
  startDate: 'Taariikhda bilowga',
  endDate: 'Taariikhda dhamaadka',
  phoneNumber: 'Lambarka telefoonka',
  emailAddress: 'Cinwaanka Iimaylka',
  enterAmount: 'Gali qaddarka',
  submitted: 'La diray',
  noReportsToShow: 'Warbixin lama helin!',

  goodMorning: 'Subax wanaagsan',
  goodAfternoon: 'Galab wanaagsan',
  goodNight: 'Habeen wanaagsan',
  accountBalance: 'Haraaga Akoonka',
  shadowBalance: 'Haraaga Kaydka',
  sendMoney: 'Lacag Dir',
  cashOut: 'Lacag La Bax',
  payBills: 'Bixi Biilasha',
  merchantPayments: 'Lacag Bixinta Ganacsiga',
  mobileTopUps: 'Ku Shubasho Mobil',
  ebirrToCbe: 'Ebirr ilaa CBE',
  reports: 'Warbixino',
  transferOtherBanks: 'U dir bangiyada kale',
  money: 'Lacag',
  scanPay: 'Iskaan & Bixi',
  feres: 'Feres',

  receiverMobile: 'Lambarka Qaataha',
  verifyReceiver: 'Hubi Qaataha',
  receiverName: 'Magaca Qaataha',

  transferOtherBanksHeader: 'Ebirr ilaa Bangiyada Kale',
  selectBank: 'Dooro Bangiga',
  beneficiaryAccountNumber: 'Lambarka Akoonka Qaataha',
  verifyBeneficiary: 'Hubi Qaataha',
  beneficiaryName: 'Magaca Qaataha',

  cashOutAgent: 'Ka bax wakiil',
  cashOutAtm: 'Ka bax ATM',
  agentId: 'Aqoonsiga Wakiilka',
  verifyAgent: 'Hubi Wakiilka',
  agentName: 'Magaca Wakiilka',
  atmNoticeTitle: 'Ka bax ATM',
  withdraw: 'La bax',

  merchantId: 'Aqoonsiga Ganacsiga',
  verifyMerchant: 'Hubi Ganacsiga',
  merchantName: 'Magaca Ganacsiga',
  invoiceDescriptionOptional: 'Qaansheeg / Faahfaahin (Ikhtiyaari)',
  tipAmountOptional: 'Lacagta Tip-ka (Ikhtiyaari)',

  myActivity: 'Dhaqdhaqaaqayga',
  filterByCustomer: 'Ku shaandhee Macmiil',
  miniStatement: 'Bayaanka Gaaban',
  emailMyActivity: 'Ku dir Dhaqdhaqaaqayga Iimayl',
  bankActivityReport: 'Warbixinta Bangiga',

  topUp: 'Ku Shubasho',
  airtimeRecharge: 'KU SHUBASHO HALKII',
  bundleRecharge: 'KU SHUBASHO XIRMO',
  rechargeForFriend: 'U shub saaxiib',
  payNow: 'Bixi Hadda',
  buyNow: 'Iibso Hadda',

  myBillers: 'Biilashayda',
  billerCategory: 'Qaybta Biilasha',
  billerList: 'Liiska Biilasha',
  billHistory: 'Taariikhda Biilasha',
  billPayment: 'Bixinta Biilka',
  addBillerBeneficiary: 'Ku dar Qaataha Biilka',
  forSelf: 'Naftaada',
  forOther: 'Qof Kale',
  billingCompany: 'Shirkadda Biilka',
  serviceNumber: 'Lambarka Adeegga',
  consumerNumber: 'Lambarka Macmiilka',
  nickShortName: 'Magaca Gaaban',
  historyNotFound: 'Taariikh lama helin!',
  billerCats: {
    'ethio-telecom': 'Biilka Ethio Telecom',
    'tax-government': 'Canshuurta & Adeegyada Dowladda',
    education: 'Waxbarasho',
    'electric-utility': 'Adeegga Korontada',
    entertainment: 'Madadaalo',
    'water-supply': 'Biyaha',
    'airline-tickets': 'Tikidhada Diyaaradaha',
    'haji-payments': 'Lacag Bixinta Xajka',
    'associations-memberships': 'Ururada & Xubinnimada',
    'clean-city': 'Magaalo Nadiif ah',
  },

  settings: 'Dejinta',
  verifyFayda: 'Ku xaqiiji Fayda (NID)',
  myAccount: 'Akoonkayga',
  generateQr: 'Samee QR Code',
  fuelPayment: 'Lacagta Shidaalka',
  referrals: 'Martiqaadyada',
  security: 'Amniga',
  appearance: 'Muuqaalka',
  shareApp: 'La wadaag App-ka',
  switchBank: 'Beddel Bangiga',
  logout: 'Ka bax',
  aboutEbirr: 'Ku saabsan Ebirr',

  customerProfile: 'Xogta Macmiilka',
  addressInformation: 'Xogta Cinwaanka',
  identityInformation: 'Xogta Aqoonsiga',
  subscriptionInfo: 'Xogta Isdiiwaangalinta',
  firstName: 'Magaca Koowaad',
  middleName: 'Magaca Aabaha',
  lastName: 'Magaca Awoowaha',
  gender: 'Jinsiga',
  male: 'Lab',
  female: 'Dheddig',
  contactNumber: 'Lambarka Xiriirka',
  passportNumber: 'Lambarka Baasaboorka',
  idNumberSsn: 'Lambarka Aqoonsiga',
  languageLabel: 'Luuqadda',
  customerClass: 'Heerka Macmiilka',
  houseApartment: 'Guri / Apartment',
  street: 'Waddo',
  zipPostalCode: 'Koodka Boostada',
  country: 'Waddan',
  state: 'Gobol',
  city: 'Magaalo',
  selectCountry: 'Dooro Waddan',
  selectState: 'Dooro Gobol',
  selectCity: 'Dooro Magaalo',
  frontCaptureScan: 'Sawirka Hore',
  backCaptureScan: 'Sawirka Dambe',
  noImageAvailable: 'SAWIR\nMA JIRO',
  subscriptionIdMobile: 'ID Isdiiwaangalinta (Mobil)',
  subscriberId: 'ID Macmiilka',
  payMode: 'Habka Lacag Bixinta',
  productBrand: 'Nooca Alaabta',
  username: 'Magaca Isticmaalaha',
  deviceId: 'ID Qalabka',
  accountTitleDefault: 'Cinwaanka Akoonka',
  accountCurrencyDefault: 'Lacagta Akoonka',

  confirmTitle: 'Xaqiiji',
  confirmSendPrefix: 'Ma hubtaa inaad dirto',
  confirmSendTo: 'ku socoto',
  receiverNotFound: 'Qaatuhu lama helin',
  fillAllFields: 'Buuxi dhammaan meelaha',
  errorTitle: 'Khalad!',

  kaafiBalanceQuery: 'Hubinta Hadhaaga Bangiga',
  kaafiEbirrToBank: 'Ebirr u dir Bangiga',
  kaafiBankToEbirr: 'Bangiga u dir Ebirr',
  kaafiActToAct: 'Akoon u dir Akoon',
  kaafiMiniStatement: 'Warbixin Kooban oo Bangi',
  kaafiExchangeRate: 'Qiimaha Sarifka',
  kaafiExchangeRates: 'Qiimayaasha Sarifka',
  kaafiOpenBankAccount: 'Fur Akoon Bangi',
  noAccount: 'Akoon ma jiro',
  bankAccountNumber: 'Lambarka Akoonka Bangiga',
  ac2acTransfer: 'Wareejinta Ac2Ac',
  savedTab: 'KUWA KAYDSAN',
  newTab: 'CUSUB',
  beneficiariesList: 'Liiska Qaatayaasha',
  nameLabel: 'Magaca',
  numberLabel: 'Lambarka',
  saveBeneficiary: 'kaydi qaatada',
  codeLabel: 'Koodka',
  enquire: 'Waydii',
  openKaafiTitle: 'Fur Akoon Bangiga Kaafi',
  openKaafiHero: 'Fur Akoonka Kaafi Micro Finance',
  openNewAccountHero: 'Fur Akoon Cusub',
  instructions: 'Tilmaamo',
  personalDetails: 'Xogta Shakhsi',
  kaafiInstr1:
    'Akoonkaaga cusub ee Kaafi Micro Finance wuu diyaar noqonayaa dhowaan; raac tallaabooyin fudud si aad u isticmaasho meel kasta iyo mar kasta.',
  kaafiInstr2:
    'Ka hor intaadan bilaabin hubi inaad haysato dukumeentiyada loo baahan yahay sida baasaboor ama aqoonsi dowladeed.',
  kaafiInstr3:
    'Waxaan kaa codsan doonaa inaad soo geliso dukumeentiyadaada inta lagu jiro nidaamka, ee diyaari.',
  startBtn: 'Bilow',
  backBtn: 'Dib u noqo',
  fullNameLabel: 'Magaca Oo Buuxa:',
  fullNameHint: 'U qor magacaaga sida uu ugu qoran yahay dukumeentigaaga',
  motherNameLabel: 'Magaca Hooyada:',
  dobLabel: 'Taariikhda Dhalashada:',
  dobHint: 'Tusaale 01/01/1999',
  pobLabel: 'Goobta Dhalashada:',
  sexLabel: 'Jinsiga :',
  maritalStatusLabel: 'Xaaladda Guurka:',
  jobStatusLabel: 'Xaaladda Shaqada:',
  employerNameLabel: 'Magaca Loo-shaqeeyaha:',
  jobLocationLabel: 'Goobta Shaqada:',
  jobTypeLabel: 'Nooca Shaqada:',
  jobTitleLabel: 'Cinwaanka Shaqada:',
  purposeLabel: 'Ujeeddada furitaanka akoonka:',
  sourceIncomeLabel: 'Isha Dakhliga:',
  taxCountryLabel: 'Dalka aad canshuurta ku bixiso:',
  taxNumberLabel: 'Lambarka Canshuurta (SSN/ITIN):',
  selectOption: 'Dooro',

  verifyFriend: 'Xaqiiji saaxiib',
  friendMobilePlaceholder: 'Lambarka telefoonka saaxiibka',
  continueBtn: 'Sii wad',
  accountQrCode: 'QR Koodka Akoonka',
  transactionQrCode: 'QR Koodka Macaamilka',
  invoiceDescLabel: 'Qaansheeg / Faahfaahin',
  generateBtn: 'Samee',
  payFuelBill: 'Bixi Biilka Shidaalka',
  myCars: 'Baabuurtaayda',
  billId: 'ID Biilka',
  payBtn: 'Bixi',
  plateNumber: 'Lambarka Taargada',
  changePassword: 'Beddel Furaha Sirta',
  oldPassword: 'Furaha Hore',
  newPassword: 'Furaha Cusub',
  confirmPassword: 'Xaqiiji Furaha Cusub',
  passwordUpdated: 'Furaha sirta waa la cusboonaysiiyay',
  incorrectOldPassword: 'Furaha hore waa khaldan yahay',
  passwordsDoNotMatch: 'Furayaashu isma laha',
  changeUssdPin: 'Beddel USSD PIN',
  oldPin: 'PIN Hore',
  newPin: 'PIN Cusub',
  confirmNewPin: 'Xaqiiji PIN Cusub',
  ussdPinUpdated: 'USSD PIN waa la cusboonaysiiyay',
  incorrectOldPin: 'PIN-kii hore waa khaldan yahay',
  pinsDoNotMatch: 'PIN-yadu isma laha',
  changeEmail: 'Beddel Email',
  emailUpdated: 'Email-ka waa la cusboonaysiiyay',
  notificationSettings: 'Dejinta Ogeysiisyada',
  referralBalance: 'Haraaga Martiqaadka',
  leftLabel: 'Haray',
  minAmountAlert: 'Qaddarka macaamilka qaatahu waa inuu ka badan yahay 5',
  fieldRequired: 'Goobtan waa loo baahan yahay',
  serverErrorMsg: 'Khalad ayaa ka dhacay serfarka. Fadlan la xiriir xarunta taageerada.',
  confirmationTitle: 'Xaqiijin',
  bankFeeChargeLine:
    'Khidmadda {currency}{amount} waa {currency}{charge} oo ay ku jirto VAT iyo 5% DRMC: {currency}{drmc}',
  bankFeeConfirmLine:
    'Ma hubtaa inaad {currency}{amount} u wareejiso {receiver} ({account}) bangiga {bank}?',
};

const DICTIONARIES: Record<AppLanguage, TranslationDict> = {
  english: ENGLISH,
  amharic: AMHARIC,
  afaan_oromo: AFAAN_OROMO,
  somali: SOMALI,
};

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (next: AppLanguage) => void;
  t: TranslationDict;
  isTranslated: boolean;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(() => loadSavedLanguage());

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // ignore storage errors
    }
  }, [language]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage: setLanguageState,
      t: DICTIONARIES[language],
      isTranslated: language !== 'english',
    }),
    [language],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return ctx;
}
