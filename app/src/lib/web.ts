/**
 * Utilidades só da versão web (o app instalado pela tela de início ou aberto no navegador).
 * No app nativo, tudo aqui devolve valores neutros.
 */
import { Platform } from 'react-native';

const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';

/** Aberto pelo ícone instalado (tela cheia, sem barra do navegador)? */
export function isInstalledWebApp(): boolean {
  if (!isWeb) return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export type Device = 'ios' | 'android' | 'desktop';

export function detectDevice(): Device {
  if (!isWeb) return 'desktop';
  const ua = navigator.userAgent;
  // iPad moderno se apresenta como Mac, mas tem tela de toque
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

/** No iPhone, só o Safari tem "Adicionar à Tela de Início". */
export function isIosSafari(): boolean {
  if (!isWeb) return false;
  const ua = navigator.userAgent;
  return detectDevice() === 'ios' && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Instagram|FBAN|FBAV|WhatsApp/.test(ua);
}

/* ── Instalação com um toque (Chrome/Android) ─────────────────────────────
 * O Chrome dispara "beforeinstallprompt" logo que a página carrega; guardamos
 * o evento pra mostrar nosso próprio botão "Instalar app".
 */
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (isWeb) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as InstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    listeners.forEach((l) => l());
  });
}

export const installPrompt = {
  available: () => deferredPrompt !== null,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  async show(): Promise<boolean> {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    deferredPrompt = null;
    listeners.forEach((l) => l());
    return outcome === 'accepted';
  },
};

/** Lembra se a pessoa preferiu usar no navegador mesmo. */
export const landingPreference = {
  dismissed: () => isWeb && window.localStorage.getItem('filmatch:landing-dismissed') === '1',
  dismiss: () => isWeb && window.localStorage.setItem('filmatch:landing-dismissed', '1'),
};
