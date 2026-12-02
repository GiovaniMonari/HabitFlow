import { api } from './api';

function base64UrlToUint8Array(value: string) {
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  return Uint8Array.from([...raw].map(char => char.charCodeAt(0)));
}

export async function enablePushNotifications() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    throw new Error('Este navegador não oferece suporte a notificações push.');
  }

  const isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as any).standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (isIOS && !isStandalone) {
    throw new Error('No iPhone, primeiro adicione o HabitFlow à Tela de Início e abra o aplicativo por lá.');
  }

  const permission = Notification.permission === 'granted'
    ? 'granted'
    : await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Permissão de notificações não concedida. Verifique os ajustes do navegador.');
  }

  const config = await api<{ publicKey: string | null; enabled: boolean }>('/notifications/public-key');
  if (!config.enabled || !config.publicKey) {
    throw new Error('O serviço de notificações ainda não está configurado no servidor.');
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToUint8Array(config.publicKey),
    });
  }

  await api('/notifications/subscribe', {
    method: 'POST',
    body: JSON.stringify(subscription.toJSON()),
  });
  return subscription;
}