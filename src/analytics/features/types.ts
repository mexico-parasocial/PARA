export enum Features {
  PostViewCountsEnable = 'post_view_counts:enable',
  // core flags
  IsBskyTeam = 'is_bsky_team',

  // debug flags
  DebugFeedContext = 'debug_feed_context',

  // feature flags
  ImportContactsOnboardingDisable = 'import_contacts:onboarding:disable',
  ImportContactsSettingsDisable = 'import_contacts:settings:disable',
  LiveNowBetaDisable = 'live_now_beta:disable',
  GroupChatsDisable = 'group_chats:disable',
  ComposerLanguageDetectionEnable = 'composer:language_detection:enable',
  PostGalleryEmbedEnable = 'post_gallery_embed:enable',
  PostFeedKnownLikersEnable = 'post_feed:known_likers:enable',
  PostThreadKnownLikersEnable = 'post_thread:known_likers:enable',
  SearchStarterPacksV2Enable = 'search_starter_packs_v2:enable',
  FollowSortEnable = 'follow_sort:enable',
  ImageUploadsNativeCompressionEnable = 'image_uploads:native_compression:enable',
  ImageUploadsWebCompressionEnable = 'image_uploads:web_compression:enable',
  FollowingV2Enable = 'following_v2:enable',
  LargeVideoUploads = 'large_video_uploads:enable',
  NotificationsExpandedProfileCardEnable = 'notifications:expanded_profile_card:enable',
  ContentVisibilitySettingsEnable = 'content_visibility_settings:enable',
  ShareDestinationsEnable = 'share_destinations:enable',
  AtmosphereExploreEnable = 'atmosphere_explore:enable',

  // values
  TrendingDiscoverValues = 'trending_discover:values',
  TrendingExploreTopicsCountValue = 'trending_explore_topics_count:value',

  AATest = 'aa-test',

  // PARA governance flags
  PajareoEnable = 'para:pajareo:enable',
}
