import ExpoModulesCore
import UIKit

public final class ExpoBlueskyInstagramStoryModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ExpoBlueskyInstagramStory")

    #if os(iOS)
    AsyncFunction("isAvailable") { () -> Bool in
      guard let url = URL(string: "instagram-stories://share") else { return false }
      return UIApplication.shared.canOpenURL(url)
    }.runOnQueue(.main)

    AsyncFunction("share") { (appId: String, imageUri: String, promise: Promise) in
      guard !appId.isEmpty, appId.utf8.allSatisfy({ (48...57).contains($0) }) else {
        promise.reject("E_INVALID_APP_ID", "A valid Meta app ID is required")
        return
      }

      var target = URLComponents()
      target.scheme = "instagram-stories"
      target.host = "share"
      target.queryItems = [URLQueryItem(name: "source_application", value: appId)]
      guard let destination = target.url, UIApplication.shared.canOpenURL(destination) else {
        promise.reject("E_NOT_INSTALLED", "Instagram Stories is unavailable")
        return
      }

      let tempDirectory = URL(fileURLWithPath: NSTemporaryDirectory()).resolvingSymlinksInPath()
      guard let image = URL(string: imageUri), image.isFileURL,
        image.resolvingSymlinksInPath().pathComponents.starts(with: tempDirectory.pathComponents),
        let data = try? Data(contentsOf: image)
      else {
        promise.reject("E_READ_FAILED", "Could not read the captured image")
        return
      }

      UIPasteboard.general.setItems(
        [["com.instagram.sharedSticker.stickerImage": data]],
        options: [.localOnly: true, .expirationDate: Date().addingTimeInterval(300)]
      )
      UIApplication.shared.open(destination, options: [:]) { opened in
        if opened {
          promise.resolve(nil)
        } else {
          promise.reject("E_OPEN_FAILED", "Could not open Instagram Stories")
        }
      }
    }.runOnQueue(.main)
    #else
    AsyncFunction("isAvailable") { false }
    #endif
  }
}
