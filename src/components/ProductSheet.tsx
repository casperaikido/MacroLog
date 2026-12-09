import { useState } from 'react'
import { Sheet, ConfirmSheet } from './Sheet.tsx'
import { MacroSummary, MinorNutrients } from './MacroSummary.tsx'
import { Icon } from './Icon.tsx'
import { deleteProduct, toggleProductFavorite, ProductInUseError } from '../db/products.ts'
import type { Product } from '../db/types.ts'
import { sodiumFromSalt, fmtGrams } from '../lib/nutrition.ts'
import { t } from '../strings.ts'

/**
 * What a food is, and what can be done with it: log it, edit it, delete it,
 * favorite it. Opened by tapping a row in Foods.
 */
export function ProductSheet({
  product,
  onClose,
  onLog,
  onEdit,
}: {
  product: Product | null
  onClose: () => void
  onLog: (product: Product) => void
  onEdit: (product: Product) => void
}) {
  const [confirming, setConfirming] = useState(false)
  const [blockedBy, setBlockedBy] = useState<string[] | null>(null)

  if (!product) return null

  const remove = async () => {
    try {
      await deleteProduct(product.id)
      onClose()
    } catch (error) {
      if (error instanceof ProductInUseError) {
        setBlockedBy(error.meals.map((meal) => meal.name))
      }
    }
  }

  return (
    <>
      <Sheet
        open={!confirming && blockedBy === null}
        title={product.name}
        onClose={onClose}
        footer={
          <button type="button" className="btn btn--primary btn--block" onClick={() => onLog(product)}>
            {t.today.addFood}
          </button>
        }
      >
        <div className="stack">
          {product.brand || product.barcode ? (
            <div className="small dim">
              {product.brand}
              {product.brand && product.barcode ? ' · ' : ''}
              {product.barcode ? <span className="num">{product.barcode}</span> : null}
            </div>
          ) : null}

          <div className="card card--tight">
            <div className="card-title">{t.common.per100g}</div>
            <MacroSummary totals={product.per100g} />
            <div style={{ marginTop: 'var(--gap)' }}>
              <MinorNutrients totals={product.per100g} />
              <div className="small faint" style={{ marginTop: 4 }}>
                {t.common.sodium} <span className="num">{fmtGrams(sodiumFromSalt(product.per100g.salt))} g</span>
              </div>
            </div>
          </div>

          <div className="row">
            <button
              type="button"
              className="btn btn--small"
              onClick={() => void toggleProductFavorite(product.id)}
              aria-pressed={product.favorite}
            >
              <Icon name={product.favorite ? 'starFilled' : 'star'} size={17} />
              {t.common.favorite}
            </button>
            <button type="button" className="btn btn--small" onClick={() => onEdit(product)}>
              <Icon name="edit" size={17} />
              {t.common.edit}
            </button>
            <span className="spacer" />
            <button
              type="button"
              className="btn btn--small btn--danger"
              onClick={() => setConfirming(true)}
            >
              <Icon name="trash" size={17} />
              {t.common.delete}
            </button>
          </div>
        </div>
      </Sheet>

      <ConfirmSheet
        open={confirming}
        title={t.product.deleteConfirm(product.name)}
        message={t.product.deleteExplain}
        confirmLabel={t.common.delete}
        onConfirm={() => void remove()}
        onClose={() => setConfirming(false)}
      />

      <Sheet
        open={blockedBy !== null}
        title={t.product.inUseTitle}
        onClose={() => {
          setBlockedBy(null)
          onClose()
        }}
        footer={
          <button type="button" className="btn btn--block" onClick={() => {
            setBlockedBy(null)
            onClose()
          }}>
            {t.common.close}
          </button>
        }
      >
        <p className="dim" style={{ margin: 0 }}>
          {t.product.inUseExplain(
            (blockedBy ?? []).map((name) => `"${name}"`).join(', '),
          )}
        </p>
      </Sheet>
    </>
  )
}
