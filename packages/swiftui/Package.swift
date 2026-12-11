// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "Morfical",
    platforms: [.iOS(.v18), .macOS(.v15)],
    products: [.library(name: "Morfical", targets: ["Morfical"])],
    targets: [.target(name: "Morfical", path: "Sources/Morfical")],
    swiftLanguageModes: [.v5]
)
