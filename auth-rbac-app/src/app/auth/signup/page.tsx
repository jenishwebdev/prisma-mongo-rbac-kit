'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { registerSchema } from '@/lib/client-validations';
import type { RegisterFormData } from '@/lib/client-validations';
import { useFormValidation } from '@/lib/useFormValidation';
import { UserPlus, Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import Loader from '@/components/loading/Loader';

const SignupPage = () => {
  const router = useRouter();
  const [formData, setFormData] = useState<RegisterFormData>({
    name: '',
    email: '',
    username: '',
    password: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { register: registerUser, error: authError } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { validate, getFieldError, setFieldTouched, hasError, clearErrors } =
    useFormValidation(registerSchema);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    clearErrors();

    if (!validate(formData)) {
      return;
    }

    setLoading(true);

    try {
      const successResponse = await registerUser({
        name: formData.name || undefined,
        email: formData.email,
        username: formData.username,
        password: formData.password,
      });

      if (!successResponse) {
        setError('Failed to create account');
        setLoading(false);
        return;
      }

      setLoading(false);
      setSuccess('Account created! Redirecting to sign in...');
      setTimeout(() => {
        router.push('/auth/signin?registered=1');
      }, 1500);
    } catch (submissionError) {
      setError(
        submissionError instanceof Error ? submissionError.message : 'Failed to create account'
      );
      setLoading(false);
    }
  };

  const handleChange =
    (field: keyof RegisterFormData) => (event: React.ChangeEvent<HTMLInputElement>) => {
      setFormData((prev) => ({ ...prev, [field]: event.target.value }));
      if (error) {
        setError(null);
      }
      if (success) {
        setSuccess(null);
      }
    };

  const handleBlur = (field: keyof RegisterFormData) => () => {
    setFieldTouched(field);
    validate(formData);
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg">
            <UserPlus className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900">Create your account</h1>
          <p className="mt-2 text-lg text-gray-600">Join us and start managing your account</p>
        </div>

        <div className="rounded-2xl bg-white p-8 shadow-2xl ring-1 ring-gray-200/50">
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-semibold text-gray-700" htmlFor="name">
                Full Name <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                id="name"
                type="text"
                value={formData.name || ''}
                onChange={handleChange('name')}
                onBlur={handleBlur('name')}
                className="mt-2 block w-full rounded-xl border border-gray-300 px-4 py-3.5 text-gray-900 placeholder-gray-400 shadow-sm transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                placeholder="John Doe"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700" htmlFor="email">
                Email Address <span className="text-red-500">*</span>
              </label>
              <input
                id="email"
                type="email"
                value={formData.email}
                onChange={handleChange('email')}
                onBlur={handleBlur('email')}
                className={`mt-2 block w-full rounded-xl border px-4 py-3.5 text-gray-900 placeholder-gray-400 shadow-sm transition-all focus:outline-none focus:ring-2 ${
                  hasError('email')
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                    : 'border-gray-300 focus:border-blue-500 focus:ring-blue-200'
                }`}
                placeholder="john@example.com"
                required
              />
              {getFieldError('email') && (
                <p className="mt-2 text-sm text-red-600">{getFieldError('email')}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700" htmlFor="username">
                Username <span className="text-red-500">*</span>
              </label>
              <input
                id="username"
                type="text"
                value={formData.username}
                onChange={handleChange('username')}
                onBlur={handleBlur('username')}
                className={`mt-2 block w-full rounded-xl border px-4 py-3.5 text-gray-900 placeholder-gray-400 shadow-sm transition-all focus:outline-none focus:ring-2 ${
                  hasError('username')
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                    : 'border-gray-300 focus:border-blue-500 focus:ring-blue-200'
                }`}
                placeholder="johndoe"
                required
              />
              {getFieldError('username') && (
                <p className="mt-2 text-sm text-red-600">{getFieldError('username')}</p>
              )}
              <p className="mt-1.5 text-xs text-gray-500">
                3-30 characters, letters, numbers, and underscores only
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700" htmlFor="password">
                Password <span className="text-red-500">*</span>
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
                  placeholder="••••••••"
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
              <p className="mt-1.5 text-xs text-gray-500">
                Minimum 8 characters, at least one letter and one number
              </p>
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-gray-700"
                htmlFor="confirmPassword"
              >
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <div className="mt-2 relative">
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={formData.confirmPassword}
                  onChange={handleChange('confirmPassword')}
                  onBlur={handleBlur('confirmPassword')}
                  className={`block w-full rounded-xl border px-4 py-3.5 pr-12 text-gray-900 placeholder-gray-400 shadow-sm transition-all focus:outline-none focus:ring-2 ${
                    hasError('confirmPassword')
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                      : 'border-gray-300 focus:border-blue-500 focus:ring-blue-200'
                  }`}
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
              {getFieldError('confirmPassword') && (
                <p className="mt-2 text-sm text-red-600">{getFieldError('confirmPassword')}</p>
              )}
            </div>

            {(error || authError) && (
              <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                <AlertCircle className="h-5 w-5 text-red-600" />
                <p className="text-sm font-medium text-red-800">{authError ?? error}</p>
              </div>
            )}

            {success && (
              <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <p className="text-sm font-medium text-green-800">{success}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-blue-500/30 transition-all hover:scale-[1.02] hover:shadow-xl hover:shadow-blue-500/40 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader size={20} className="!gap-0" />
                  Creating account...
                </span>
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-600">
            Already have an account?{' '}
            <Link href="/auth/signin" className="font-semibold text-blue-600 hover:text-blue-700">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SignupPage;
