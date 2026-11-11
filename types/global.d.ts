export {};

declare global {
  interface Window {
    grecaptcha: Grecaptcha;

    turnstile: {
      /** Explicitly render a widget into `container` (visible by default). */
      render(
        container: HTMLElement,
        opts: {
          sitekey: string;
          callback(token: string): void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
          theme?: 'light' | 'dark' | 'auto';
          size?: 'normal' | 'compact' | 'flexible';
          appearance?: 'always' | 'execute' | 'interaction-only';
        }
      ): string;
      remove(widgetId: string): void;
      reset(widgetId: string): void;
    };
  }
}