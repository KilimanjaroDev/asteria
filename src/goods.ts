import { GARMENT_IDS, type GarmentId } from './clothes'

/** What the merchant sells, and for how much gold. The boots cost what a new player has once they are dressed. */
export const PRICES: Partial<Record<GarmentId, number>> = { boots: 120 }

/** What the player has from the start: everything that is not for sale. */
export const START_OWNED: readonly GarmentId[] = GARMENT_IDS.filter((id) => PRICES[id] === undefined)

/** A thing that lies in the shop. */
export type Ware = { id: GarmentId; price: number; isAffordable: boolean }

/** What there is left to buy, in the order of the cells. */
export function waresFor(garments: readonly GarmentId[], owned: readonly GarmentId[], gold: number): Ware[] {
  return garments.flatMap((id) => {
    const price = PRICES[id]
    return price === undefined || owned.includes(id) ? [] : [{ id, price, isAffordable: gold >= price }]
  })
}
