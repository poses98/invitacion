'use client'
export default function Fallo({ reset }: { reset: () => void }) {
  return <main className="puerta"><div><h1>Algo ha fallado</h1><p>No es cosa tuya. Prueba otra vez en un momento.</p><button type="button" className="placa" onClick={reset}><span>Probar otra vez</span></button></div></main>
}
