import { CONTACT_EMAIL } from "../../lib/contact.js";
import { Dialog } from "./Sheet.js";

// Este aviso vive con la función: si el CV adaptado está apagado, no se
// anuncia un tratamiento de datos que no existe. Si cambia lo que se hace con
// el CV, cambia también CONSENT_VERSION.

/** Aviso de privacidad del CV adaptado. */
export function PrivacyNote({ hours, onClose }: { hours: number; onClose: () => void }) {
  const parts: [string, string][] = [
    ["Para qué lo usamos", "Solo para adaptar tu CV a la vacante que elegiste y dejártelo descargar. No lo vendemos, no lo usamos para publicidad y no se lo enviamos a ninguna empresa."],
    ["Quién lo lee", "Un programa de BuscoTrabajo y un proveedor de inteligencia artificial (Alibaba Cloud, modelo Qwen, en Estados Unidos). Al proveedor no le enviamos tu nombre, teléfono, correo, enlaces ni referencias. También retiramos el documento, la dirección, la edad y el estado civil cuando los reconocemos. Tu experiencia y tus estudios sí se envían: sin eso no se puede adaptar."],
    ["Cuánto tiempo lo guardamos", `Hasta ${hours} horas, cifrado, para que puedas volver a abrirlo desde este navegador. Después se borra solo. Con «Borrar ahora» lo quitamos en ese momento.`],
    ["Qué queda después", "Una marca sin tu nombre para contar cuántos CV llevas, la fecha en que aceptaste este aviso y, si pagas, el estado del pago. El texto de tu CV no queda. Los datos de la tarjeta los recibe Wompi; BuscoTrabajo no los ve."],
    ["Lo decides tú", `Adaptar tu CV es opcional. Puedes pedir que te digamos qué datos tuyos tenemos, corregirlos, borrarlos o retirar tu permiso escribiendo a ${CONTACT_EMAIL}. También puedes quejarte ante la Superintendencia de Industria y Comercio.`]
  ];
  return (
    <Dialog label="Cómo cuidamos tus datos" onClose={onClose}>
      <dl className="space-y-4">
        {parts.map(([title, text]) => (
          <div key={title}>
            <dt className="text-[15px] font-bold">{title}</dt>
            <dd className="mt-0.5 text-[15px] leading-relaxed text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
      <a href="/legal/privacidad" className="mt-5 inline-flex min-h-11 items-center text-[14px] font-semibold underline underline-offset-4">Política de privacidad de todo el sitio</a>
    </Dialog>
  );
}
