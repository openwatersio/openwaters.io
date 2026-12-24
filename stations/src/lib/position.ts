export function validPosition({ latitude, longitude }: { latitude: number; longitude: number }) {
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) && Math.abs(longitude) <= 180
}
