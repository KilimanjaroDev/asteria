import { useEffect, useRef } from 'react'
import boots from '../img/clothes/boots.webp'
import { BackButton } from './BackButton'
import type { GarmentId } from './clothes'
import type { Ware } from './goods'
import { Coin } from './PlayerProgress'

/** The pictures of what is for sale. */
const PICTURES: Partial<Record<GarmentId, string>> = { boots }

type BuyDialogProps = {
  ware: Ware
  gold: number
  language: string
  labels: Record<GarmentId | 'buy' | 'price' | 'gold' | 'goldMissing' | 'goldHint' | 'back', string>
  onBuy: () => void
  onClose: () => void
}

/** One thing of the shop with its price: the player buys it, or sees how much gold is missing. */
export function BuyDialog({ ware, gold, language, labels, onBuy, onClose }: BuyDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog?.open) dialog?.showModal()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="settings"
      aria-labelledby="buy-title"
      onClose={onClose}
      // The dialog itself is only touched outside its content.
      onClick={(event) => event.target === event.currentTarget && dialogRef.current?.close()}
    >
      <div className="settings__content buy">
        <h2 className="settings__title" id="buy-title" lang={language}>{labels[ware.id]}</h2>
        <img className="buy__picture" src={PICTURES[ware.id]} alt="" />
        <p className={`buy__price buy__price--${ware.isAffordable ? 'enough' : 'short'}`} aria-label={`${labels.price}: ${ware.price}`}>
          <Coin />
          <strong aria-hidden="true">{ware.price}</strong>
        </p>
        {ware.isAffordable ? (
          <button type="button" className="enter-button buy__button" onClick={onBuy}>
            <span className="button-flourish" aria-hidden="true">✦</span>
            <span>{labels.buy}</span>
            <span className="button-flourish" aria-hidden="true">✦</span>
          </button>
        ) : (
          <p className="buy__missing">
            <strong>{labels.goldMissing.replace('{n}', String(ware.price - gold))}</strong>
            <span>{labels.goldHint}</span>
          </p>
        )}
        <BackButton label={labels.back} onClick={() => dialogRef.current?.close()} />
      </div>
    </dialog>
  )
}
