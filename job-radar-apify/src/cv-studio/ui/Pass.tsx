import { useState } from "react";
import { CONTACT_EMAIL } from "../../lib/contact.js";
import { Loader2 } from "lucide-react";
import { api, ApiError, type Home } from "./api.js";
import { field, Notice, primary, quiet, secondary } from "./Sheet.js";

export const pesos = (cents: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(cents / 100);

/** Un pago, sin renovación. El precio siempre viene del servidor. */
export function PassOffer({ home, onBalance }: { home: Home; onBalance: (b: Home["balance"]) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const offer = home.offer;
  const mail = offer?.terms.support || CONTACT_EMAIL;
  const pay = async () => {
    setBusy(true);
    setError("");
    try {
      const o = await api.checkout();
      const back = `${location.origin}/adaptar-cv?pago=${encodeURIComponent(o.reference)}`;
      const query = [["public-key", o.publicKey], ["currency", o.currency], ["amount-in-cents", String(o.amountInCents)], ["reference", o.reference], ["signature:integrity", o.signature], ["redirect-url", back]];
      location.assign(`https://checkout.wompi.co/p/?${query.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`);
    } catch (e) {
      setError((e as ApiError).message);
      setBusy(false);
    }
  };
  const redeem = async () => {
    setBusy(true);
    setError("");
    try {
      onBalance((await api.redeem(code ?? "")).balance);
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      {offer ? (
        <>
          <p className="text-[15px] leading-snug text-muted-foreground">Cada vacante pide algo distinto. Con el pase adaptas tu CV a cada una.</p>
          <div className="mt-4 rounded-lg border-2 border-foreground bg-background p-4">
            <p className="font-heading text-[34px] font-bold leading-none tracking-tight">{pesos(offer.amountInCents)}</p>
            <p className="mt-2 text-[16px] font-semibold">{offer.runs} CV adaptados durante {offer.days} días</p>
            <p className="mt-1 text-[14px] text-muted-foreground">Pagas una sola vez. No se renueva ni guardamos tu tarjeta.</p>
            <p className="mt-1 text-[14px] text-muted-foreground">No te descontamos los cambios que le hagas a un CV, ni las vacantes que no encajan contigo.</p>
          </div>
          <button type="button" disabled={busy} onClick={() => void pay()} className={`${primary} mt-4 w-full`}>{busy && code === null ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : null}Pagar con Wompi</button>
          <p className="mt-2.5 text-center text-[13px] text-muted-foreground">{offer.test ? "Modo de prueba: no se cobra dinero real." : offer.terms.methods.length ? `Puedes pagar con ${new Intl.ListFormat("es", { type: "disjunction" }).format(offer.terms.methods)}, en la página segura de Wompi.` : "Los medios de pago los ves en la página segura de Wompi, antes de pagar."}</p>
          <dl className="mt-4 space-y-2.5 border-t border-border pt-3 text-[14px] leading-snug">
            {[
              ["Tus CV", `Cada CV adaptado se borra automáticamente a las ${home.hours} horas, por tu privacidad. Descárgalo apenas esté. El pase sigue.`],
              ["Si cambias o pierdes el celular", "Escribe en el nuevo la referencia de tu pago y el pase vuelve. Está en el recibo de Wompi y en «Tu pase». No necesitas cuenta."],
              ["Si algo falla con el pago", <>Escríbenos a <a href={`mailto:${mail}`} className="font-semibold underline underline-offset-2">{mail}</a> con esa referencia. {offer.terms.refund}</>],
              ...(offer.terms.seller ? [["Quién vende", offer.terms.seller]] : [])
            ].map(([title, text], i) => <div key={i}><dt className="font-bold">{title}</dt><dd className="text-muted-foreground">{text}</dd></div>)}
          </dl>
        </>
      ) : <p className="text-[15px] leading-snug">Por ahora no estamos vendiendo pases. Puedes seguir descargando los CV que ya hiciste.</p>}
      {error && <Notice>{error}</Notice>}
      {code === null ? (
        <button type="button" onClick={() => setCode("")} className={`${quiet} mt-2`}>Ya tengo un pase</button>
      ) : (
        <form className="mt-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void redeem(); }}>
          <label className="min-w-0 flex-1"><span className="mb-1 block text-[14px] font-semibold">Código o referencia de tu pago</span><input autoFocus value={code} onChange={(e) => setCode(e.target.value)} placeholder="cvpase_…" autoComplete="off" autoCapitalize="none" spellCheck={false} className={`${field} font-mono`} /></label>
          <button disabled={busy || code.length < 16} className={secondary}>Usar</button>
        </form>
      )}
    </div>
  );
}

/** Lo que queda, y cómo llevarse el pase a otro equipo. */
export function MyPass({ balance }: { balance: Home["balance"] }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const pass = balance.pass!;
  return (
    <div>
      <p className="text-[16px] font-semibold">Te quedan {pass.left} de {pass.total} CV</p>
      <p className="mt-1 text-[14px] text-muted-foreground">Vence el {new Date(pass.expiresAt).toLocaleDateString("es-CO", { day: "numeric", month: "long" })}. No se renueva solo.</p>
      <div className="mt-4 border-t border-border pt-3 text-[14px] leading-snug">
        <p className="font-bold">Guarda la referencia de tu pago</p>
        <p className="mt-1 select-all break-all font-mono text-[13px]">{pass.reference}</p>
        <p className="mt-1 text-muted-foreground">Si pierdes el celular, con ella recuperas el pase en otro. No la compartas: quien la tenga puede llevárselo.</p>
      </div>
      {code ? (
        <div className="mt-4 rounded-lg border-2 border-foreground bg-background p-4">
          <p className="select-all font-mono text-[20px] font-semibold tracking-wide">{code.match(/.{1,4}/g)?.join(" ")}</p>
          <p className="mt-2 text-[14px] text-muted-foreground">Escríbelo en el otro equipo. Sirve una sola vez y pasa el pase allá.</p>
        </div>
      ) : <button type="button" className={`${secondary} mt-4 w-full`} onClick={() => void api.code().then((c) => setCode(c.code)).catch((e: ApiError) => setError(e.message))}>Pasarlo a otro celular o computador</button>}
      {error && <Notice>{error}</Notice>}
    </div>
  );
}
