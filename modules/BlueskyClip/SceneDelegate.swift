import UIKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  private var controller: ViewController? {
    window?.rootViewController as? ViewController
  }

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene else { return }
    let window = UIWindow(windowScene: windowScene)
    let viewController = ViewController(window: window)
    window.rootViewController = viewController
    self.window = window
    window.makeKeyAndVisible()

    let invocation = options.userActivities.lazy.compactMap { $0.webpageURL }.first
      ?? options.urlContexts.first?.url
    if let invocation {
      viewController.loadViewIfNeeded()
      viewController.handleURL(url: invocation)
    }
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    if let url = userActivity.webpageURL {
      controller?.handleURL(url: url)
    }
  }

  func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
    if let url = contexts.first?.url {
      controller?.handleURL(url: url)
    }
  }
}
