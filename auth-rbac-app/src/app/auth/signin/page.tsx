'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { loginSchema } from '@/lib/client-validations';
import type { LoginFormData } from '@/lib/client-validations';
import { useFormValidation } from '@/lib/useFormValidation';
import { Lock, Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import Loader from '@/components/loading/Loader';

const SignInPage = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [formData, setFormData] = useState<LoginFormData>({
    emailOrUsername: '',
    password: '',
  });
  const [formError, setFormError] = useState<string | undefined>();
  const { login, error: authError } = useAuth();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const registered = searchParams.get('registered');
  const { validate, getFieldError, setFieldTouched, hasError, clearErrors } =
    useFormValidation(loginSchema);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(undefined);
    clearErrors();

    if (!validate(formData)) {
      return;
    }

    setLoading(true);
    const success = await login(formData.emailOrUsername, formData.password);
    setLoading(false);

    if (!success) {
      setFormError('Invalid email/username or password');
      return;
    }

    router.push('/');
    router.refresh();
  };

  const handleChange =
    (field: keyof LoginFormData) => (event: React.ChangeEvent<HTMLInputElement>) => {
      setFormData((prev) => ({ ...prev, [field]: event.target.value }));
      if (formError) {
        setFormError(undefined);
      }
    };

  const handleBlur = (field: keyof LoginFormData) => () => {
    setFieldTouched(field);
    validate(formData);
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg">
            <Lock className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900">Welcome back</h1>
          <p className="mt-2 text-lg text-gray-600">Sign in to your account to continue</p>
        </div>

        <div className="rounded-2xl bg-white p-8 shadow-2xl ring-1 ring-gray-200/50">
          {registered && (
            <div className="mb-6 flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <p className="text-sm font-medium text-green-800">
                Account created successfully! You can sign in now.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label
                className="block text-sm font-semibold text-gray-700"
                htmlFor="emailOrUsername"
              >
                Email or Username
              </label>
              <div className="mt-2">
                <input
                  id="emailOrUsername"
                  type="text"
                  value={formData.emailOrUsername}
                  onChange={handleChange('emailOrUsername')}
                  onBlur={handleBlur('emailOrUsername')}
                  className={`block w-full rounded-xl border px-4 py-3.5 text-gray-900 placeholder-gray-400 shadow-sm transition-all focus:outline-none focus:ring-2 ${
                    hasError('emailOrUsername')
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                      : 'border-gray-300 focus:border-blue-500 focus:ring-blue-200'
                  }`}
                  placeholder="Enter your email or username"
                  required
                />
                {getFieldError('emailOrUsername') && (
                  <p className="mt-2 text-sm text-red-600">{getFieldError('emailOrUsername')}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700" htmlFor="password">
                Password
              </label>
              <div className="mt-2 relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  onChange={handleChange('password')}
                  onBlur={handleBlur('password')}
                  className={`block w-full rounded-xl border px-4 py-3.5 pr-12 text-gray-900 placeholder-gray-400 shadow-sm transition-all focus:outline-none focus:ring-2 ${
                    hasError('password')
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                      : 'border-gray-300 focus:border-blue-500 focus:ring-blue-200'
                  }`}
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {getFieldError('password') && (
                <p className="mt-2 text-sm text-red-600">{getFieldError('password')}</p>
              )}
            </div>

            {(formError || authError) && (
              <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                <AlertCircle className="h-5 w-5 text-red-600" />
                <p className="text-sm font-medium text-red-800">{authError ?? formError}</p>
              </div>
            )}

            <div className="flex items-center justify-between">
              <Link
                href="/auth/signup"
                className="text-sm font-medium text-blue-600 hover:text-blue-700"
              >
                Create an account
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-blue-500/30 transition-all hover:scale-[1.02] hover:shadow-xl hover:shadow-blue-500/40 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader size={20} className="!gap-0" />
                  Signing in...
                </span>
              ) : (
                'Sign in'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-600">
            Don&apos;t have an account?{' '}
            <Link href="/auth/signup" className="font-semibold text-blue-600 hover:text-blue-700">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SignInPage;
