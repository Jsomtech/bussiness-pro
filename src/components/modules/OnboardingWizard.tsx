'use client';

import { useState, useTransition } from 'react';
import { CheckCircle2, Building2, Package, Users, Rocket } from 'lucide-react';
import {
  createOnboardingWorkspaceAction,
  onboardingAddFirstProductAction,
  onboardingInviteStaffAction,
  finishOnboardingAction,
} from '@/actions/onboarding';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { SupportedLocale } from '@/i18n';

const ALL_METHODS = [
  { code: 'cash', label: 'Cash (Caddaan)' },
  { code: 'evc_plus', label: 'EVC Plus' },
  { code: 'zaad', label: 'Zaad' },
  { code: 'sahal', label: 'Sahal' },
  { code: 'bank_transfer', label: 'Bank Transfer (Xawaalad Bangi)' },
  { code: 'card', label: 'Card (Kaar)' },
];

export function OnboardingWizard({
  locale,
  hasExistingWorkspace,
  initialStep = 2,
}: {
  locale: SupportedLocale;
  hasExistingWorkspace: boolean;
  initialStep?: number;
}) {
  const isSo = locale === 'so';
  const [stage, setStage] = useState<'workspace' | 'product' | 'team' | 'finish'>(
    !hasExistingWorkspace
      ? 'workspace'
      : initialStep <= 9
        ? 'product'
        : initialStep === 10
          ? 'team'
          : 'finish'
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Workspace setup state (Steps 2 - 8)
  const [businessName, setBusinessName] = useState('');
  const [businessCategory, setBusinessCategory] = useState('retail_shop');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('SO');
  const [city, setCity] = useState('Baidoa');
  const [address, setAddress] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [language, setLanguage] = useState<'so' | 'en'>(locale);
  const [firstBranchName, setFirstBranchName] = useState(
    isSo ? 'Laanta Dhexe' : 'Main Branch'
  );
  const [methods, setMethods] = useState<string[]>(['cash', 'evc_plus', 'zaad', 'sahal']);

  // Step 9: First product
  const [prodName, setProdName] = useState('');
  const [prodSku, setProdSku] = useState('SKU-001');
  const [purchasePrice, setPurchasePrice] = useState('10');
  const [sellingPrice, setSellingPrice] = useState('14');
  const [initialQty, setInitialQty] = useState('25');

  // Step 10: Employee invite
  const [empName, setEmpName] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empRole, setEmpRole] = useState('cashier');

  const stepsChecklist = [
    { num: 1, title: isSo ? '1. Abuur Akoon' : '1. Create Account', done: true },
    { num: 2, title: isSo ? '2–6. Xogta, Lacagta & Luuqadda' : '2–6. Business Profile, Currency & Language', done: stage !== 'workspace' },
    { num: 7, title: isSo ? '7–8. Laanta 1aad & Lacag-bixinta' : '7–8. First Branch & Payment Methods', done: stage !== 'workspace' },
    { num: 9, title: isSo ? '9. Ku Dar Alaabta Koowaad' : '9. Add First Product', done: stage === 'team' || stage === 'finish' },
    { num: 10, title: isSo ? '10. Ku Casuun Shaqaale' : '10. Invite Employees', done: stage === 'finish' },
    { num: 11, title: isSo ? '11. Dhammaystir' : '11. Complete Onboarding', done: false },
  ];

  const toggleMethod = (code: string) => {
    setMethods((prev) =>
      prev.includes(code) ? prev.filter((m) => m !== code) : [...prev, code]
    );
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left 11-Step Progress Checklist */}
      <div className="lg:col-span-4">
        <Card className="bg-brand-navy text-white border-brand-secondary">
          <CardHeader className="border-white/10">
            <Badge variant="accent">
              {isSo ? 'Hagaha Hirgelinta (11 Tallaabo)' : '11-Step Guided Setup'}
            </Badge>
            <CardTitle className="mt-2 text-white">
              {isSo ? 'Diyaarinta Ganacsigaaga' : 'Workspace Onboarding'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {stepsChecklist.map((s) => (
              <div key={s.num} className="flex items-center gap-2.5 text-xs">
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${
                    s.done ? 'text-brand-green' : 'text-slate-500'
                  }`}
                />
                <span className={s.done ? 'font-semibold text-white' : 'text-slate-300'}>
                  {s.title}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Right Interactive Wizard Step */}
      <div className="lg:col-span-8">
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {stage === 'workspace' && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 text-brand-blue">
                <Building2 className="h-5 w-5" />
                <span className="text-xs font-bold uppercase">
                  {isSo ? 'Tallaabooyinka 2 ilaa 8' : 'Steps 2 through 8'}
                </span>
              </div>
              <CardTitle>
                {isSo
                  ? 'Dhis Goobta Shaqada, Laanta 1aad & Hababka Lacagta'
                  : 'Business Details, Currency, First Branch & Payment Methods'}
              </CardTitle>
              <CardDescription>
                {isSo
                  ? 'Xogtan waxay abuuraysaa goob u gaar ah ganacsigaaga oo ka soocan dhammaan ganacsiyada kale.'
                  : 'Creates your isolated tenant workspace, main branch, and default settings.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  label={isSo ? '2. Magaca Ganacsiga' : '2. Business Name'}
                  placeholder={isSo ? 'Tusaale: Barwaaqo Supermarket' : 'e.g. Barwaaqo Supermarket'}
                />
                <Select
                  value={businessCategory}
                  onChange={(e) => setBusinessCategory(e.target.value)}
                  label={isSo ? '3. Nooca Ganacsiga' : '3. Business Category'}
                >
                  <option value="retail_shop">{isSo ? 'Dukaan Tafaariiq' : 'Retail Shop'}</option>
                  <option value="supermarket">Supermarket / Mini-Market</option>
                  <option value="pharmacy">{isSo ? 'Farmashiye' : 'Pharmacy'}</option>
                  <option value="clothing">{isSo ? 'Dhar & Kabo' : 'Clothing & Apparel'}</option>
                  <option value="electronics">{isSo ? 'Qalabka Korontada' : 'Electronics Shop'}</option>
                  <option value="wholesaler">{isSo ? 'Jumladle' : 'Wholesaler'}</option>
                  <option value="hardware">{isSo ? 'Qalabka Dhismaha' : 'Hardware Store'}</option>
                  <option value="restaurant">{isSo ? 'Maqaayad' : 'Restaurant'}</option>
                  <option value="services">{isSo ? 'Adeegyo' : 'Service Business'}</option>
                </Select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  label={isSo ? '4. Taleefanka Ganacsiga' : '4. Business Phone'}
                  placeholder="+252 61 5000000"
                />
                <Input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  label={isSo ? 'Iimaylka Ganacsiga' : 'Business Email (Optional)'}
                  placeholder="info@ganacsi.so"
                />
                <Input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  label={isSo ? 'Magaalada' : 'City'}
                  placeholder="Baidoa"
                />
              </div>

              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                label={isSo ? 'Cinwaanka Goobta' : 'Street Address'}
                placeholder={isSo ? 'Jidka Wadnaha, Baydhabo' : 'Main Commercial Road'}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  label={isSo ? '5. Dalka' : '5. Country'}
                >
                  <option value="SO">Somalia (SO)</option>
                  <option value="KE">Kenya (KE)</option>
                  <option value="DJ">Djibouti (DJ)</option>
                  <option value="ET">Ethiopia (ET)</option>
                </Select>
                <Select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  label={isSo ? 'Lacagta Aasaasiga ah' : 'Default Currency'}
                >
                  <option value="USD">USD — US Dollar ($)</option>
                  <option value="SOS">SOS — Somali Shilling</option>
                  <option value="KES">KES — Kenyan Shilling</option>
                </Select>
                <Select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'so' | 'en')}
                  label={isSo ? '6. Luuqadda' : '6. Preferred Language'}
                >
                  <option value="so">Af-Soomaali</option>
                  <option value="en">English</option>
                </Select>
              </div>

              <Input
                required
                value={firstBranchName}
                onChange={(e) => setFirstBranchName(e.target.value)}
                label={isSo ? '7. Magaca Laanta Koowaad' : '7. First Branch Name'}
              />

              <div>
                <p className="mb-2 text-sm font-medium text-slate-700">
                  {isSo ? '8. Hababka Lacag-bixinta aad Aqbasho' : '8. Enabled Payment Methods'}
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {ALL_METHODS.map((m) => {
                    const checked = methods.includes(m.code);
                    return (
                      <button
                        key={m.code}
                        type="button"
                        onClick={() => toggleMethod(m.code)}
                        className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                          checked
                            ? 'border-brand-blue bg-blue-50 text-brand-navy'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {checked ? '✓ ' : '+ '}
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={isPending}
                onClick={() => {
                  setError(null);
                  startTransition(async () => {
                    const res = await createOnboardingWorkspaceAction({
                      businessName,
                      businessCategory,
                      phone,
                      email,
                      countryCode,
                      city,
                      address,
                      currency,
                      language,
                      firstBranchName,
                      enabledPaymentMethods: methods,
                    });
                    if (!res.ok) {
                      setError(res.error || 'Failed to create workspace');
                    } else {
                      setStage('product');
                    }
                  });
                }}
              >
                {isPending
                  ? isSo
                    ? 'Waa la dhisayaa...'
                    : 'Provisioning workspace...'
                  : isSo
                    ? 'Abuur Goobta Ganacsiga & U Gudub Tallaabada 9'
                    : 'Create Workspace & Continue to Step 9'}
              </Button>
            </CardContent>
          </Card>
        )}

        {stage === 'product' && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 text-brand-blue">
                <Package className="h-5 w-5" />
                <span className="text-xs font-bold uppercase">
                  {isSo ? 'Tallaabada 9 ee 11' : 'Step 9 of 11'}
                </span>
              </div>
              <CardTitle>
                {isSo ? 'Ku Dar Alaabtaada Koowaad' : 'Add Your First Product'}
              </CardTitle>
              <CardDescription>
                {isSo
                  ? 'Ku dar hal shay si aad isla markiiba ugu tijaabiso shaashadda POS.'
                  : 'Add an initial catalog item and opening stock balance.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  label={isSo ? 'Magaca Alaabta' : 'Product Name'}
                  placeholder={isSo ? 'Tusaale: Bariis Basmati 25kg' : 'e.g. Basmati Rice 25kg'}
                />
                <Input
                  value={prodSku}
                  onChange={(e) => setProdSku(e.target.value)}
                  label="SKU / Code"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  type="number"
                  step="0.01"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  label={isSo ? 'Qiimaha Iibsiga' : 'Purchase Cost'}
                />
                <Input
                  type="number"
                  step="0.01"
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  label={isSo ? 'Qiimaha Iibinta' : 'Selling Price'}
                />
                <Input
                  type="number"
                  value={initialQty}
                  onChange={(e) => setInitialQty(e.target.value)}
                  label={isSo ? 'Tirada Hadda Taalla' : 'Opening Stock Qty'}
                />
              </div>
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setError(null);
                    startTransition(async () => {
                      const res = await onboardingAddFirstProductAction({
                        name: prodName,
                        sku: prodSku,
                        purchasePrice: Number(purchasePrice),
                        sellingPrice: Number(sellingPrice),
                        initialQuantity: Number(initialQty),
                      });
                      if (!res.ok) setError(res.error || 'Error');
                      else setStage('team');
                    });
                  }}
                >
                  {isSo ? 'Kaydi Alaabta & Sii Wad' : 'Save First Product & Continue'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setStage('team')}
                >
                  {isSo ? 'Ka Bood Hadda' : 'Skip for Now'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {stage === 'team' && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 text-brand-blue">
                <Users className="h-5 w-5" />
                <span className="text-xs font-bold uppercase">
                  {isSo ? 'Tallaabada 10 ee 11' : 'Step 10 of 11'}
                </span>
              </div>
              <CardTitle>
                {isSo ? 'Ku Casuun Shaqaalahaaga' : 'Invite an Employee (Optional)'}
              </CardTitle>
              <CardDescription>
                {isSo
                  ? 'U dir casuumaad khasnaji, maamule, ama xisaabiye.'
                  : 'Assign role-based permissions to a cashier, manager, or accountant.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  label={isSo ? 'Magaca Shaqaalaha' : 'Staff Full Name'}
                />
                <Input
                  type="email"
                  value={empEmail}
                  onChange={(e) => setEmpEmail(e.target.value)}
                  label={isSo ? 'Iimaylka' : 'Staff Email'}
                />
                <Select
                  value={empRole}
                  onChange={(e) => setEmpRole(e.target.value)}
                  label={isSo ? 'Doorka (Role)' : 'Assigned Role'}
                >
                  <option value="cashier">Cashier / Khasnaji</option>
                  <option value="manager">Manager / Maamule</option>
                  <option value="inventory_officer">Inventory Officer</option>
                  <option value="accountant">Accountant / Xisaabiye</option>
                </Select>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setError(null);
                    startTransition(async () => {
                      const res = await onboardingInviteStaffAction({
                        fullName: empName,
                        email: empEmail,
                        roleCode: empRole,
                      });
                      if (!res.ok) setError(res.error || 'Error');
                      else setStage('finish');
                    });
                  }}
                >
                  {isSo ? 'Dir Casuumaadda & Sii Wad' : 'Send Invitation & Continue'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setStage('finish')}
                >
                  {isSo ? 'Ka Bood Hadda' : 'Skip for Now'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {stage === 'finish' && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 text-emerald-600">
                <Rocket className="h-5 w-5" />
                <span className="text-xs font-bold uppercase">
                  {isSo ? 'Tallaabada 11 ee 11' : 'Step 11 of 11'}
                </span>
              </div>
              <CardTitle>
                {isSo
                  ? 'Hambalyo! Goobta Ganacsigaagu Waa Diyaar'
                  : 'Workspace Ready — Complete Onboarding'}
              </CardTitle>
              <CardDescription>
                {isSo
                  ? ' Waxaad hadda geli kartaa Dashboard-kaaga, POS-ka, Kaydka, iyo Warbixinada.'
                  : 'Your isolated database ledger, first branch, and trial subscription are active.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={finishOnboardingAction}>
                <Button type="submit" variant="primary" size="lg">
                  {isSo ? 'Fur Dashboard-ka Ganacsi Pro →' : 'Launch Business Dashboard →'}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
