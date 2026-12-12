import Link from "next/link";
import type {Metadata} from "next";

export const metadata:Metadata={title:"Página no encontrada",robots:{index:false,follow:false}};
export default function NotFound(){
 return <main className="shell legal-page" aria-labelledby="not-found-title">
  <p className="kicker">VIAGELATO · ERROR 404</p>
  <h1 id="not-found-title">No encontramos esta página</h1>
  <p>Es posible que la dirección haya cambiado. Volvé a la tienda o consultá nuestro catálogo.</p>
  <div className="hero-cta">
   <Link className="primary-action" href="/">Volver al inicio</Link>
   <Link className="secondary-action" href="/catalogo">Ver catálogo</Link>
  </div>
 </main>;
}
