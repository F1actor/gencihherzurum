import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

/**
 * Google reCAPTCHA v2 ("Ben robot değilim" onay kutusu) bileşeni.
 *
 * Kullanım:
 *   const recaptchaRef = useRef(null);
 *   <GoogleRecaptcha ref={recaptchaRef} onChange={setRecaptchaToken} />
 *   // Her gönderimden sonra (başarılı/başarısız) token tek kullanımlık olduğu için:
 *   recaptchaRef.current?.reset();
 */

export const RECAPTCHA_SITE_KEY = (import.meta.env.VITE_RECAPTCHA_SITE_KEY || '').trim();
export const RECAPTCHA_ENABLED = Boolean(RECAPTCHA_SITE_KEY);

let scriptPromise = null;

function loadRecaptchaScript() {
  if (window.grecaptcha?.render) return Promise.resolve(window.grecaptcha);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    window.__onGoogleRecaptchaLoad = () => resolve(window.grecaptcha);
    const script = document.createElement('script');
    script.src = 'https://www.google.com/recaptcha/api.js?onload=__onGoogleRecaptchaLoad&render=explicit&hl=tr';
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      scriptPromise = null;
      script.remove();
      reject(new Error('reCAPTCHA yüklenemedi'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

const GoogleRecaptcha = forwardRef(function GoogleRecaptcha({ onChange, style = {} }, ref) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const [loadError, setLoadError] = useState(false);

  onChangeRef.current = onChange;

  useImperativeHandle(ref, () => ({
    reset() {
      if (widgetIdRef.current !== null && window.grecaptcha?.reset) {
        window.grecaptcha.reset(widgetIdRef.current);
      }
      onChangeRef.current?.('');
    }
  }), []);

  useEffect(() => {
    const container = containerRef.current;
    if (!RECAPTCHA_ENABLED || !container) return undefined;
    let cancelled = false;

    loadRecaptchaScript()
      .then(grecaptcha => {
        if (cancelled || widgetIdRef.current !== null) return;
        // StrictMode / yeniden bağlanmada aynı element'e ikinci kez render edilmesini önlemek için iç element kullanılır
        const target = document.createElement('div');
        container.replaceChildren(target);
        widgetIdRef.current = grecaptcha.render(target, {
          sitekey: RECAPTCHA_SITE_KEY,
          callback: token => onChangeRef.current?.(token),
          'expired-callback': () => onChangeRef.current?.(''),
          'error-callback': () => onChangeRef.current?.('')
        });
      })
      .catch(() => { if (!cancelled) setLoadError(true); });

    return () => {
      cancelled = true;
      widgetIdRef.current = null;
      container.replaceChildren();
    };
  }, []);

  if (!RECAPTCHA_ENABLED) {
    if (import.meta.env.DEV) {
      return (
        <div style={{ padding: '10px 14px', background: '#fef3c7', border: '1px solid #f59e0b', borderRadius: 8, fontSize: 12, color: '#92400e', margin: '12px 0', ...style }}>
          ⚠️ <strong>reCAPTCHA kapalı:</strong> <code>VITE_RECAPTCHA_SITE_KEY</code> tanımlı değil (yalnızca geliştirmede görünür).
        </div>
      );
    }
    return null;
  }

  return (
    <div style={{ margin: '14px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', ...style }}>
      <div ref={containerRef} style={{ minHeight: 78 }} />
      {loadError && (
        <p role="alert" style={{ color: '#b91c1c', fontSize: 13, margin: '6px 0 0', textAlign: 'center' }}>
          Güvenlik doğrulaması yüklenemedi. Reklam engelleyiciyi kapatıp sayfayı yenileyin.
        </p>
      )}
    </div>
  );
});

export default GoogleRecaptcha;
