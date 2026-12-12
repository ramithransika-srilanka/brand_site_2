// Mock payments. Nothing is charged and card numbers are never stored: only
// the brand and the last four digits are kept on the order.
//
//   Card 4242 4242 4242 4242, any future expiry, any CVC -> approved
//   Card 4000 0000 0000 0002                              -> declined
//   Any other number that passes the Luhn check           -> approved
//   Cash on delivery                                      -> pending until delivered
//
// To go live, replace charge() with a real gateway (PayHere, Stripe, etc.)
// and keep the same return shape.
import { randomId } from "./identity.js";

export class PaymentError extends Error {
  constructor(message, field) {
    super(message);
    this.field = field;
  }
}

function luhn(num) {
  let sum = 0;
  for (let i = 0; i < num.length; i++) {
    let d = Number(num[num.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

function brandOf(num) {
  if (/^4/.test(num)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(num)) return "Mastercard";
  if (/^3[47]/.test(num)) return "Amex";
  return "Card";
}

export async function charge({ method, card, amount }) {
  if (method === "cod") {
    return { method: "cod", status: "pending", reference: randomId("cod_"), label: "Cash on delivery" };
  }
  if (method !== "card") throw new PaymentError("Choose a payment method.", "payment");

  const number = String(card?.number || "").replace(/\D/g, "");
  if (number.length < 13 || number.length > 19 || !luhn(number)) throw new PaymentError("Check your card number.", "cardNumber");

  const m = String(card?.expiry || "").match(/^\s*(\d{1,2})\s*\/\s*(\d{2}|\d{4})\s*$/);
  if (!m) throw new PaymentError("Enter the expiry as MM/YY.", "cardExpiry");
  const month = Number(m[1]);
  const year = Number(m[2].length === 2 ? "20" + m[2] : m[2]);
  const now = new Date();
  if (month < 1 || month > 12 || year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
    throw new PaymentError("This card has expired.", "cardExpiry");
  }
  if (!/^\d{3,4}$/.test(String(card?.cvc || ""))) throw new PaymentError("Enter the 3 or 4 digit security code.", "cardCvc");

  if (number === "4000000000000002") throw new PaymentError("Your card was declined. Try another card or cash on delivery.", "cardNumber");
  if (!(amount > 0)) throw new PaymentError("Nothing to charge.", "payment");

  const brand = brandOf(number);
  return { method: "card", status: "paid", reference: randomId("mockpay_"), label: `${brand} ending ${number.slice(-4)}`, brand, last4: number.slice(-4) };
}
