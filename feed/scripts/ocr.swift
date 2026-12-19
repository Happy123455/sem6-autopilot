// Reads the text in images with Apple's Vision framework (on the Mac, offline), for searching inside the
// lecture infographics. Usage: ocr <image> [<image> ...]
// Prints one JSON line per image: {"path": "...", "lines": [[text, x, y, w, h], ...]} with the box as
// fractions of the image, measured from the top-left corner. A file that can't be read gives "error".
// Build: swiftc -O scripts/ocr.swift -o scripts/ocr-bin (the feed server does this by itself when needed).
import AppKit
import Foundation
import Vision

func r4(_ v: CGFloat) -> Double { (Double(v) * 10000).rounded() / 10000 }

func emit(_ obj: [String: Any]) {
    if let d = try? JSONSerialization.data(withJSONObject: obj), let s = String(data: d, encoding: .utf8) {
        print(s)
        fflush(stdout)
    }
}

for path in CommandLine.arguments.dropFirst() {
    guard let img = NSImage(contentsOfFile: path),
          let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
        emit(["path": path, "error": "can't read the image"])
        continue
    }
    let req = VNRecognizeTextRequest()
    req.recognitionLevel = .accurate
    req.usesLanguageCorrection = true
    req.recognitionLanguages = ["en-US"]
    do {
        try VNImageRequestHandler(cgImage: cg, options: [:]).perform([req])
    } catch {
        emit(["path": path, "error": error.localizedDescription])
        continue
    }
    var lines: [[Any]] = []
    for o in req.results ?? [] {
        guard let c = o.topCandidates(1).first else { continue }
        let b = o.boundingBox  // Vision: origin bottom-left, fractions
        lines.append([c.string, r4(b.minX), r4(1 - b.maxY), r4(b.width), r4(b.height)])
    }
    emit(["path": path, "lines": lines])
}
