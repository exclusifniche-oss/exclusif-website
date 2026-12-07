export type VatLine = {
  amount: number;
  vatExempted?: boolean;
};

export type VatSummary = {
  subtotal: number;
  discount: number;
  vat: number;
  total: number;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

export const summarizeVat = (
  lines: VatLine[],
  {
    vatPercentage,
    pricesIncludeVat,
  }: { vatPercentage: number; pricesIncludeVat: boolean },
  discount = 0,
): VatSummary => {
  const subtotal = round2(lines.reduce((sum, line) => sum + line.amount, 0));
  let discountLeft = discount;

  const vat = round2(
    lines.reduce((sum, line, index) => {
      const isLast = index === lines.length - 1;
      const lineDiscount =
        isLast || subtotal <= 0
          ? discountLeft
          : round2((discount * line.amount) / subtotal);
      discountLeft -= lineDiscount;

      if (line.vatExempted || vatPercentage <= 0) return sum;
      const taxable = Math.max(0, line.amount - lineDiscount);
      return (
        sum +
        round2(
          pricesIncludeVat
            ? (taxable * vatPercentage) / (100 + vatPercentage)
            : (taxable * vatPercentage) / 100,
        )
      );
    }, 0),
  );

  const afterDiscount = round2(subtotal - discount);

  return {
    subtotal,
    discount: round2(discount),
    vat,
    total: pricesIncludeVat ? afterDiscount : round2(afterDiscount + vat),
  };
};
