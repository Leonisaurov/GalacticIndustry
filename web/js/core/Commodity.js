// Minerales comerciables (Commodity del juego).
const HIELO = Object.freeze({ name: "HIELO", displayName: "Hielo", massPerUnit: 0.80, basePrice: 1.5, use: "O2 y combustible" });
const SILICATO = Object.freeze({ name: "SILICATO", displayName: "Silicato", massPerUnit: 1.00, basePrice: 2.0, use: "Construccion" });
const HIERRO = Object.freeze({ name: "HIERRO", displayName: "Hierro", massPerUnit: 1.20, basePrice: 3.0, use: "Reparacion" });
const COBRE = Object.freeze({ name: "COBRE", displayName: "Cobre", massPerUnit: 1.50, basePrice: 5.0, use: "Electronica" });
const TITANIO = Object.freeze({ name: "TITANIO", displayName: "Titanio", massPerUnit: 1.80, basePrice: 12.0, use: "Mejoras" });
const ORO = Object.freeze({ name: "ORO", displayName: "Oro", massPerUnit: 2.50, basePrice: 30.0, use: "Comercio de alto valor" });

export const COMMODITIES = Object.freeze([HIELO, SILICATO, HIERRO, COBRE, TITANIO, ORO]);

export const COMMODITY = Object.freeze({
  HIELO, SILICATO, HIERRO, COBRE, TITANIO, ORO,
  byDisplayName(name) {
    if (name == null) return null;
    for (const c of COMMODITIES) {
      if (c.displayName.toLowerCase() === String(name).toLowerCase()
          || c.name.toLowerCase() === String(name).toLowerCase()) {
        return c;
      }
    }
    return null;
  },
});
