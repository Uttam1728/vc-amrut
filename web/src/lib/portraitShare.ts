// Keep the portrait sharp and fade only its opacity around the face.
export function yogiPortrait(photo: HTMLImageElement) {
  const layer = Object.assign(document.createElement("canvas"), { width: 756, height: 702 })
  const c = layer.getContext("2d")!
  const crop = (photo.width * 702) / 756
  c.drawImage(photo, 0, (photo.height - crop) * 0.56, photo.width, crop, 0, 0, 756, 702)
  c.globalCompositeOperation = "destination-in"
  c.translate(355, 246)
  c.scale(356, 443)
  const mask = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  for (const [stop, alpha] of [
    [0.23, 1],
    [0.32, 1],
    [0.41, 0.933],
    [0.54, 0.733],
    [0.7, 0.4],
    [0.85, 0.133],
    [1, 0],
  ]) {
    mask.addColorStop(stop, `rgba(0,0,0,${alpha})`)
  }
  c.fillStyle = mask
  c.fillRect(-2, -2, 4, 4)
  return layer
}
