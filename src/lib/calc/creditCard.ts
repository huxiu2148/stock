import type { CardCurrency, CreditCard, CreditCardStatement } from "@/types/database";

/** 外幣卡的幣別代碼，用於畫面標示 (台幣卡回傳 null，不用特別標)。 */
export function foreignCurrencyOf(card: CreditCard): CardCurrency | null {
  return card.currency === "TWD" ? null : card.currency;
}

/** 換算成台幣的帳單金額；外幣卡 (美金/日圓) 用當月輸入的約略匯率換算。 */
export function statementTwdAmount(
  card: CreditCard,
  statement: CreditCardStatement | undefined
): number {
  if (!statement) return 0;
  if (card.currency !== "TWD") {
    return statement.amount * (statement.exchange_rate ?? 0);
  }
  return statement.amount;
}

/** 某個月份、所有卡片帳單換算成台幣後的加總。 */
export function sumMonthTwd(
  cards: CreditCard[],
  statements: CreditCardStatement[],
  yearMonth: string
): number {
  const byCard = new Map(cards.map((c) => [c.id, c]));
  return statements
    .filter((s) => s.year_month === yearMonth)
    .reduce((sum, s) => {
      const card = byCard.get(s.card_id);
      return card ? sum + statementTwdAmount(card, s) : sum;
    }, 0);
}
