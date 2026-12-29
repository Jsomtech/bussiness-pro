'use client';

import { useFormState, useFormStatus } from 'react-dom';
import Link from 'next/link';
import {
  loginAction,
  registerAction,
  requestPasswordResetAction,
  updatePasswordAction,
  signInWithGoogleAction,
  type ActionState,
} from '@/actions/auth';
import { Input, Select } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import type { SupportedLocale } from '@/i18n';

const initialState: ActionState = { ok: false };

function SubmitBtn({ label, loadingLabel }: { label: string; loadingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending}>
      {pending ? loadingLabel : label}
    </Button>
  );
}

export function LoginForm({
  locale,
  nextPath = '/app/dashboard',
  googleEnabled = false,
}: {
  locale: SupportedLocale;
  nextPath?: string;
  googleEnabled?: boolean;
}) {
  const [state, formAction] = useFormState(loginAction, initialState);

  return (
    <div className="space-y-5">
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="next" value={nextPath} />
        {state.error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {state.error}
          </div>
        )}
        <Input
          name="email"
          type="email"
          required
          autoComplete="email"
          label={locale === 'so' ? 'Iimaylka Ganacsiga' : 'Business Email'}
          placeholder="name@company.so"
        />
        <div className="space-y-1">
          <Input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            label={locale === 'so' ? 'Furaha Sirta ah (Password)' : 'Password'}
            placeholder="••••••••"
          />
          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-brand-blue hover:underline"
            >
              {locale === 'so' ? 'Ma ilowday furaha sirta ah?' : 'Forgot password?'}
            </Link>
          </div>
        </div>
        <SubmitBtn
          label={locale === 'so' ? 'Soo Gal Ganacsi Pro' : 'Sign In to Ganacsi Pro'}
          loadingLabel={locale === 'so' ? 'Waa la xaqiijinayaa...' : 'Signing in...'}
        />
      </form>

      {googleEnabled && (
        <form action={signInWithGoogleAction}>
          <Button type="submit" variant="outline" className="w-full">
            {locale === 'so' ? 'Ku soo gal Google' : 'Continue with Google'}
          </Button>
        </form>
      )}
    </div>
  );
}

export function RegisterForm({ locale }: { locale: SupportedLocale }) {
  const [state, formAction] = useFormState(registerAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {state.error}
        </div>
      )}
      {state.ok && state.message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {state.message}
        </div>
      )}
      <Input
        name="fullName"
        required
        label={locale === 'so' ? 'Magacaaga Oo Dhammaystiran' : 'Your Full Name'}
        placeholder={locale === 'so' ? 'Tusaale: Cabdullaahi Maxamed' : 'e.g. Abdullahi Mohamed'}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          name="email"
          type="email"
          required
          label={locale === 'so' ? 'Iimaylka' : 'Email Address'}
          placeholder="owner@ganacsi.so"
        />
        <Input
          name="phone"
          type="tel"
          required
          label={locale === 'so' ? 'Lambarka Taleefanka' : 'Phone Number'}
          placeholder="+252 61 5000000"
        />
      </div>
      <Select
        name="preferredLanguage"
        defaultValue={locale}
        label={locale === 'so' ? 'Luuqadda Aad Doorbidayso' : 'Preferred Interface Language'}
      >
        <option value="so">Af-Soomaali (Somali — Primary)</option>
        <option value="en">English</option>
      </Select>
      <Input
        name="password"
        type="password"
        required
        label={locale === 'so' ? 'Furaha Sirta ah (Ugu yaraan 8 xaraf)' : 'Password (Min. 8 chars)'}
        placeholder="••••••••"
        hint={
          locale === 'so'
            ? 'Ku dar xarfo iyo tirooyin si akoonkaagu ammaan u ahaado.'
            : 'Include at least one letter and one number.'
        }
      />
      <SubmitBtn
        label={locale === 'so' ? 'Abuur Akoon & Bilow Tijaabada' : 'Create Account & Start Free Trial'}
        loadingLabel={locale === 'so' ? 'Waa la abuurayaa...' : 'Creating account...'}
      />
    </form>
  );
}

export function ForgotPasswordForm({ locale }: { locale: SupportedLocale }) {
  const [state, formAction] = useFormState(requestPasswordResetAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {state.error}
        </div>
      )}
      {state.ok && state.message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {state.message}
        </div>
      )}
      <Input
        name="email"
        type="email"
        required
        label={locale === 'so' ? 'Iimaylka Akoonkaaga' : 'Your Account Email'}
        placeholder="owner@ganacsi.so"
      />
      <SubmitBtn
        label={locale === 'so' ? 'Dir Xiriiriyaha Soo Celinta' : 'Send Recovery Link'}
        loadingLabel={locale === 'so' ? 'Waa la dirayaa...' : 'Sending...'}
      />
    </form>
  );
}

export function ResetPasswordForm({ locale }: { locale: SupportedLocale }) {
  const [state, formAction] = useFormState(updatePasswordAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {state.error}
        </div>
      )}
      <Input
        name="password"
        type="password"
        required
        label={locale === 'so' ? 'Furaha Sirta Cusub' : 'New Password'}
        placeholder="••••••••"
      />
      <Input
        name="confirmPassword"
        type="password"
        required
        label={locale === 'so' ? 'Ku Celi Furaha Sirta Cusub' : 'Confirm New Password'}
        placeholder="••••••••"
      />
      <SubmitBtn
        label={locale === 'so' ? 'Cusboonaysii Furaha Sirta' : 'Update Password'}
        loadingLabel={locale === 'so' ? 'Waa la kaydinayaa...' : 'Updating...'}
      />
    </form>
  );
}
