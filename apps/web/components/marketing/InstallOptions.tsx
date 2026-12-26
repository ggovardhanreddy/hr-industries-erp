'use client';

import { useEffect, useState } from 'react';

type Platform = 'android' | 'ios' | 'desktop';

// Published store / TestFlight / signed-APK links. Leave empty until a real, verified link exists:
// nothing here is guessed, and an empty value means "not available yet" is shown instead of a link.
const ANDROID_APK_URL = '';
const PLAY_STORE_URL = '';
const APP_STORE_URL = '';
const TESTFLIGHT_URL = '';

function detect(): Platform {
  const ua = navigator.userAgent;
  const iPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/i.test(ua) || iPadOS) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

export function InstallOptions() {
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [prompt, setPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setPlatform(detect());
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e); };
    const onInstalled = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  if (!platform) return <p className="text-sm text-gray-400">Checking your device…</p>;

  const card = 'rounded-xl border border-gray-200 p-5 mb-4 bg-white';
  const btn = 'inline-block px-4 py-2 rounded-lg bg-[#176B4A] text-white text-sm font-medium hover:bg-green-800';
  const link = (href: string, label: string) => (<a href={href} className={btn} rel="noopener noreferrer">{label}</a>);

  return (
    <div>
      {installed && <p className="mb-4 text-sm text-green-700">Installed. Open HR INDUSTRIES from your home screen or app list.</p>}

      {platform === 'android' && (
        <div className={card}>
          <h2 className="font-semibold mb-2">Android</h2>
          {PLAY_STORE_URL ? link(PLAY_STORE_URL, 'Get it on Google Play')
            : ANDROID_APK_URL ? link(ANDROID_APK_URL, 'Download the Android app (APK)')
            : <p className="text-sm text-gray-600 mb-3">The Android app has not been published yet.</p>}
          {prompt && <div className="mt-3"><button className={btn} onClick={async () => { prompt.prompt(); await prompt.userChoice; setPrompt(null); }}>Install web app on this phone</button></div>}
          {!prompt && <p className="text-sm text-gray-600 mt-3">Meanwhile, open the browser menu and choose "Install app" or "Add to Home screen".</p>}
        </div>
      )}

      {platform === 'ios' && (
        <div className={card}>
          <h2 className="font-semibold mb-2">iPhone and iPad</h2>
          {APP_STORE_URL ? link(APP_STORE_URL, 'Download on the App Store')
            : TESTFLIGHT_URL ? link(TESTFLIGHT_URL, 'Join the TestFlight beta')
            : <p className="text-sm text-gray-600 mb-3">The iOS app has not been published yet.</p>}
          <p className="text-sm text-gray-600 mt-3">To install the web app: open this site in Safari, tap the Share button, then "Add to Home Screen".</p>
        </div>
      )}

      {platform === 'desktop' && (
        <div className={card}>
          <h2 className="font-semibold mb-2">Computer</h2>
          <p className="text-sm text-gray-600 mb-3">Use HR INDUSTRIES in your browser, or install it as an app window.</p>
          <div className="flex gap-3 flex-wrap">
            <a href="/dashboard" className={btn}>Open the web app</a>
            {prompt && <button className={btn} onClick={async () => { prompt.prompt(); await prompt.userChoice; setPrompt(null); }}>Install as app</button>}
          </div>
          <p className="text-sm text-gray-500 mt-4">On your phone, open this page ({typeof window !== 'undefined' ? window.location.host : ''}/install) to see the option for your device.</p>
        </div>
      )}
    </div>
  );
}
