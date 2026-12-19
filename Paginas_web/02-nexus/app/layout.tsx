import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {title:'Hernán Castelli | NEXUS',description:'Laboratorio digital de Hernán Castelli, estudiante de ingeniería electrónica.'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="es"><body>{children}</body></html>}
