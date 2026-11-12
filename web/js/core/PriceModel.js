// Modelo de precios (PriceModel).
export const DEFAULT_SPREAD = 0.08;
export const MIN_FACTOR = 0.50;
export const MAX_FACTOR = 2.00;
export const MIN_PRICE = 0.01;

const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);

export const PriceModel = {
  DEFAULT_SPREAD,
  MIN_FACTOR,
  MAX_FACTOR,
  factor(stock, target) {
    const safeStock = Math.max(1, stock);
    const safeTarget = Math.max(1, target);
    return clamp(Math.sqrt(safeTarget / safeStock), MIN_FACTOR, MAX_FACTOR);
  },
  midPrice(basePrice, stock, target) {
    return Math.max(MIN_PRICE, basePrice * PriceModel.factor(stock, target));
  },
  buyPrice(basePrice, stock, target, spread) {
    return Math.max(MIN_PRICE, PriceModel.midPrice(basePrice, stock, target) * (1 + clamp(spread, 0, 0.5)));
  },
  sellPrice(basePrice, stock, target, spread) {
    return Math.max(MIN_PRICE, PriceModel.midPrice(basePrice, stock, target) * (1 - clamp(spread, 0, 0.5)));
  },
};
