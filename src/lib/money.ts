/** A US-dollar amount in cents, as "$1,234" or "$1,234.50". */
export const usd = (minor: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: minor % 100 ? 2 : 0 }).format(minor / 100);
