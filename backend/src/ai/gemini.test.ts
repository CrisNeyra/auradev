import { describe, expect, it } from 'vitest'
import { extraerJson, propuestaSchema } from './gemini.js'

const propuesta = {
  resumen: 'Una app de turnos para un consultorio, con agenda y recordatorios.',
  plazo: 'Entre 8 y 12 semanas, como rango orientativo.',
  etapas: [
    { nombre: 'Descubrimiento', detalle: 'Entender turnos, roles y el flujo actual.' },
    { nombre: 'Construcción', detalle: 'Agenda, pacientes y avisos.' },
    { nombre: 'Puesta en marcha', detalle: 'Pruebas con el equipo y ajustes.' },
  ],
  stack: ['React', 'Node.js'],
  mejorasIa: [
    'Recordatorios redactados según el tipo de turno.',
    'Resumen de la consulta para el profesional.',
  ],
  siguientePaso: 'Lo afinamos por el formulario o WhatsApp.',
}

describe('extraerJson', () => {
  it('lee un objeto aunque venga en un bloque markdown', () => {
    const texto = '```json\n' + JSON.stringify(propuesta) + '\n```'
    expect(extraerJson(texto)).toMatchObject({ resumen: propuesta.resumen })
  })

  it('falla si no hay objeto', () => {
    expect(() => extraerJson('sin datos')).toThrow(/json/i)
  })
})

describe('propuestaSchema', () => {
  it('acepta una propuesta completa', () => {
    expect(propuestaSchema.parse(propuesta).mejorasIa).toHaveLength(2)
  })

  it('rechaza una propuesta sin mejoras', () => {
    expect(() => propuestaSchema.parse({ ...propuesta, mejorasIa: [] })).toThrow()
  })
})
