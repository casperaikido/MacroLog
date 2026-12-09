import { BarcodeDetector, setZXingModuleOverrides, prepareZXingModule } from 'barcode-detector/pure'
// Vite emits this WASM as an ordinary build asset, which the service worker
// then precaches: the scanner has to work in airplane mode, so nothing may be
// fetched from a CDN at runtime.
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

setZXingModuleOverrides({
  locateFile: (path: string, prefix: string) =>
    path.endsWith('.wasm') ? wasmUrl : prefix + path,
})

/** The only formats on food packaging worth looking for. */
export const BARCODE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const

let detector: BarcodeDetector | null = null

/**
 * iOS Safari has no BarcodeDetector of its own, so this is always the
 * zxing-wasm ponyfill. One instance is enough and reuses the loaded module.
 */
export function getDetector(): BarcodeDetector {
  detector ??= new BarcodeDetector({ formats: [...BARCODE_FORMATS] })
  return detector
}

/**
 * Starts loading the WASM before the camera is asked for, so the first scan
 * does not wait on a megabyte of decoder.
 */
export function warmUpDetector(): void {
  try {
    prepareZXingModule({ fireImmediately: true })
  } catch {
    // Warming up is an optimisation; detection still works without it.
  }
}

/** UPC-A codes come off the wire as 12 digits; EU products are 13 with a leading 0. */
export function normaliseScan(raw: string): string {
  return raw.trim()
}
