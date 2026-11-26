export function deliveryAreaKey(shipping) {
  return JSON.stringify(
    [shipping.shippingCountry, shipping.shippingRegion, shipping.shippingCity]
      .map((value) =>
        String(value || "")
          .normalize("NFKC")
          .trim()
          .replace(/\s+/g, " ")
          .toLowerCase(),
      )
      .concat([
        shipping.shippingLatitude ?? null,
        shipping.shippingLongitude ?? null,
      ]),
  );
}
function minorUnits(value) {
  const [a, b = ""] = String(value || "0").split(".");
  return BigInt(a) * 100n + BigInt(b.padEnd(2, "0"));
}
function amount(value) {
  return `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
}
export function deliverySelectionSummary(quote, selections) {
  const groups = quote?.delivery?.groups || [];
  const complete = Boolean(
    quote?.id &&
    quote.available &&
    groups.length &&
    groups.every((group) =>
      group.options.some(
        (option) => option.optionId === selections[group.sellerId],
      ),
    ),
  );
  const shipping = groups.reduce((sum, group) => {
    const option = group.options.find(
      (option) => option.optionId === selections[group.sellerId],
    );
    return sum + (option ? minorUnits(option.fee) : 0n);
  }, 0n);
  return {
    complete,
    shippingTotal: amount(shipping),
    total: amount(minorUnits(quote?.subtotal) + shipping),
  };
}
