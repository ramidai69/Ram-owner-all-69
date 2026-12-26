'use client';
import { useRef, useState, type FormEvent } from 'react';
import { uCalc } from '../components/PngSlice';
import { useLanguage } from '../context/LanguageContext';
import { useUserProfile } from '../context/UserProfileContext';

interface BundleItem {
  name: string;
  price: string;
}

interface BundleCategory {
  id: string;
  label: string;
  bundles: ReadonlyArray<BundleItem>;
}

// Complete bundle catalog verbatim from the user's Ebirr TopUp screenshots
export const BUNDLE_CATEGORIES: ReadonlyArray<BundleCategory> = [
  {
    id: 'internet',
    label: 'Internet',
    bundles: [
      { name: 'Monthly Voice Package for 2000 Min +1000 Min Night', price: '555.0 ETB' },
      { name: 'Monthly V+D Package for 475 Min + 1GB', price: '225.0 ETB' },
      { name: 'Monthly V+D Package for 275 Min + 1GB', price: '170.0 ETB' },
      { name: 'Monthly Voice Package for 600 Min +300 Min Night', price: '165.0 ETB' },
      { name: 'Monthly Data Package for 2GB', price: '150.0 ETB' },
      { name: 'Monthly V+D Package for 140 Min + 1GB', price: '130.0 ETB' },
      { name: 'Monthly Data Package for 1GB', price: '85.0 ETB' },
      { name: 'Monthly Voice Package for 195 Min +95 Min Night', price: '75.0 ETB' },
      { name: 'Monthly Voice Package for 135 Min +65 Min Night', price: '50.0 ETB' },
      { name: 'Monthly SMS Package for 800 SMS', price: '45.0 ETB' },
      { name: 'Daily V+D Package for 35 Min + 400MB', price: '25.0 ETB' },
      { name: 'Daily Data Package for 600 MB', price: '25.0 ETB' },
      { name: 'Daily V+D Package for 20 Min + 220MB', price: '15.0 ETB' },
      { name: 'Daily Data Package for 300 MB', price: '15.0 ETB' },
      { name: 'Daily Voice Package for 45 Min +20 Min Night', price: '10.0 ETB' },
      { name: 'Daily SMS Package for 50 SMS', price: '5.0 ETB' },
      { name: 'Daily SMS Package for 30 SMS', price: '3.0 ETB' },
    ],
  },
  {
    id: 'weekly',
    label: 'Weekly Pacakage',
    bundles: [
      { name: 'Weekly V+D Package for 250 Min + 1GB', price: '135.0 ETB' },
      { name: 'Weekly Flexi for 1760 Flexi', price: '90.0 ETB' },
      { name: 'Weekly Birthday for 144 Min + 700MB', price: '90.0 ETB' },
      { name: 'Weekly V+D Package for 140 Min + 600MB', price: '85.0 ETB' },
      { name: 'Weekly Data Package for 1GB', price: '70.0 ETB' },
      { name: 'Weekly Data Package for 500 MB', price: '50.0 ETB' },
      { name: 'Weekly Voice Package for 160 Min +80 Min Night', price: '45.0 ETB' },
      { name: 'Weekly Voice Package for 110 Min +20 SMS +110 Min Night', price: '35.0 ETB' },
      { name: 'Weekly Voice Package for 77 Min +40 Min Night', price: '25.0 ETB' },
      { name: 'Weekly SMS Package for 350 SMS', price: '20.0 ETB' },
      { name: 'Weekly SMS Package for 200 SMS', price: '13.0 ETB' },
    ],
  },
  {
    id: 'monthly',
    label: 'Monthly Pacakage',
    bundles: [
      { name: 'Monthly premium internet package', price: '1900.0 ETB' },
      { name: 'Monthly Data Package for 50GB', price: '1500.0 ETB' },
      { name: 'Monthly Data Package for 20GB', price: '950.0 ETB' },
      { name: 'Monthly Data Package for 10GB', price: '555.0 ETB' },
      { name: 'Monthly V+D Package for 440 Min + 4GB', price: '400.0 ETB' },
      { name: 'Monthly Data Package for 4GB', price: '280.0 ETB' },
    ],
  },
  {
    id: 'no-expiry',
    label: 'No expiry Date Package',
    bundles: [
      { name: 'NA No Expiry Date for 2GB + 100 Min', price: '220.0 ETB' },
      { name: 'NA No Expiry Date for 2GB', price: '165.0 ETB' },
      { name: 'NA No Expiry Date for 300 Min', price: '125.0 ETB' },
      { name: 'NA No Expiry Date for 1GB', price: '90.0 ETB' },
    ],
  },
  {
    id: 'long-validity',
    label: 'Long Validity',
    bundles: [
      { name: 'Quarterly Long Validity for 2000 Min + 36GB', price: '1635.0 ETB' },
      { name: 'Quarterly Long Validity for 840 Min + 36GB', price: '1275.0 ETB' },
    ],
  },
  {
    id: 'flexi',
    label: 'Flexi',
    bundles: [
      { name: 'Monthly Flexi for 2850 Flexi', price: '175.0 ETB' },
      { name: 'Daily Flexi for 542 Flexi', price: '28.0 ETB' },
    ],
  },
  {
    id: 'birthday',
    label: 'Birthday Package',
    bundles: [
      { name: 'Monthly Birthday for 350 Min + 2GB', price: '240.0 ETB' },
      { name: 'Monthly SMS Package for 1300 SMS', price: '65.0 ETB' },
      { name: 'Daily Birthday for 20 Min + 220MB', price: '15.0 ETB' },
    ],
  },
];

interface MobileTopUpsScreenProps {
  onBack: () => void;
}

export function MobileTopUpsScreen({ onBack }: MobileTopUpsScreenProps) {
  const { accountLabel } = useUserProfile();
  const { t } = useLanguage();
  const accounts = [accountLabel];
  const selectedAccount = accountLabel;
  const [accountOpen, setAccountOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'airtime' | 'bundle'>('airtime');
  const [forFriend, setForFriend] = useState(false);
  const [friendPhone, setFriendPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [amountFocused, setAmountFocused] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(BUNDLE_CATEGORIES[0].id);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const selectedCategory =
    BUNDLE_CATEGORIES.find((cat) => cat.id === selectedCategoryId) ?? BUNDLE_CATEGORIES[0];

  const triggerToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1800);
  };

  const handlePayAirtime = (e: FormEvent) => {
    e.preventDefault();
    if (forFriend && !friendPhone.trim()) {
      triggerToast(t.phoneNumber);
      return;
    }
    if (!amount.trim()) {
      triggerToast(t.enterAmount);
      return;
    }
    triggerToast(`${t.airtimeRecharge}: ${amount.trim()} ETB`);
  };

  const handleBuyBundle = (bundle: BundleItem) => {
    if (forFriend && !friendPhone.trim()) {
      triggerToast('Enter friend phone number');
      return;
    }
    triggerToast(`Selected: ${bundle.price}`);
  };

  const scrollCarouselNext = () => {
    if (carouselRef.current) {
      carouselRef.current.scrollBy({ left: 160, behavior: 'smooth' });
    }
  };

  const showAmountFloating = amountFocused || amount.length > 0;

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      {/* Fixed Green Header */}
      <div
        className="flex shrink-0 items-center"
        style={{
          height: uCalc(13.61),
          backgroundColor: '#3fa151',
          paddingLeft: uCalc(3.5),
          paddingRight: uCalc(4),
          gap: uCalc(6.5),
        }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home"
          className="flex cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-opacity active:opacity-60 focus:outline-none"
          style={{ width: uCalc(9), height: uCalc(9) }}
        >
          <svg
            viewBox="0 0 24 24"
            style={{ width: uCalc(6.2), height: uCalc(6.2) }}
            aria-hidden="true"
          >
            <path
              d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"
              fill="#ffffff"
            />
          </svg>
        </button>
        <span
          className="font-bold"
          style={{
            color: '#ffffff',
            fontSize: uCalc(4.8),
            lineHeight: 1.2,
          }}
        >
          {t.topUp}
        </span>
      </div>

      {/* Scrollable Content */}
      <div
        className="app-scroll-region no-scrollbar w-full"
        style={{ backgroundColor: '#ffffff' }}
      >
        {/* Ebirr Account Dropdown */}
        <div
          className="relative"
          style={{
            paddingLeft: uCalc(3.2),
            paddingRight: uCalc(3.2),
            paddingTop: uCalc(5.2),
          }}
        >
          <p
            className="m-0 font-bold"
            style={{
              color: '#000000',
              fontSize: uCalc(3.1),
              marginBottom: uCalc(3.2),
            }}
          >
            {t.ebirrAccount}
          </p>
          <button
            type="button"
            onClick={() => setAccountOpen((prev) => !prev)}
            className="flex w-full cursor-pointer items-center justify-between border-0 bg-transparent text-left font-bold transition-opacity active:opacity-70 focus:outline-none"
            style={{
              paddingLeft: uCalc(1.8),
              paddingRight: uCalc(1.8),
              paddingTop: uCalc(2.4),
              paddingBottom: uCalc(2.8),
              borderBottom: `2px solid #258342`,
              color: '#000000',
              fontSize: uCalc(3.35),
            }}
          >
            <span>{selectedAccount}</span>
            <svg
              viewBox="0 0 16 10"
              style={{ width: uCalc(2.6), height: uCalc(1.6) }}
              aria-hidden="true"
            >
              <path d="M2 2l6 6 6-6H2z" fill="#258342" />
            </svg>
          </button>

          {accountOpen && (
            <>
              <div
                className="fixed inset-0"
                style={{ zIndex: 20, backgroundColor: 'transparent' }}
                onClick={() => setAccountOpen(false)}
              />
              <div
                className="absolute overflow-hidden rounded-sm"
                style={{
                  left: uCalc(3.2),
                  right: uCalc(3.2),
                  top: uCalc(13.5),
                  zIndex: 21,
                  backgroundColor: '#fafafa',
                  boxShadow:
                    '0 4px 12px rgba(0, 0, 0, 0.16), 0 1px 4px rgba(0, 0, 0, 0.1)',
                }}
              >
                {accounts.map((acct) => (
                  <button
                    key={acct}
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center border-0 bg-transparent text-left font-bold transition-colors active:bg-gray-200 focus:outline-none"
                    style={{
                      height: uCalc(12),
                      paddingLeft: uCalc(3),
                      paddingRight: uCalc(3),
                      color: '#000000',
                      fontSize: uCalc(3.4),
                    }}
                  >
                    {acct}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* AIRTIME RECHARGE / BUNDLE RECHARGE Tabs */}
        <div
          className="flex w-full"
          style={{
            marginTop: uCalc(2.6),
            paddingLeft: uCalc(2.2),
            paddingRight: uCalc(2.2),
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('airtime')}
            className="flex-1 cursor-pointer border-0 bg-transparent font-bold uppercase transition-colors focus:outline-none"
            style={{
              height: uCalc(10.8),
              fontSize: uCalc(2.85),
              color: activeTab === 'airtime' ? '#111111' : '#757575',
              borderBottom:
                activeTab === 'airtime'
                  ? `2.5px solid #258342`
                  : '2.5px solid transparent',
            }}
          >
            {t.airtimeRecharge}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bundle')}
            className="flex-1 cursor-pointer border-0 bg-transparent font-bold uppercase transition-colors focus:outline-none"
            style={{
              height: uCalc(10.8),
              fontSize: uCalc(2.85),
              color: activeTab === 'bundle' ? '#111111' : '#757575',
              borderBottom:
                activeTab === 'bundle'
                  ? `2.5px solid #258342`
                  : '2.5px solid transparent',
            }}
          >
            {t.bundleRecharge}
          </button>
        </div>

        {/* Recharge for a friend toggle row */}
        <div
          className="flex items-center justify-between"
          style={{
            paddingLeft: uCalc(4.8),
            paddingRight: uCalc(4.8),
            paddingTop: uCalc(5.5),
            paddingBottom: uCalc(3.2),
          }}
        >
          <span
            className="font-bold"
            style={{
              color: '#00aeef',
              fontSize: uCalc(4.2),
            }}
          >
            {t.rechargeForFriend}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={forFriend}
            aria-label="Recharge for a friend"
            onClick={() => setForFriend((prev) => !prev)}
            className="relative cursor-pointer rounded-full border-0 p-0 transition-colors focus:outline-none"
            style={{
              width: uCalc(11.4),
              height: uCalc(5.6),
              backgroundColor: forFriend ? 'rgba(63, 161, 81, 0.45)' : '#d2d2d2',
            }}
          >
            <span
              className="block rounded-full transition-transform"
              style={{
                width: uCalc(6.6),
                height: uCalc(6.6),
                position: 'absolute',
                top: uCalc(-0.5),
                left: 0,
                backgroundColor: forFriend ? '#3fa151' : '#f4f4f4',
                boxShadow: '0 1px 4px rgba(0, 0, 0, 0.28)',
                transform: forFriend
                  ? `translateX(${uCalc(5.0)})`
                  : 'translateX(0)',
              }}
            />
          </button>
        </div>

        {/* Optional friend phone input when toggle is ON */}
        {forFriend && (
          <div
            style={{
              paddingLeft: uCalc(4.8),
              paddingRight: uCalc(4.8),
              paddingBottom: uCalc(3),
            }}
          >
            <input
              type="tel"
              inputMode="numeric"
              value={friendPhone}
              onChange={(e) => setFriendPhone(e.target.value.replace(/[^\d+]/g, ''))}
              placeholder="Friend Mobile Number"
              aria-label="Friend Mobile Number"
              className="w-full border-0 bg-transparent outline-none placeholder:text-[#969696]"
              style={{
                paddingTop: uCalc(2.2),
                paddingBottom: uCalc(2.2),
                borderBottom: '1.8px solid #3fa151',
                color: '#111111',
                caretColor: '#3fa151',
                fontSize: uCalc(3.6),
              }}
            />
          </div>
        )}

        {/* TAB 1: AIRTIME RECHARGE */}
        {activeTab === 'airtime' ? (
          <form
            onSubmit={handlePayAirtime}
            style={{
              paddingLeft: uCalc(4.8),
              paddingRight: uCalc(4.8),
              paddingTop: uCalc(5.5),
              paddingBottom: uCalc(10),
            }}
            noValidate
          >
            <div className="relative" style={{ paddingTop: uCalc(3.8) }}>
              {showAmountFloating && (
                <span
                  className="pointer-events-none block leading-none"
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    color: '#3fa151',
                    fontSize: uCalc(2.7),
                  }}
                >
                  {t.amount}
                </span>
              )}
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
                onFocus={() => setAmountFocused(true)}
                onBlur={() => setAmountFocused(false)}
                placeholder={showAmountFloating ? '' : t.amount}
                aria-label={t.amount}
                className="w-full border-0 bg-transparent p-0 font-normal outline-none placeholder:text-[#969696]"
                style={{
                  paddingBottom: uCalc(1.8),
                  borderBottom: '1.8px solid #3fa151',
                  color: '#111111',
                  caretColor: '#3fa151',
                  fontSize: uCalc(3.9),
                }}
              />
            </div>

            <button
              type="submit"
              className="w-full cursor-pointer rounded-lg border-0 font-bold transition-opacity active:opacity-80 focus:outline-none"
              style={{
                marginTop: uCalc(5.5),
                height: uCalc(11.6),
                backgroundColor: '#1057a2',
                color: '#ffffff',
                fontSize: uCalc(4),
                boxShadow: '0 3px 8px rgba(16, 87, 162, 0.28)',
              }}
            >
              {t.payNow}
            </button>
          </form>
        ) : (
          /* TAB 2: BUNDLE RECHARGE */
          <div
            style={{
              marginLeft: uCalc(3.6),
              marginRight: uCalc(3.6),
              marginBottom: uCalc(6),
              backgroundColor: '#f3f3f3',
              paddingTop: uCalc(2.8),
              paddingBottom: uCalc(3.5),
            }}
          >
            {/* Bundle types header + arrow */}
            <div
              className="flex items-center justify-between"
              style={{
                paddingLeft: uCalc(3.4),
                paddingRight: uCalc(2.8),
                marginBottom: uCalc(2),
              }}
            >
              <span
                className="font-bold"
                style={{
                  color: '#000000',
                  fontSize: uCalc(3.8),
                }}
              >
                Bundle types
              </span>
              <button
                type="button"
                onClick={scrollCarouselNext}
                aria-label="More bundle types"
                className="flex cursor-pointer items-center justify-center border-0 bg-transparent p-1 transition-opacity active:opacity-50 focus:outline-none"
              >
                <svg
                  viewBox="0 0 24 24"
                  style={{ width: uCalc(5.5), height: uCalc(5.5) }}
                  aria-hidden="true"
                >
                  <path
                    d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"
                    fill="#757575"
                  />
                </svg>
              </button>
            </div>

            {/* Horizontal scrollable category chips */}
            <div
              ref={carouselRef}
              className="no-scrollbar flex overflow-x-auto"
              style={{
                gap: uCalc(2.6),
                paddingLeft: uCalc(1.6),
                paddingRight: uCalc(3),
                paddingTop: uCalc(0.6),
                paddingBottom: uCalc(2.8),
                WebkitOverflowScrolling: 'touch',
              }}
            >
              {BUNDLE_CATEGORIES.map((cat) => {
                const isActive = cat.id === selectedCategoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className="flex shrink-0 cursor-pointer items-center justify-start rounded-2xl border text-left font-bold transition-colors active:opacity-80 focus:outline-none"
                    style={{
                      width: uCalc(34),
                      minHeight: uCalc(22.5),
                      paddingLeft: uCalc(4.2),
                      paddingRight: uCalc(3.2),
                      backgroundColor: isActive ? '#258342' : '#ffffff',
                      color: isActive ? '#ffffff' : '#000000',
                      borderColor: isActive ? '#258342' : '#e5e7eb',
                      fontSize: uCalc(3.25),
                      lineHeight: 1.25,
                      boxShadow: isActive
                        ? '0 2px 6px rgba(37, 131, 66, 0.25)'
                        : '0 1px 3px rgba(0, 0, 0, 0.06)',
                    }}
                  >
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Choose bundle title */}
            <p
              className="m-0 font-bold"
              style={{
                paddingLeft: uCalc(3.4),
                paddingRight: uCalc(3.4),
                paddingTop: uCalc(1.2),
                paddingBottom: uCalc(2.4),
                color: '#000000',
                fontSize: uCalc(3.8),
              }}
            >
              Choose bundle
            </p>

            {/* Bundle cards list */}
            <div
              className="flex flex-col"
              style={{
                gap: uCalc(3.2),
                paddingLeft: uCalc(2),
                paddingRight: uCalc(2),
              }}
            >
              {selectedCategory.bundles.map((bundle) => (
                <div
                  key={`${selectedCategory.id}-${bundle.name}-${bundle.price}`}
                  className="flex items-stretch justify-between rounded-2xl"
                  style={{
                    backgroundColor: '#ffffff',
                    paddingLeft: uCalc(4),
                    paddingRight: uCalc(4),
                    paddingTop: uCalc(3.2),
                    paddingBottom: uCalc(3.2),
                    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.08)',
                    border: '1px solid #eeeeee',
                    gap: uCalc(3),
                    minHeight: uCalc(22.5),
                  }}
                >
                  <div className="flex-1">
                    <p
                      className="m-0 font-bold"
                      style={{
                        color: '#000000',
                        fontSize: uCalc(3.25),
                        lineHeight: 1.3,
                      }}
                    >
                      {bundle.name}
                    </p>
                  </div>
                  <div
                    className="flex shrink-0 flex-col items-center justify-between"
                    style={{ width: uCalc(21.5), gap: uCalc(2.2) }}
                  >
                    <span
                      className="whitespace-nowrap font-bold"
                      style={{
                        color: '#258342',
                        fontSize: uCalc(3.15),
                        lineHeight: 1.1,
                      }}
                    >
                      {bundle.price}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleBuyBundle(bundle)}
                      className="w-full cursor-pointer rounded-lg border-0 font-bold uppercase transition-opacity active:opacity-80 focus:outline-none"
                      style={{
                        height: uCalc(10.8),
                        backgroundColor: '#1057a2',
                        color: '#ffffff',
                        fontSize: uCalc(3),
                        boxShadow: '0 2px 5px rgba(16, 87, 162, 0.25)',
                      }}
                    >
                      {t.buyNow}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Subtle in-app toast with solid/rgba fallback */}
      {toast && (
        <div
          className="pointer-events-none absolute inset-x-0 flex justify-center"
          style={{ bottom: uCalc(10), zIndex: 30 }}
        >
          <div
            className="rounded-lg px-4 py-2 font-medium"
            style={{
              backgroundColor: 'rgba(17, 24, 39, 0.88)',
              color: '#ffffff',
              fontSize: uCalc(3.2),
            }}
          >
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
