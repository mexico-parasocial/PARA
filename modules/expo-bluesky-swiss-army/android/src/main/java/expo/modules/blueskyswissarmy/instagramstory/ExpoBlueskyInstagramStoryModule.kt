package expo.modules.blueskyswissarmy.instagramstory

import android.content.ClipData
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class InstagramStoryFileProvider : FileProvider()

class ExpoBlueskyInstagramStoryModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("ExpoBlueskyInstagramStory")

    AsyncFunction("isAvailable") {
      storyIntent().resolveActivity(context.packageManager) != null
    }

    AsyncFunction("share") { appId: String, imageUri: String ->
      require(appId.isNotEmpty() && appId.all { it in '0'..'9' }) { "A valid Meta app ID is required" }
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      val sourceUrl = Uri.parse(imageUri)
      require(sourceUrl.scheme == "file") { "Expected a local image file" }
      val source = File(requireNotNull(sourceUrl.path)).canonicalFile
      val cacheRoots = listOfNotNull(context.cacheDir, context.externalCacheDir)
      require(cacheRoots.any { source.parentFile == it.canonicalFile }) {
        "Expected an image in the app's capture cache"
      }

      // The receiver can read the file after startActivity returns.
      val cache = File(context.cacheDir, "instagram-stories").apply { mkdirs() }
      val expiresBefore = System.currentTimeMillis() - 60 * 60 * 1000
      cache.listFiles()?.filter { it.lastModified() < expiresBefore }?.forEach { it.delete() }
      val image = File.createTempFile("story-", ".png", cache)
      try {
        source.copyTo(image, overwrite = true)
        val uri = FileProvider.getUriForFile(
          context,
          "${context.packageName}.InstagramStoryFileProvider",
          image,
        )
        val intent = storyIntent().apply {
          putExtra("source_application", appId)
          putExtra("interactive_asset_uri", uri)
          clipData = ClipData.newRawUri("post image", uri)
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        activity.startActivity(intent)
      } catch (error: Exception) {
        image.delete()
        throw error
      }
    }.runOnQueue(Queues.MAIN)
  }

  private fun storyIntent() = Intent("com.instagram.share.ADD_TO_STORY")
    .setPackage("com.instagram.android")
    .setType("image/png")
}
