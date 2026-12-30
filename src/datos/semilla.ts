/* Todo lo que sale en la demo. Es inventado: personas, local, fecha y noticias. */
import type { Cena, Evento, Invitado, Prensa } from './contrato'

/** El primer sábado que caiga a tres semanas o más, a las 19:30: la demo nunca caduca. */
function sabado(ahora: Date) {
  const d = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate() + 21, 18, 30))
  d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7))
  const h = Number(new Intl.DateTimeFormat('es-ES', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Madrid' }).format(d))
  d.setUTCHours(d.getUTCHours() + 19 - h)
  return d.toISOString()
}

export const eventoDemo = (ahora: Date): Evento => ({
  nombre: 'Alex', edad: 30, mensaje: 'Hola, estáis invitados a celebrar mis treinta conmigo.', que: 'Merienda',
  sitio: 'El Caldero de Plata', calle: 'Callejón de las Escobas, 30', ciudad: 'Salamanca', cuando: sabado(ahora), zona: 'Europe/Madrid', lugar: [40.9593, -5.6663],
  secreto: { texto: 'Tu premio es un secreto: así me dibujé a los cuatro años. No se lo enseñes a nadie.', medio: { tipo: 'foto', id: 'demo-retrato', an: 560, al: 700 } },
})

export const PRENSA_DEMO: Prensa = {
  cabecera: 'El Búho Nocturno', faldon: ['Salamanca', 'Edición de noche', 'Núm. 30'],
  noticias: [
    { id: 'tarta', entrada: '', titular: 'Alex cumple 30 y deja sin velas a todo el barrio', medio: { tipo: 'foto', id: 'demo-tarta', an: 900, al: 720 }, pie: 'La tarta, minutos antes de que saltara la alarma de humo.', recuadro: false,
      texto: 'Las tiendas amanecieron con las estanterías vacías. «Vino, pidió treinta y se fue silbando», cuenta un tendero que prefiere no dar su nombre. El cuerpo de bomberos ha confirmado su asistencia, aunque asegura que irá solo por la tarta. Se ruega a los invitados que cojan aire desde el jueves.' },
    { id: 'gato', entrada: 'Se busca:', titular: 'el último trozo de tarta y a quien se lo llevó', texto: '', medio: { tipo: 'foto', id: 'demo-gato', an: 900, al: 576 }, pie: 'El principal sospechoso no ha querido declarar.', recuadro: false },
    { id: 'buho', entrada: '', titular: 'Un búho se niega a repartir más invitaciones', medio: { tipo: 'video', id: 'demo-buho', an: 560, al: 448 }, pie: '', recuadro: false,
      texto: 'El mensajero, con veinte años de servicio, se plantó anoche en su rama. «Que lo manden por el móvil, como todo el mundo», ululó ante los presentes. Las negociaciones siguen abiertas: pide dos ratones más por turno y las tardes de los domingos libres.' },
    { id: 'escoba', entrada: 'Se vende', titular: 'escoba de segunda mano', texto: 'Un solo dueño. Frena mal y despega peor, pero barre de maravilla. Preguntar en el callejón.', medio: null, pie: '', recuadro: true },
  ],
}

const NOMBRES = ['Abril Santos', 'Adrián Vela', 'Alma Rueda', 'Bruno Casal', 'Carla Montes', 'Darío Luna', 'Elsa Prado', 'Emma Rivas', 'Gael Soto', 'Hugo Campos', 'Inés Robles', 'Iris Peña', 'Joel Vidal', 'Julia Nieto', 'Lara Bosch', 'Leo Marín', 'Lucas Ferrer', 'Marta Olmos', 'Nadia Cruz', 'Nico Arias', 'Olivia Sanz', 'Óscar Lago', 'Paula Reyes', 'Raúl Pinto', 'Sara Costa', 'Teo Blanco', 'Vera Molina', 'Zoe Navas']
const YA: Record<string, [boolean, Cena, string, Cena | null, string]> = {
  'Bruno Casal': [true, 'si', '', null, 'Llevo hielo.'], 'Emma Rivas': [true, 'segun', 'Tomás', 'segun', ''], 'Julia Nieto': [false, 'no', '', null, 'Ese finde estoy fuera, ¡qué rabia!'], 'Nico Arias': [true, 'si', 'Clara', 'si', '¿Hay tarta de zanahoria?'], 'Vera Molina': [true, 'no', '', null, ''],
}
export const invitadosDemo = (ahora: Date): Invitado[] => NOMBRES.map((nombre, i) => {
  const r = YA[nombre]
  return { id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, nombre, masUno: true, cogido: !!r, respuesta: r ? { viene: r[0], cena: r[1], masNombre: r[2], masCena: r[3], mensaje: r[4], cambiado: ahora.toISOString() } : null }
})
