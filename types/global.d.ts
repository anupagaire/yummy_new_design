export {};

declare global {
  interface Window {
    grecaptcha: Grecaptcha;

    turnstile: {
      render(
        container: HTMLElement,
        opts: {
          sitekey: string;
          callback(token: string): void;
        }
      ): void;
    };
  }
}