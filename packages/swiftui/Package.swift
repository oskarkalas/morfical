// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "Morphical",
    platforms: [.iOS(.v18), .macOS(.v15)],
    products: [.library(name: "Morphical", targets: ["Morphical"])],
    targets: [.target(name: "Morphical", path: "Sources/Morphical")],
    swiftLanguageModes: [.v5]
)
