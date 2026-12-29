import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'bg.dumapodduma.app',   // смени с твоя идентификатор преди публикуване
  appName: 'Дума по дума',
  webDir: 'dist/dumapodduma/browser',
  backgroundColor: '#04203F',
  ios: { contentInset: 'never' },
};
export default config;
