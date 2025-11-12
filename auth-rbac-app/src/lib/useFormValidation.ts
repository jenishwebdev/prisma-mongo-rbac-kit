import { useState } from 'react';
import type { ZodSchema, ZodError } from 'zod';

interface ValidationErrors {
  [key: string]: string | undefined;
}

export function useFormValidation<T>(schema: ZodSchema<T>) {
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [touched, setTouched] = useState<Set<string>>(new Set());

  const validate = (data: unknown): boolean => {
    try {
      schema.parse(data);
      setErrors({});
      return true;
    } catch (error) {
      if (error && typeof error === 'object' && 'issues' in error) {
        const zodError = error as { issues: ZodError['issues'] };
        const fieldErrors: ValidationErrors = {};
        zodError.issues.forEach((err) => {
          const path = err.path.join('.');
          fieldErrors[path] = err.message;
        });
        setErrors(fieldErrors);
      }
      return false;
    }
  };

  const setFieldError = (fieldName: string, message: string | undefined) => {
    setErrors((prev) => ({
      ...prev,
      [fieldName]: message,
    }));
  };

  const setFieldTouched = (fieldName: string) => {
    setTouched((prev) => new Set(prev).add(fieldName));
  };

  const clearErrors = () => {
    setErrors({});
    setTouched(new Set());
  };

  const getFieldError = (fieldName: string): string | undefined => {
    return touched.has(fieldName) ? errors[fieldName] : undefined;
  };

  const hasError = (fieldName: string): boolean => {
    return Boolean(getFieldError(fieldName));
  };

  return {
    errors,
    touched,
    validate,
    setFieldError,
    setFieldTouched,
    clearErrors,
    getFieldError,
    hasError,
  };
}
