import crypto from "node:crypto";
import { wompiKeys } from "../cv-studio/service/config.js";
import { ORDER_PREFIX, settleOrder, type OrderOutcome } from "../cv-studio/service/store.js";
import { verifyWompiChecksum, type WompiSignedEvent } from "./wompi-signature.js";

// Pago del pase de CV: un solo cobro, sin renovación. Usa el mismo aviso de
// Wompi que los planes, pero su referencia lo separa: nunca toca el plan de
// la cuenta, y un aviso de un plan nunca entrega un pase.

export function integritySignature(reference: string, amountInCents: number, currency: string, secret: string): string {
  return crypto.createHash("sha256").update(`${reference}${amountInCents}${currency}${secret}`).digest("hex");
}

interface Transaction {
  id?: unknown;
  status?: unknown;
  reference?: unknown;
  amount_in_cents?: unknown;
  currency?: unknown;
}
const transactionOf = (event: unknown): Transaction | undefined => (event as { data?: { transaction?: Transaction } } | null)?.data?.transaction;

/** Lo que Wompi firma tiene que incluir lo que decide la entrega. */
const SIGNED = ["transaction.id", "transaction.status", "transaction.amount_in_cents"];

export async function handleCvPassEvent(event: unknown): Promise<{ verified: false } | { verified: true; outcome: OrderOutcome }> {
  const keys = wompiKeys();
  const signed = event as WompiSignedEvent & { environment?: unknown };
  const names = signed.signature?.properties;
  if (!keys || !verifyWompiChecksum(signed, keys.eventsSecret) || !Array.isArray(names) || !SIGNED.every((s) => names.includes(s))) return { verified: false };
  // Un aviso del modo de prueba nunca vale en producción, ni al revés.
  if (signed.environment !== undefined && signed.environment !== (keys.test ? "test" : "prod")) return { verified: false };
  const t = transactionOf(event)!;
  const outcome = await settleOrder({ reference: String(t.reference), providerId: String(t.id), status: String(t.status), amountInCents: t.amount_in_cents, currency: t.currency ?? "COP" });
  if (outcome === "amount_mismatch") console.warn("[cv-pass] El monto aprobado no es el cobrado: no se entrega nada.");
  return { verified: true, outcome };
}
