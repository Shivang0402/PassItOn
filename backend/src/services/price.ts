// Keep the listing's current currency units. Require exact hundredths or whole units.
export function validAmount(amount: unknown): amount is number {
  return typeof amount === "number" && amount > 0 &&
    Number.isSafeInteger(Math.round(amount * 100)) && Math.round(amount * 100) / 100 === amount;
}
