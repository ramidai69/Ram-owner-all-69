'use client';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import {
  EbirrLoaderOverlay,
  LoadingProvider,
  useGlobalLoader,
} from './components/EbirrLoader';
import { MobileFrame } from './components/MobileFrame';
import { LanguageProvider } from './context/LanguageContext';
import { UserProfileProvider, useUserProfile } from './context/UserProfileContext';
import { notifyEbirrTxSubmitted, type EbirrRealTransferTx } from '../ebirr/ebirr-bridge';
import {
  buildEbirrApiUrl,
  buildEbirrPaymentChannel,
  buildEbirrReceiptUrl,
  formatEbirrEatTimestamp,
} from '@/lib/ebirr-receipt-mapper';
import { preloadAllAppAssets } from './utils/preloadAssets';
import {
  formatEbirrAmountText,
  formatEbirrReceiptDate,
  generateEbirrTransferId,
  saveEbirrReceiptImage,
  saveEbirrReceiptRecord,
  shareEbirrReceipt,
} from './utils/receiptActions';
import { EbirrReceiptView, type EbirrReceiptData } from './screens/EbirrReceiptPreview';
import {
  CashOutAgentScreen,
  CashOutAtmScreen,
  CashOutMenuScreen,
} from './screens/CashOutScreens';
import { EbirrToCbeScreen } from './screens/EbirrToCbeScreen';
import { HomeScreen, type HomeActionId } from './screens/HomeScreen';
import {
  Ac2AcTransferScreen,
  BankBalanceQueryScreen,
  BankMiniStatementScreen,
  BankToEbirrScreen,
  EbirrToBankScreen,
  ExchangeRatesScreen,
  OpenKaafiAccountScreen,
  type KaafiRouteId,
} from './screens/KaafiScreens';
import { LoginScreen } from './screens/LoginScreen';
import { MerchantPaymentsScreen } from './screens/MerchantPaymentsScreen';
import { MobileTopUpsScreen } from './screens/MobileTopUpsScreen';
import {
  AddressInformationScreen,
  CustomerProfileScreen,
  IdentityInformationScreen,
  MyAccountMenuScreen,
  SubscriptionInfoScreen,
  type MyAccountRouteId,
} from './screens/MyAccountScreens';
import {
  AddBillerBeneficiaryScreen,
  BillerCategoryScreen,
  BillerListScreen,
  BillHistoryScreen,
  BillPaymentScreen,
  MyBillersScreen,
  type BillerCategoryId,
} from './screens/PayBillsScreens';
import {
  BankActivityReportScreen,
  EmailMyActivityScreen,
  FilterByCustomerScreen,
  MiniStatementScreen,
  MyActivityScreen,
  ReportsMenuScreen,
  type ReportRouteId,
} from './screens/ReportScreens';
import { SendMoneyScreen } from './screens/SendMoneyScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import {
  AboutEbirrScreen,
  AccountQrScreen,
  ChangeEmailScreen,
  ChangePasswordScreen,
  ChangeUssdPinScreen,
  FuelPaymentMenuScreen,
  MyCarsScreen,
  NotificationSettingsScreen,
  PayFuelBillScreen,
  ReferralsScreen,
  SecurityMenuScreen,
  ShareAppScreen,
  TransactionQrScreen,
  VeriFaydaAuthScreen,
  VerifyFriendScreen,
  type SettingsSubRouteId,
} from './screens/SettingsSubScreens';
import { SplashScreen } from './screens/SplashScreen';
import { TransferOtherBanksScreen } from './screens/TransferOtherBanksScreen';

const PAGE_TITLES: Record<HomeActionId, string> = {
  settings: 'Settings',
  'send-money': 'Send Money',
  'cash-out': 'Cash Out',
  'pay-bills': 'Pay Bills',
  'merchant-payments': 'Merchant Payments',
  'mobile-top-ups': 'Mobile Top Ups',
  'ebirr-to-cbe': 'Ebirr To CBE Bank',
  reports: 'Reports',
  'transfer-other-banks': 'Transfer to other banks',
  pay: 'PAY',
  'scan-pay': 'Scan & Pay',
  feres: 'Feres',
};

type PayBillsRouteId =
  | 'bill-history'
  | 'biller-category'
  | 'biller-list'
  | 'bill-payment'
  | 'add-biller-beneficiary';

type AppRoute =
  | 'login'
  | 'home'
  | 'receipt'
  | HomeActionId
  | 'cash-out-agent'
  | 'cash-out-atm'
  | ReportRouteId
  | PayBillsRouteId
  | MyAccountRouteId
  | SettingsSubRouteId
  | KaafiRouteId;

const REPORT_ROUTES: ReadonlySet<string> = new Set<ReportRouteId>([
  'report-my-activity',
  'report-filter-customer',
  'report-mini-statement',
  'report-email-activity',
  'report-bank-activity',
]);

const PAY_BILLS_ROUTES: ReadonlySet<string> = new Set<PayBillsRouteId>([
  'bill-history',
  'biller-category',
  'biller-list',
  'bill-payment',
  'add-biller-beneficiary',
]);

const MY_ACCOUNT_ROUTES: ReadonlySet<string> = new Set<MyAccountRouteId>([
  'my-account',
  'customer-profile',
  'address-information',
  'identity-information',
  'subscription-info',
]);

const SETTINGS_SUB_ROUTES: ReadonlySet<string> = new Set<SettingsSubRouteId>([
  'verifayda-auth',
  'verify-friend',
  'account-qr',
  'transaction-qr',
  'fuel-payment',
  'fuel-pay-bill',
  'fuel-my-cars',
  'referrals',
  'security',
  'security-change-password',
  'security-change-ussd-pin',
  'security-change-email',
  'security-notifications',
  'share-app',
  'about-ebirr',
]);

const KAAFI_ROUTES: ReadonlySet<string> = new Set<KaafiRouteId>([
  'kaafi-balance-query',
  'kaafi-ebirr-to-bank',
  'kaafi-bank-to-ebirr',
  'kaafi-ac2ac',
  'kaafi-mini-statement',
  'kaafi-exchange-rates',
  'kaafi-open-account',
]);

const UNFINISHED_ROUTES: ReadonlySet<string> = new Set([
  'pay',
  'scan-pay',
  'feres',
]);

function readRouteFromHash(): AppRoute {
  if (typeof window === 'undefined') return 'login';
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw || raw.toLowerCase() === 'login') return 'login';
  if (raw.toLowerCase() === 'home') return 'home';
  if (raw === 'receipt') return 'receipt';
  if (UNFINISHED_ROUTES.has(raw)) return 'home';
  if (raw === 'cash-out-agent' || raw === 'cash-out-atm') return raw;
  if (REPORT_ROUTES.has(raw)) return raw as ReportRouteId;
  if (PAY_BILLS_ROUTES.has(raw)) return raw as PayBillsRouteId;
  if (MY_ACCOUNT_ROUTES.has(raw)) return raw as MyAccountRouteId;
  if (SETTINGS_SUB_ROUTES.has(raw)) return raw as SettingsSubRouteId;
  if (KAAFI_ROUTES.has(raw)) return raw as KaafiRouteId;
  if (raw in PAGE_TITLES) return raw as HomeActionId;
  return 'login';
}

function routeToHash(route: AppRoute): string {
  if (route === 'login') return '#/Login';
  if (route === 'home') return '#/home';
  return `#/${route}`;
}

export default function App() {
  return (
    <LanguageProvider>
      <UserProfileProvider>
        <LoadingProvider>
          <AppContent />
        </LoadingProvider>
      </UserProfileProvider>
    </LanguageProvider>
  );
}

function AppContent() {
  const { isLoading, showLoader } = useGlobalLoader();
  const { profile, updateProfile } = useUserProfile();
  const [showSplash, setShowSplash] = useState(true);
  const [route, setRoute] = useState<AppRoute>(() => readRouteFromHash());
  const [homeTab, setHomeTab] = useState<'ebirr' | 'kaafi'>('ebirr');
  const [activeReceipt, setActiveReceipt] = useState<EbirrReceiptData | null>(null);
  const [receiptToast, setReceiptToast] = useState<string | null>(null);
  const [selectedBillerCategory, setSelectedBillerCategory] =
    useState<BillerCategoryId>('ethio-telecom');
  const [selectedBillerName, setSelectedBillerName] = useState<string>(
    'Ethio Telecom Postpaid Bills',
  );
  const [billerListReturnRoute, setBillerListReturnRoute] = useState<
    'pay-bills' | 'biller-category'
  >('pay-bills');

  const flashReceiptToast = (message: string) => {
    setReceiptToast(message);
    window.setTimeout(() => {
      setReceiptToast((curr) => (curr === message ? null : curr));
    }, 1800);
  };

  const completeTransferToReceipt = (params: {
    kind: 'p2p' | 'bank';
    receiverName: string;
    receiverValue: string;
    amount: string;
    description: string;
    bankName?: string;
    realTx?: EbirrRealTransferTx;
  }) => {
    const now = new Date();
    const realTx = params.realTx;
    const currency = profile.currency.trim().toUpperCase() || 'ETB';
    const effectiveAmountRaw = realTx?.amount?.trim() || params.amount;
    const amountNum = parseFloat(effectiveAmountRaw.replace(/,/g, '').trim());
    const chargesNum = parseFloat(String(realTx?.charges ?? '0').replace(/[^\d.]/g, '')) || 0;
    const vatNum = parseFloat(String(realTx?.vat ?? '0').replace(/[^\d.]/g, '')) || 0;
    const totalPaidNum = (Number.isFinite(amountNum) ? amountNum : 0) + chargesNum + vatNum;
    const transferId = realTx?.transferId?.trim() || generateEbirrTransferId();

    const receipt: EbirrReceiptData = {
      amountText: formatEbirrAmountText(effectiveAmountRaw, currency),
      senderName: profile.name.trim(),
      senderNumber: profile.phoneNumber.trim(),
      receiverName:
        realTx?.receiverName?.trim() ||
        params.receiverName.trim() ||
        params.receiverValue.trim(),
      receiverLabel: params.kind === 'p2p' ? 'Receiver number :' : 'Receiver Account No :',
      receiverValue: params.receiverValue.trim(),
      dateText: realTx?.dateText?.trim() || formatEbirrReceiptDate(now, params.kind),
      transferId,
      description: params.description.trim(),
    };

    saveEbirrReceiptRecord({
      ...receipt,
      kind: params.kind,
      ...(params.bankName ? { bankName: params.bankName } : {}),
      amountNumber: Number.isFinite(amountNum) ? amountNum : 0,
      currency,
      createdAtMs: now.getTime(),
    });

    // Persist official browser receipt record to Firestore via existing /api/receipt/save
    try {
      const cleanAmt = Number.isFinite(amountNum)
        ? Number.isInteger(amountNum)
          ? String(amountNum)
          : amountNum.toFixed(2).replace(/\.?0+$/, '')
        : effectiveAmountRaw.trim();
      const cleanCharge = chargesNum > 0 ? chargesNum.toFixed(2) : '0';
      const cleanVat = vatNum > 0 ? vatNum.toFixed(2) : '0';
      const cleanTotalPaid =
        chargesNum > 0 || vatNum > 0 ? totalPaidNum.toFixed(2) : cleanAmt;
      const paymentMode =
        params.kind === 'bank' ? 'ProcessMMTPartnerRemittance' : 'SendMoney';
      const paymentReason =
        receipt.description ||
        (params.kind === 'bank'
          ? `Transfer ${currency}${cleanAmt} to ${receipt.receiverName}${params.bankName ? ` (${params.bankName})` : ''}`
          : `Transfer ${currency}${cleanAmt} to ${receipt.receiverName} (${receipt.receiverValue})`);
      void fetch(buildEbirrApiUrl('/api/receipt/save'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ref: transferId,
          orderId: transferId,
          amt: cleanAmt,
          date: formatEbirrEatTimestamp(now),
          rec: receipt.receiverValue,
          name: receipt.receiverName,
          user: receipt.senderName || 'Ebirr User',
          acc: receipt.senderNumber,
          senderEbirrNo: receipt.senderNumber,
          senderType: 'Customer',
          reason: paymentReason,
          bank: params.bankName || '',
          status: 'Completed',
          discountAmount: '0.0',
          serviceCharge: cleanCharge,
          disasterCharge: '0',
          vat: cleanVat,
          totalPaidAmount: cleanTotalPaid,
          paymentMode,
          paymentChannel: buildEbirrPaymentChannel(transferId),
          receiptUrl: buildEbirrReceiptUrl(transferId),
          brand: 'ebirr',
        }),
      }).catch(() => {
        // Non-blocking sync: local receipt history is already saved
      });
    } catch {
      // Ignore network/offline errors
    }

    if (params.kind === 'bank' || Boolean(realTx)) {
      notifyEbirrTxSubmitted({
        account: profile.accountName.trim(),
        receiverMobile: receipt.receiverValue,
        receiverName: receipt.receiverName,
        amount: effectiveAmountRaw.trim(),
        description: receipt.description,
        kind: params.kind,
        bankName: params.bankName,
        transferId,
      });
    }

    // Use real balance returned by *602# when available; otherwise deduct locally
    const realBalNum = realTx?.balance
      ? parseFloat(realTx.balance.replace(/,/g, '').trim())
      : NaN;
    if (Number.isFinite(realBalNum) && realBalNum >= 0) {
      updateProfile({
        ...profile,
        balance: realBalNum.toFixed(2),
      });
    } else {
      const currentBal = parseFloat(String(profile.balance).replace(/,/g, '').trim());
      if (
        Number.isFinite(currentBal) &&
        currentBal > 0 &&
        Number.isFinite(amountNum) &&
        amountNum > 0 &&
        currentBal >= amountNum
      ) {
        const nextBal = Math.max(0, currentBal - amountNum);
        updateProfile({
          ...profile,
          balance: nextBal.toFixed(2),
        });
      }
    }

    setActiveReceipt(receipt);
    navigate('receipt');
  };

  useEffect(() => {
    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const prevHtmlBg = htmlEl.style.backgroundColor;
    const prevBodyBg = bodyEl.style.backgroundColor;
    htmlEl.style.backgroundColor = '#ffffff';
    bodyEl.style.backgroundColor = '#ffffff';

    preloadAllAppAssets();
    if (!window.location.hash) {
      window.location.replace('#/Login');
    }
    const onHashChange = () => {
      setRoute(readRouteFromHash());
      showLoader(240);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      htmlEl.style.backgroundColor = prevHtmlBg;
      bodyEl.style.backgroundColor = prevBodyBg;
    };
  }, [showLoader]);

  const navigate = (next: AppRoute) => {
    if (UNFINISHED_ROUTES.has(next)) {
      return;
    }
    if (next !== route) {
      showLoader(240);
    }
    window.location.hash = routeToHash(next);
    setRoute(next);
  };

  return (
      <MobileFrame frameBackgroundColor="#ffffff" outerBackgroundColor="#111111">
        <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
        {showSplash ? (
          <SplashScreen onFinish={() => setShowSplash(false)} />
        ) : route === 'login' ? (
          <LoginScreen
            onLogin={() => {
              navigate('home');
            }}
          />
        ) : route === 'home' ? (
          <HomeScreen
            activeTab={homeTab}
            onTabChange={setHomeTab}
            onNavigate={(target) => navigate(target)}
            onNavigateKaafi={(target) => {
              setHomeTab('kaafi');
              navigate(target);
            }}
          />
      ) : route === 'kaafi-balance-query' ? (
        <BankBalanceQueryScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'kaafi-ebirr-to-bank' ? (
        <EbirrToBankScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'kaafi-bank-to-ebirr' ? (
        <BankToEbirrScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'kaafi-ac2ac' ? (
        <Ac2AcTransferScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'kaafi-mini-statement' ? (
        <BankMiniStatementScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'kaafi-exchange-rates' ? (
        <ExchangeRatesScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'kaafi-open-account' ? (
        <OpenKaafiAccountScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'send-money' ? (
        <SendMoneyScreen
          onBack={() => navigate('home')}
          onScanPay={() => navigate('scan-pay')}
          onSubmit={(payload) =>
            completeTransferToReceipt({
              kind: 'p2p',
              receiverName: payload.receiverName,
              receiverValue: payload.receiverMobile,
              amount: payload.amount,
              description: payload.description,
              realTx: payload.realTx,
            })
          }
        />
      ) : route === 'transfer-other-banks' ? (
        <TransferOtherBanksScreen
          onBack={() => navigate('home')}
          onSubmit={(payload) =>
            completeTransferToReceipt({
              kind: 'bank',
              bankName: payload.bank,
              receiverName: payload.beneficiaryName,
              receiverValue: payload.beneficiaryAccountNumber,
              amount: payload.amount,
              description: payload.description,
              realTx: payload.realTx,
            })
          }
        />
      ) : route === 'cash-out' ? (
        <CashOutMenuScreen
          onBack={() => navigate('home')}
          onSelectAgent={() => navigate('cash-out-agent')}
          onSelectAtm={() => navigate('cash-out-atm')}
        />
      ) : route === 'cash-out-agent' ? (
        <CashOutAgentScreen
          onBack={() => navigate('cash-out')}
          onScanPay={() => navigate('scan-pay')}
        />
      ) : route === 'cash-out-atm' ? (
        <CashOutAtmScreen onBack={() => navigate('cash-out')} />
      ) : route === 'ebirr-to-cbe' ? (
        <EbirrToCbeScreen
          onBack={() => navigate('home')}
          onSubmit={(payload) =>
            completeTransferToReceipt({
              kind: 'bank',
              bankName: 'CBE',
              receiverName: payload.beneficiaryName,
              receiverValue: payload.beneficiaryAccountNumber,
              amount: payload.amount,
              description: payload.description,
              realTx: payload.realTx,
            })
          }
        />
      ) : route === 'receipt' ? (
        activeReceipt ? (
          <div className="relative h-full w-full overflow-y-auto bg-white">
            <EbirrReceiptView
              data={activeReceipt}
              onBack={() => {
                setActiveReceipt(null);
                navigate('home');
              }}
              onDone={() => {
                setActiveReceipt(null);
                navigate('home');
              }}
              onSave={() => {
                void saveEbirrReceiptImage(activeReceipt).then((ok) => {
                  flashReceiptToast(ok ? 'Receipt saved' : 'Could not save receipt');
                });
              }}
              onShare={() => {
                void shareEbirrReceipt(activeReceipt).then((res) => {
                  if (res === 'copied') flashReceiptToast('Receipt copied');
                  else if (res === 'failed') flashReceiptToast('Share unavailable');
                });
              }}
            />
            {receiptToast && (
              <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-lg bg-black/85 px-4 py-2 text-[12px] font-medium text-white">
                {receiptToast}
              </div>
            )}
          </div>
        ) : (
          <HomeScreen
            activeTab={homeTab}
            onTabChange={setHomeTab}
            onNavigate={(target) => navigate(target)}
            onNavigateKaafi={(target) => {
              setHomeTab('kaafi');
              navigate(target);
            }}
          />
        )
      ) : route === 'reports' ? (
        <ReportsMenuScreen
          onBack={() => navigate('home')}
          onSelect={(target) => navigate(target)}
        />
      ) : route === 'report-my-activity' ? (
        <MyActivityScreen onBack={() => navigate('reports')} />
      ) : route === 'report-filter-customer' ? (
        <FilterByCustomerScreen onBack={() => navigate('reports')} />
      ) : route === 'report-mini-statement' ? (
        <MiniStatementScreen onBack={() => navigate('reports')} />
      ) : route === 'report-email-activity' ? (
        <EmailMyActivityScreen onBack={() => navigate('reports')} />
      ) : route === 'report-bank-activity' ? (
        <BankActivityReportScreen onBack={() => navigate('reports')} />
      ) : route === 'mobile-top-ups' ? (
        <MobileTopUpsScreen onBack={() => navigate('home')} />
      ) : route === 'merchant-payments' ? (
        <MerchantPaymentsScreen
          onBack={() => navigate('home')}
          onScanPay={() => navigate('scan-pay')}
        />
      ) : route === 'pay-bills' ? (
        <MyBillersScreen
          onBack={() => navigate('home')}
          onOpenHistory={() => navigate('bill-history')}
          onOpenCategories={() => navigate('biller-category')}
          onSelectCategory={(catId) => {
            setSelectedBillerCategory(catId);
            setBillerListReturnRoute('pay-bills');
            navigate('biller-list');
          }}
        />
      ) : route === 'bill-history' ? (
        <BillHistoryScreen onBack={() => navigate('pay-bills')} />
      ) : route === 'biller-category' ? (
        <BillerCategoryScreen
          onBack={() => navigate('pay-bills')}
          onSelectCategory={(catId) => {
            setSelectedBillerCategory(catId);
            setBillerListReturnRoute('biller-category');
            navigate('biller-list');
          }}
        />
      ) : route === 'biller-list' ? (
        <BillerListScreen
          categoryId={selectedBillerCategory}
          onBack={() => navigate(billerListReturnRoute)}
          onSelectBiller={(category, billerName) => {
            setSelectedBillerName(billerName);
            navigate(
              category.mode === 'ethio-payment'
                ? 'bill-payment'
                : 'add-biller-beneficiary',
            );
          }}
        />
      ) : route === 'bill-payment' ? (
        <BillPaymentScreen
          billerName={selectedBillerName}
          onBack={() => navigate('biller-list')}
        />
      ) : route === 'add-biller-beneficiary' ? (
        <AddBillerBeneficiaryScreen
          billerName={selectedBillerName}
          onBack={() => navigate('biller-list')}
        />
      ) : route === 'settings' ? (
        <SettingsScreen
          onBack={() => navigate('home')}
          onLogout={() => navigate('login')}
          onOpenMyAccount={() => navigate('my-account')}
          onNavigateSub={(target) => navigate(target)}
        />
      ) : route === 'verifayda-auth' ? (
        <VeriFaydaAuthScreen onBack={() => navigate('settings')} />
      ) : route === 'verify-friend' ? (
        <VerifyFriendScreen onBack={() => navigate('settings')} />
      ) : route === 'account-qr' ? (
        <AccountQrScreen onBack={() => navigate('settings')} />
      ) : route === 'transaction-qr' ? (
        <TransactionQrScreen onBack={() => navigate('settings')} />
      ) : route === 'fuel-payment' ? (
        <FuelPaymentMenuScreen
          onBack={() => navigate('settings')}
          onOpenPayBill={() => navigate('fuel-pay-bill')}
          onOpenMyCars={() => navigate('fuel-my-cars')}
        />
      ) : route === 'fuel-pay-bill' ? (
        <PayFuelBillScreen onBack={() => navigate('fuel-payment')} />
      ) : route === 'fuel-my-cars' ? (
        <MyCarsScreen onBack={() => navigate('fuel-payment')} />
      ) : route === 'referrals' ? (
        <ReferralsScreen onBack={() => navigate('settings')} />
      ) : route === 'security' ? (
        <SecurityMenuScreen
          onBack={() => navigate('settings')}
          onSelect={(target) => navigate(target)}
        />
      ) : route === 'security-change-password' ? (
        <ChangePasswordScreen onBack={() => navigate('security')} />
      ) : route === 'security-change-ussd-pin' ? (
        <ChangeUssdPinScreen onBack={() => navigate('security')} />
      ) : route === 'security-change-email' ? (
        <ChangeEmailScreen onBack={() => navigate('security')} />
      ) : route === 'security-notifications' ? (
        <NotificationSettingsScreen onBack={() => navigate('security')} />
      ) : route === 'share-app' ? (
        <ShareAppScreen onBack={() => navigate('settings')} />
      ) : route === 'about-ebirr' ? (
        <AboutEbirrScreen onBack={() => navigate('settings')} />
      ) : route === 'my-account' ? (
        <MyAccountMenuScreen
          onBack={() => navigate('settings')}
          onSelect={(target) => navigate(target)}
        />
      ) : route === 'customer-profile' ? (
        <CustomerProfileScreen onBack={() => navigate('my-account')} />
      ) : route === 'address-information' ? (
        <AddressInformationScreen onBack={() => navigate('my-account')} />
      ) : route === 'identity-information' ? (
        <IdentityInformationScreen onBack={() => navigate('my-account')} />
      ) : route === 'subscription-info' ? (
        <SubscriptionInfoScreen onBack={() => navigate('my-account')} />
      ) : (
        <div className="h-full w-full" style={{ backgroundColor: '#ffffff' }} />
      )}
        <EbirrLoaderOverlay visible={isLoading} />
        </div>
      </MobileFrame>
  );
}
