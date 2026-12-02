import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Configuración de la app Android (Capacitor 8).
 *
 * - webDir: la carpeta que genera `npm run build`; `npx cap sync android` la copia.
 * - androidScheme: 'https' hace que el WebView sirva la app desde
 *   https://localhost, igual que en producción (localStorage estable, sin
 *   contenido mixto raro).
 * - allowMixedContent: permite que esa página https llame a la API http del
 *   backend en desarrollo (10.0.2.2, IP de la LAN o adb reverse).
 */
const config: CapacitorConfig = {
  appId: 'bo.dnc.sucre',
  appName: 'DNC',
  webDir: 'dist',
  android: {
    backgroundColor: '#050813',
    allowMixedContent: true,
  },
  server: {
    androidScheme: 'https',
  },
}

export default config
