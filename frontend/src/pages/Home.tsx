import Navbar from '../components/Navbar'
import Hero from '../components/Hero'
import Servicios from '../components/Servicios'
import Portafolio from '../components/Portafolio'
import QuienesSomos from '../components/QuienesSomos'
import TrabajaConNosotros from '../components/TrabajaConNosotros'
import Contacto from '../components/Contacto'
import Laboratorio from '../components/Laboratorio'
import Footer from '../components/Footer'
import WhatsAppFloat from '../components/WhatsAppFloat'
import ChatAsistente from '../components/ChatAsistente'

/** Landing: navbar, secciones y footer. */
export default function Home() {
  return (
    <>
      <Navbar />
      <main id="contenido" tabIndex={-1}>
        <Hero />
        <Servicios />
        <Portafolio />
        <Laboratorio />
        <QuienesSomos />
        <TrabajaConNosotros />
        <Contacto />
      </main>
      <Footer />
      <ChatAsistente />
      <WhatsAppFloat />
    </>
  )
}
