import { api } from './api';

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch {
    return null;
  }
}

export async function requestBrowserNotifications(): Promise<NotificationPermission> {
  if (!('Notification' in window)) return 'denied';
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    await api.registerWebPush(`web-${navigator.userAgent.slice(0, 40)}`, { granted: true }).catch(() => {});
  }
  return perm;
}

export async function showIncomingEmailNotification(title: string, body: string, otpCode?: string | null) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => null);
  const displayTitle = otpCode ? `OTP ${otpCode} — ${title}` : title;
  if (reg && 'showNotification' in reg) {
    await reg.showNotification(displayTitle, {
      body,
      icon: '/icon.svg',
      badge: '/icon.svg',
      tag: otpCode ? `otp-${otpCode}` : 'my-mail-inbox',
    });
  } else {
    new Notification(displayTitle, { body, icon: '/icon.svg' });
  }
}
