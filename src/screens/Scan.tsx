import { useState } from 'react'
import { BarcodeScanner } from '../components/BarcodeScanner.tsx'
import { GramsSheet } from '../components/GramsSheet.tsx'
import { ProductFormSheet } from '../components/ProductFormSheet.tsx'
import { useSelectedDate } from '../state/selectedDate.tsx'
import { findByBarcode } from '../db/products.ts'
import { logProduct } from '../db/diary.ts'
import type { Product } from '../db/types.ts'
import { emptyNutrients } from '../lib/nutrition.ts'
import { formatDateHeader } from '../lib/dates.ts'
import { t } from '../strings.ts'

/**
 * Scan a barcode, then log what it is.
 *
 * A code already saved goes straight to the amount. A code that is new opens
 * the product form with the barcode filled in, and carries on to the amount
 * once it is saved, so one scan is one pass through the screen either way.
 */
export function Scan() {
  const { date } = useSelectedDate()
  const [found, setFound] = useState<Product | null>(null)
  const [unknownBarcode, setUnknownBarcode] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleCode = async (code: string) => {
    if (busy || found || unknownBarcode) return
    setBusy(true)
    try {
      const product = await findByBarcode(code)
      if (product) setFound(product)
      else setUnknownBarcode(code)
    } finally {
      setBusy(false)
    }
  }

  const log = async (grams: number) => {
    if (!found) return
    await logProduct(found, grams, date)
    setFound(null)
  }

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>{t.scan.title}</h1>
        <span className="small faint">{formatDateHeader(date)}</span>
      </header>

      <BarcodeScanner onDetected={(code) => void handleCode(code)} autoStart />

      <GramsSheet
        open={found !== null}
        name={found?.name ?? ''}
        per100g={found?.per100g ?? emptyNutrients()}
        initialGrams={found?.defaultGrams ?? 100}
        confirmLabel={t.grams.addToDiary}
        note={t.grams.forDate(formatDateHeader(date))}
        onConfirm={(grams) => void log(grams)}
        onClose={() => setFound(null)}
      />

      <ProductFormSheet
        open={unknownBarcode !== null}
        barcode={unknownBarcode ?? undefined}
        onClose={() => setUnknownBarcode(null)}
        // Saving a new food carries straight on to "how much?", which is the
        // thing the scan was for.
        onSaved={(product) => setFound(product)}
      />
    </div>
  )
}
