import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

// Seamless 8K (8192x5496) 4x4 World Map Stitcher with 12% Overlap Cosine Feather Blending
let baseMapPath = "/Users/lgp/Downloads/제미나이/지도_스프라이트/upscaled_4x/world_4x.png"
let tilesDir    = "/Users/lgp/Downloads/제미나이/지도_16분할_완성"
let outDir      = "/Users/lgp/.gemini/antigravity/scratch/game-proto/public/ui/map-tiles"

try? FileManager.default.createDirectory(atPath: outDir, withIntermediateDirectories: true)

func loadCG(_ path: String) -> CGImage? {
    let url = URL(fileURLWithPath: path)
    guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
    return CGImageSourceCreateImageAtIndex(src, 0, nil)
}

guard let baseImg = loadCG(baseMapPath) else {
    print("ERROR: Could not load base map: \(baseMapPath)")
    exit(1)
}

let outW = 8192
let outH = 5496
let cols = 4
let rows = 4
let cs = CGColorSpaceCreateDeviceRGB()

// Render base 8K RGBA buffer
var dstBuf = [UInt8](repeating: 0, count: outW * outH * 4)
guard let baseCtx = CGContext(
    data: &dstBuf,
    width: outW,
    height: outH,
    bitsPerComponent: 8,
    bytesPerRow: outW * 4,
    space: cs,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
) else { exit(1) }
baseCtx.interpolationQuality = .high
baseCtx.draw(baseImg, in: CGRect(x: 0, y: 0, width: outW, height: outH))

// Patch tiny bottom-right Gemini watermark on base 8K map
if let rendered = baseCtx.makeImage() {
    let pw = Int(Double(outW) * 0.055)
    let ph = Int(Double(outH) * 0.085)
    let wx = outW - Int(Double(outW) * 0.095)
    let wy = Int(Double(outH) * 0.03)
    let sx = max(0, wx - pw - 16)
    let cropRect = CGRect(x: sx, y: outH - wy - ph, width: pw, height: ph)
    if let patch = rendered.cropping(to: cropRect) {
        baseCtx.saveGState()
        let destRect = CGRect(x: wx, y: wy, width: pw, height: ph)
        baseCtx.addEllipse(in: destRect)
        baseCtx.clip()
        baseCtx.draw(patch, in: destRect)
        baseCtx.restoreGState()
    }
}

let cellW = Double(outW) / Double(cols)
let cellH = Double(outH) / Double(rows)
let padX = cellW * 0.12
let padY = cellH * 0.12

var blendedCount = 0

for r in 0..<rows {
    for c in 0..<cols {
        let jpgPath = "\(tilesDir)/tile_r\(r)_c\(c).jpg"
        let pngPath = "\(tilesDir)/tile_r\(r)_c\(c).png"
        let tilePath = FileManager.default.fileExists(atPath: jpgPath) ? jpgPath :
                       (FileManager.default.fileExists(atPath: pngPath) ? pngPath : nil)
        guard let path = tilePath, let tImg = loadCG(path) else { continue }

        let x0 = max(0, Int(floor(Double(c) * cellW - padX)))
        let y0 = max(0, Int(floor(Double(r) * cellH - padY)))
        let x1 = min(outW, Int(ceil(Double(c + 1) * cellW + padX)))
        let y1 = min(outH, Int(ceil(Double(r + 1) * cellH + padY)))
        let tw = x1 - x0
        let th = y1 - y0

        var tileBuf = [UInt8](repeating: 0, count: tw * th * 4)
        guard let tCtx = CGContext(
            data: &tileBuf,
            width: tw,
            height: th,
            bitsPerComponent: 8,
            bytesPerRow: tw * 4,
            space: cs,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ) else { continue }
        tCtx.interpolationQuality = .high
        tCtx.draw(tImg, in: CGRect(x: 0, y: 0, width: tw, height: th))

        // Feather margins on interior edges (cosine ease-in-out over ~14% of tile)
        let fLeft   = c > 0        ? Int(padX * 1.15) : 0
        let fRight  = c < cols - 1 ? Int(padX * 1.15) : 0
        let fTop    = r > 0        ? Int(padY * 1.15) : 0
        let fBottom = r < rows - 1 ? Int(padY * 1.15) : 0

        for py in 0..<th {
            var wy = 1.0
            if fTop > 0 && py < fTop {
                wy = min(wy, 0.5 - 0.5 * cos(Double.pi * Double(py) / Double(fTop)))
            }
            if fBottom > 0 && (th - 1 - py) < fBottom {
                wy = min(wy, 0.5 - 0.5 * cos(Double.pi * Double(th - 1 - py) / Double(fBottom)))
            }
            let dy = y0 + py
            let dstRowOff = dy * outW * 4
            let srcRowOff = py * tw * 4

            for px in 0..<tw {
                var wx = 1.0
                if fLeft > 0 && px < fLeft {
                    wx = min(wx, 0.5 - 0.5 * cos(Double.pi * Double(px) / Double(fLeft)))
                }
                if fRight > 0 && (tw - 1 - px) < fRight {
                    wx = min(wx, 0.5 - 0.5 * cos(Double.pi * Double(tw - 1 - px) / Double(fRight)))
                }
                let a = wx * wy
                if a <= 0.001 { continue }
                let dx = x0 + px
                let dIdx = dstRowOff + dx * 4
                let sIdx = srcRowOff + px * 4
                let inv = 1.0 - a
                dstBuf[dIdx]     = UInt8(min(255.0, Double(dstBuf[dIdx]) * inv + Double(tileBuf[sIdx]) * a))
                dstBuf[dIdx + 1] = UInt8(min(255.0, Double(dstBuf[dIdx + 1]) * inv + Double(tileBuf[sIdx + 1]) * a))
                dstBuf[dIdx + 2] = UInt8(min(255.0, Double(dstBuf[dIdx + 2]) * inv + Double(tileBuf[sIdx + 2]) * a))
                dstBuf[dIdx + 3] = 255
            }
        }
        blendedCount += 1
        print("Blended tile [\(r),\(c)] (\(tw)x\(th))")
    }
}

// Patch tiny bottom-right Gemini watermark AFTER blending all 16 tiles
if let rendered = baseCtx.makeImage() {
    let pw = Int(Double(outW) * 0.055)
    let ph = Int(Double(outH) * 0.085)
    let wx = outW - Int(Double(outW) * 0.095)
    let wy = Int(Double(outH) * 0.03)
    let sx = max(0, wx - pw - 16)
    let cropRect = CGRect(x: sx, y: outH - wy - ph, width: pw, height: ph)
    if let patch = rendered.cropping(to: cropRect) {
        baseCtx.saveGState()
        let destRect = CGRect(x: wx, y: wy, width: pw, height: ph)
        baseCtx.addEllipse(in: destRect)
        baseCtx.clip()
        baseCtx.draw(patch, in: destRect)
        baseCtx.restoreGState()
    }
}

guard let stitched = baseCtx.makeImage() else { exit(1) }

// Slice seamless 8K composite into 16 exact 2048x1374 WebGL-safe JPEG tiles
let tileOutW = outW / cols
let tileOutH = outH / rows
for r in 0..<rows {
    for c in 0..<cols {
        let cropRect = CGRect(x: c * tileOutW, y: r * tileOutH, width: tileOutW, height: tileOutH)
        guard let piece = stitched.cropping(to: cropRect) else { continue }
        let outPath = "\(outDir)/r\(r)_c\(c).jpg"
        let dstUrl = URL(fileURLWithPath: outPath)
        guard let dest = CGImageDestinationCreateWithURL(dstUrl as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { continue }
        let opts: [CFString: Any] = [kCGImageDestinationLossyCompressionQuality: 0.87]
        CGImageDestinationAddImage(dest, piece, opts as CFDictionary)
        CGImageDestinationFinalize(dest)
    }
}

// Also slice Level-2 (8x8 = 64 tiles with 12% overlap) from this 16/16 8K master for recursive 16K subdivision!
let l2Dir = "/Users/lgp/Downloads/제미나이/지도_64분할_키트"
try? FileManager.default.createDirectory(atPath: l2Dir, withIntermediateDirectories: true)
let l2Cols = 8, l2Rows = 8
let l2CellW = Double(outW) / Double(l2Cols)
let l2CellH = Double(outH) / Double(l2Rows)
let l2PadX = l2CellW * 0.12
let l2PadY = l2CellH * 0.12
for r in 0..<l2Rows {
    for c in 0..<l2Cols {
        let x0 = max(0, Int(floor(Double(c) * l2CellW - l2PadX)))
        let y0 = max(0, Int(floor(Double(r) * l2CellH - l2PadY)))
        let x1 = min(outW, Int(ceil(Double(c + 1) * l2CellW + l2PadX)))
        let y1 = min(outH, Int(ceil(Double(r + 1) * l2CellH + l2PadY)))
        if let piece = stitched.cropping(to: CGRect(x: x0, y: y0, width: x1 - x0, height: y1 - y0)) {
            let dstUrl = URL(fileURLWithPath: "\(l2Dir)/l2_r\(r)_c\(c).jpg")
            if let dest = CGImageDestinationCreateWithURL(dstUrl as CFURL, UTType.jpeg.identifier as CFString, 1, nil) {
                CGImageDestinationAddImage(dest, piece, [kCGImageDestinationLossyCompressionQuality: 0.90] as CFDictionary)
                CGImageDestinationFinalize(dest)
            }
        }
    }
}
print("DONE! Blended \(blendedCount)/16 ultra-HD Nano Banana tiles into seamless 8K 4x4 pyramid + 64-tile Level-2 subdivision kit!")
