import { Capacitor } from '@capacitor/core'
import { WebviewPrint } from 'capacitor-webview-print'

/**
 * Imprime la factura abierta en el diálogo.
 *
 * En el WebView de Android `window.print()` no hace nada, así que uso el plugin
 * nativo, que abre el diálogo de impresión del sistema (con opción de guardar en
 * PDF). En el navegador de escritorio sigo usando la impresión web de siempre.
 */
export async function imprimirFactura(nombreArchivo: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await WebviewPrint.print({ name: nombreArchivo })
      return
    } catch (error) {
      console.error('No se pudo abrir la impresión nativa', error)
    }
  }
  window.print()
}
