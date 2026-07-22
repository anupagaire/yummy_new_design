// hooks/useCaptcha.ts
'use client';

import { useState, useCallback } from 'react';
import { getCaptchaToken, clearCaptchaSession } from '@/services/captchaService';

export function useCaptcha() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const acquireToken = useCallback(async (): Promise<string | null> => {
    setLoading(true);
    setError(null);
    try {
      const token = await getCaptchaToken();
      return token;
    } catch (err: any) {
      setError(err.message || 'Failed to get captcha token');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Call this after a 403 "captcha expired/invalid" response, then call
  // acquireToken() again to force a fresh solve instead of reusing a dead token.
  const resetToken = useCallback(() => {
    clearCaptchaSession();
  }, []);

  return { acquireToken, resetToken, loading, error };
}