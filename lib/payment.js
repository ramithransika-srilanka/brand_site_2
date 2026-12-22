// Mock payments. This is a prototype: no card details are asked for and nothing
// is charged. Pressing Pay at checkout is the payment.
//
//   Card             -> paid as soon as the order is placed
//   Cash on delivery -> pending until delivered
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

export async function charge({ method, amount }) {
  if (method === "cod") {
    return { method: "cod", status: "pending", reference: randomId("cod_"), label: "Cash on delivery" };
  }
  if (method !== "card") throw new PaymentError("Choose a payment method.", "payment");
  if (!(amount > 0)) throw new PaymentError("Nothing to charge.", "payment");
  return { method: "card", status: "paid", reference: randomId("mockpay_"), label: "Card (demo)" };
}
