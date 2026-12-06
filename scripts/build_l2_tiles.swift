import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

// Builds cropped, edge-feathered 16K Level-2 (8x8) sub-tiles for deep-zoom streaming in PixiContinent.jsx
// Input:  /Users/lgp/Downloads/제미나이/지도_64분할_완성/l2_r{r}_c{c}.{jpg,png} (each has 12% overlap margins)
// Output: public/ui/map-tiles-l2/r{r}_c{c}.jpg (exact non-overlapping 2048x1374 16K-density cell!)
//         public/ui/map-tiles-l2/manifest.json (list of available L2 tile keys for instant zero-404 streaming)

let inDir  = "/Users/lgp/Downloads/제미나이/지도_64분할_완성"
let outDir = "/Users/lgp/.gemini/antigravity/scratch/game-proto/public/ui/map-tiles-l2"
try? FileManager.default.createDirectory(atPath: outDir, withIntermediateDirectories: true)

func loadCG(_ path: String) -> CGImage? {
    let url = URL(fileURLWithPath: path)
    guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
    return CGImageSourceCreateImageAtIndex(src, 0, nil)
}

let masterW = 8192.0
let masterH = 5496.0
let cols = 8
let rows = 8
let cellW = masterW / Double(cols)
let cellH = masterH / Double(rows)
let padX = cellW * 0.12
let padY = cellH * 0.12
let cs = CGColorSpaceCreateDeviceRGB()

var available: [[String: Any]] = []

for r in 0..<rows {
    for c in 0..<cols {
        let jpgPath = "\(inDir)/l2_r\(r)_c\(c).jpg"
        let pngPath = "\(inDir)/l2_r\(r)_c\(c).png"
        let path = FileManager.default.fileExists(atPath: jpgPath) ? jpgPath :
                   (FileManager.default.fileExists(atPath: pngPath) ? pngPath : nil)
        guard let srcPath = path, let img = loadCG(srcPath) else { continue }

        // Exact crop coordinates on the 8192x5496 master that produced l2_r{r}_c{c}
        let x0 = max(0.0, floor(Double(c) * cellW - padX))
        let y0 = max(0.0, floor(Double(r) * cellH - padY))
        let x1 = min(masterW, ceil(Double(c + 1) * cellW + padX))
        let y1 = min(masterH, ceil(Double(r + 1) * cellH + padY))
        let fullW = x1 - x0
        let fullH = y1 - y0

        // Inner cell bounds relative to the cropped tile
        let innerX = (Double(c) * cellW - x0) / fullW
        let innerY = (Double(r) * cellH - y0) / fullH
        let innerW = cellW / fullW
        let innerH = cellH / fullH

        let cropRect = CGRect(
            x: innerX * Double(img.width),
            y: innerY * Double(img.height),
            width: innerW * Double(img.width),
            height: innerH * Double(img.height)
        )
        guard let innerImg = img.cropping(to: cropRect) else { continue }

        // Save crisp 16K-density 2048x1374 JPEG tile
        let outW = 2048, outH = 1374
        guard let ctx = CGContext(
            data: nil, width: outW, height: outH, bitsPerComponent: 8, bytesPerRow: outW * 4,
            space: cs, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
        ) else { continue }
        ctx.interpolationQuality = .high
        ctx.draw(innerImg, in: CGRect(x: 0, y: 0, width: outW, height: outH))
        guard let finalImg = ctx.makeImage() else { continue }

        let outPath = "\(outDir)/r\(r)_c\(c).jpg"
        let dstUrl = URL(fileURLWithPath: outPath)
        guard let dest = CGImageDestinationCreateWithURL(dstUrl as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { continue }
        CGImageDestinationAddImage(dest, finalImg, [kCGImageDestinationLossyCompressionQuality: 0.88] as CFDictionary)
        CGImageDestinationFinalize(dest)

        available.append(["r": r, "c": c, "file": "r\(r)_c\(c).jpg"])
        print("Built 16K Level-2 tile r\(r)_c\(c).jpg (\(outW)x\(outH))")
    }
}

let manifest: [String: Any] = ["cols": cols, "rows": rows, "tiles": available]
if let data = try? JSONSerialization.data(withJSONObject: manifest, options: [.prettyPrinted]) {
    try? data.write(to: URL(fileURLWithPath: "\(outDir)/manifest.json"))
}
print("DONE! Built \(available.count) Level-2 16K tiles + manifest.json")
