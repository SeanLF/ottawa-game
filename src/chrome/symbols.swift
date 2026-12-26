import AppKit

/// Buttons of a controller go into the folder `pad`, where they fill their picture.
let folder = URL(fileURLWithPath: CommandLine.arguments[1]), pad = folder.lastPathComponent == "pad", side = pad ? 128.0 : 96.0, points = pad ? 104.0 : 58.0
for name in CommandLine.arguments.dropFirst(2) {
  let set = NSImage.SymbolConfiguration(pointSize: points, weight: .medium)
  guard let symbol = NSImage(systemSymbolName: name, accessibilityDescription: nil)?.withSymbolConfiguration(set),
    let bits = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(side), pixelsHigh: Int(side), bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)
  else { print("no symbol", name); continue }
  let fit = min(1, side / symbol.size.width, side / symbol.size.height), wide = symbol.size.width * fit, high = symbol.size.height * fit
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bits)
  symbol.draw(in: NSRect(x: (side - wide) / 2, y: (side - high) / 2, width: wide, height: high))
  NSGraphicsContext.restoreGraphicsState()
  try bits.representation(using: .png, properties: [:])?.write(to: folder.appendingPathComponent("\(name).png"))
}
