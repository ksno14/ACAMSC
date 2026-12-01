// Rangos orientativos del ángulo de Cobb (los mismos del backend y del notebook).
export const CLASSES = [
  { key: 'normal', label: 'Sin escoliosis', short: 'Normal', range: 'Menos de 10°', min: 0, max: 10 },
  { key: 'leve', label: 'Escoliosis leve', short: 'Leve', range: '10° a 25°', min: 10, max: 25 },
  { key: 'moderada', label: 'Escoliosis moderada', short: 'Moderada', range: '25° a 40°', min: 25, max: 40 },
  { key: 'severa', label: 'Escoliosis severa', short: 'Severa', range: 'Más de 40°', min: 40, max: 70 },
]

export const SCALE_MAX = 70

export function classInfo(key) {
  return CLASSES.find((c) => c.key === key) ?? CLASSES[0]
}

export function formatAngle(value) {
  return `${Number(value).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}°`
}
