import {
  type NavigationProp as BaseNavigationProp,
  type NavigationState,
  type NavigatorScreenParams,
  type ParamListBase,
  type PartialState,
} from '@react-navigation/native'
import {type NativeStackNavigationProp} from '@react-navigation/native-stack'

import {type AxisResult} from '#/screens/RAQ/logic/scoring'
import {type SearchFilters} from '#/screens/Search/searchParams'
import {type VideoFeedSourceContext} from '#/screens/VideoFeed/types'

export type {NativeStackScreenProps} from '@react-navigation/native-stack'
export type {NavigationProp as PlatformNavigationProp} from '#/lib/routes/navigation'

/**
 * The advanced-search filter params are owned by searchParams.ts (the param
 * model, serialization, and helpers all live there). Re-export the type so the
 * route params stay in sync with it automatically rather than being a second
 * hand-maintained copy.
 */
export type SearchFilterParams = SearchFilters

export type SearchParams = {
  q?: string
  tab?: 'user' | 'profile' | 'feed' | 'latest'
} & SearchFilterParams

export type MapRouteParams =
  | {
      state?: string
      layer?: 'states' | 'districts' | 'cities' | 'civic'
      districtId?: number | string
      city?: string
    }
  | undefined

export type HighlightsRouteParams =
  | {
      scope?: 'signals' | 'map' | 'saved' | 'mine'
      community?: string
      state?: string
      subject?: string
      creator?: string
    }
  | undefined

export type CommunityCivicTreeRouteParams =
  | {
      communityUri?: string
      communityName?: string
      pendingContributionId?: string
      highlightCardId?: string
      entryPoint?: 'contribution_submitted' | 'contribution_approved'
    }
  | undefined

export type ModerationInboxTab = 'reports' | 'account'

export type CommonNavigatorParams = {
  NotFound: undefined
  Atmosphere: undefined
  Lists: undefined
  Moderation: undefined
  ModerationInbox: {tab?: ModerationInboxTab}
  ModerationInboxSettings: undefined
  ModerationInboxReportDetails: {moderationService: string; id: string}
  ModerationInboxNoticeDetails:
    {moderationService: string; subject: string} | undefined
  ModerationModlists: undefined
  ModerationMutedAccounts: undefined
  ModerationBlockedAccounts: undefined
  ModerationInteractionSettings: undefined
  ModerationVerificationSettings: undefined
  Settings: undefined
  Profile: {name: string; hideBackButton?: boolean}
  ProfileFollowers: {name: string}
  ProfileFollows: {name: string}
  ProfileKnownFollowers: {name: string}
  ProfileSearch: {name: string} & SearchParams
  ProfileList: {name: string; rkey: string}
  PostThread: {name: string; rkey: string; collection?: string}
  PostLikedBy: {name: string; rkey: string}
  CustomFeed: {
    name: string
    rkey: string
    feedCacheKey?: string
    feedDescriptor?: string
  }
  CustomFeedLikedBy: {name: string; rkey: string}
  AutomationLabelSettings: undefined
  PostHighlights: {name: string; rkey: string}
  PostQuotes: {name: string; rkey: string}
  ProfileFeed: {
    name: string
    rkey: string
    feedCacheKey?: 'discover' | 'explore' | undefined
  }
  CommunitiesActiveIn: {name: string}
  ProfileFeedLikedBy: {name: string; rkey: string}
  ProfileLabelerLikedBy: {name: string}
  Debug: {story?: string} | undefined
  DebugMod: undefined
  SharedPreferencesTester: undefined
  Log: undefined
  Support: undefined
  PrivacyPolicy: undefined
  TermsOfService: undefined
  CommunityGuidelines: undefined
  CopyrightPolicy: undefined
  LanguageSettings: undefined
  AppPasswords: undefined
  SavedFeeds: undefined
  PreferencesFollowingFeed: undefined
  PreferencesThreads: undefined
  PreferencesExternalEmbeds: undefined
  AccessibilitySettings: undefined
  AppearanceSettings: undefined
  BetaFeaturesSettings: undefined
  AccountSettings: undefined
  ProfileVisibility: undefined
  PoliticalAffiliation: undefined
  SeeVotes: {did?: string}
  SeeInfluence: {did?: string}
  PassportShare: undefined
  PublicPassport: {did: string}
  SeePosts: {did?: string}
  PrivacyAndSecuritySettings: undefined
  ActivityPrivacySettings: undefined
  ContentAndMediaSettings: undefined
  NotificationSettings: undefined
  ActivityNotificationSettings: undefined
  ReplyNotificationSettings: undefined
  MentionNotificationSettings: undefined
  QuoteNotificationSettings: undefined
  LikeNotificationSettings: undefined
  NewFollowerNotificationSettings: undefined
  MiscellaneousNotificationSettings: undefined
  InterestsSettings: undefined
  FollowedElementsSettings: {selectedId?: string} | undefined
  AboutSettings: undefined
  AppIconSettings: undefined
  FindContactsSettings: undefined
  InviteScanner: undefined
  Search: SearchParams
  Hashtag: {tag: string; author?: string}
  FlairFeed: {
    flairId: string
    flairTag: string
    flairLabel: string
    kind: 'matter' | 'policy'
    color: string
    isOfficial?: boolean
  }
  Topic: {topic: string}
  MessagesConversation: {conversation: string; embed?: string; accept?: true}
  MessagesConversationSettings: {conversation: string}
  MessagesJoinRequests: {conversation: string}
  MessagesSettings: undefined
  MessagesInbox: undefined
  Messages: {
    pushToConversation?: string
    pushToNewGroupChat?: boolean
    animation?: 'push' | 'pop'
  }
  CommunityChat: {
    communityUri: string
    communityName: string
    roomId?: string
    /** A reported message a moderator opened from the report queue. */
    focusEventId?: string
  }
  Communities: undefined
  MyCommunities: undefined
  CommunityChats: undefined
  MatrixDmRequests: undefined
  MatrixDmConversation: {roomId: string; did: string}
  CreateCommunity: undefined
  PoliciesDashboard: {
    filter?: 'Communities' | 'Parties' | 'Both'
    mode?: 'Policies' | 'Matters'
  }
  PolicyDetails: {
    item?: Record<string, unknown>
    cabildeoUri?: string
    policyUri?: string
  }
  MatterDetails: {item?: Record<string, unknown>; cabildeoUri?: string}
  Representatives: {category?: string; q?: string}
  NotificationsActivityList: {posts: string}
  LegacyNotificationSettings: undefined
  Feeds: undefined
  PartyFeed: {partyId: string}
  Start: {name: string; rkey: string}
  StarterPack: {name: string; rkey: string; new?: boolean}
  StarterPackShort: {code: string}
  StarterPackWizard: {
    fromDialog?: boolean
    targetDid?: string
    onSuccess?: () => void
  }
  StarterPackEdit: {rkey?: string}
  VideoFeed: VideoFeedSourceContext
  Bookmarks: undefined
  FindContactsFlow: undefined
  Memes: {view?: 'board' | 'deck'}
  Documents: {
    category?: string
    /** Scope the list to one community (e.g. a party's profile). */
    communityUri?: string
    communityName?: string
  }
  VSScreenV2: {entities?: string[]; matter?: string}
  RAQ: undefined
  MyRAQ: undefined
  RAQAssessment: undefined
  ProposedRAQList: undefined
  OpenQuestionsList: undefined
  AxesDiscoveryList: {initialTab?: 'official' | 'unofficial'}
  AxisDetail: {axisId: string}
  RAQResults: {
    results: AxisResult[]
    answers?: {questionId: string; value: number}[]
  }
  OpenQuestionThread: {id: string}
  CommunityRAQ: {communityId: string; communityName: string}
  CommunityVoters: {communityId: string; communityName: string}
  CommunityRoles: {communityId: string; communityName: string}
  Highlights: HighlightsRouteParams
  SeeHighlightDetails: {highlightId: string}
  Map: MapRouteParams
  Compass:
    | {
        initialZoom?: '9ths' | '25ths' | '69ths'
        highlightNinth?: string
        mode?: 'explore' | 'affiliate'
      }
    | undefined
  CabildeoList: {communityId?: string; communityName?: string} | undefined
  CabildeoDetail: {cabildeoUri: string}
  Agora: undefined
  Cabildeos: undefined
  CommunityDirectory:
    | {
        category?: 'all' | 'social' | 'economic'
        time?: 'upcoming' | 'past' | 'all'
        communityUri?: string
      }
    | undefined
  ProposalDetail: {proposalUri: string}
  DelegateVote: {cabildeoUri: string}
  CreateCabildeo: undefined
  CreatePosition: {cabildeoUri: string; optionIndex?: number}
  DistrictProfile: {districtId: number; initialTab?: 'overview' | 'activity'}
  CommunityCivicTree: CommunityCivicTreeRouteParams
  CivicTree: undefined
  CollectionDetail: {collectionId: string}
  CommunityActivity: {activityUri: string}
  CreateCommunityActivity: {
    communityUri: string
    communityName: string
    communityId?: string
    category: 'social' | 'economic'
  }
  CommunityWikiPage: {
    communityUri: string
    communityName: string
    communityId?: string
    /** Omitted to start a new page. */
    slug?: string
    kind?: 'page' | 'megathread'
    officialThread?: boolean
    agoraThread?: boolean
  }
  AgoraThread: {
    communityUri: string
    communityName: string
    communityId?: string
    slug: string
  }
}

export type BottomTabNavigatorParams = {
  HomeTab: NavigatorScreenParams<HomeTabNavigatorParams> | undefined
  SearchTab: NavigatorScreenParams<SearchTabNavigatorParams> | undefined
  NotificationsTab:
    NavigatorScreenParams<NotificationsTabNavigatorParams> | undefined
  MyProfileTab: NavigatorScreenParams<MyProfileTabNavigatorParams> | undefined
  DataTab: NavigatorScreenParams<DataTabNavigatorParams> | undefined
  MessagesTab: NavigatorScreenParams<MessagesTabNavigatorParams> | undefined
  AtmosphereTab: NavigatorScreenParams<CommonNavigatorParams> | undefined
  FeedsTab: NavigatorScreenParams<CommonNavigatorParams> | undefined
  ListsTab: NavigatorScreenParams<CommonNavigatorParams> | undefined
  BookmarksTab: NavigatorScreenParams<CommonNavigatorParams> | undefined
  SettingsTab: NavigatorScreenParams<CommonNavigatorParams> | undefined
}

export type HomeTabNavigatorParams = CommonNavigatorParams & {
  Home: undefined
}

export type SearchTabNavigatorParams = CommonNavigatorParams & {
  Search: SearchParams
}

export type NotificationsTabNavigatorParams = CommonNavigatorParams & {
  Notifications: undefined
}

export type MyProfileTabNavigatorParams = CommonNavigatorParams & {
  MyProfile: {name: 'me'; hideBackButton: true}
}

export type MessagesTabNavigatorParams = CommonNavigatorParams & {
  Messages: {
    pushToConversation?: string
    pushToNewGroupChat?: boolean
    animation?: 'push' | 'pop'
  }
}

export type DataTabNavigatorParams = CommonNavigatorParams & {
  Data: undefined
  MyBase: undefined
  MyAffiliations: undefined
  CommunityProfile: {communityId: string; communityName?: string}
  CommunityChat: {
    communityUri: string
    communityName: string
    roomId?: string
    /** A reported message a moderator opened from the report queue. */
    focusEventId?: string
  }
  CommunityMembers: {communityUri: string; communityName: string}
  ModeratorDashboard: {communityUri: string; communityName: string}
}

export type FlatNavigatorParams = CommonNavigatorParams & {
  Agora: undefined
  Cabildeos: undefined
  ProposalDetail: {proposalUri: string}
  Home: undefined
  Search: SearchParams
  Feeds: undefined
  PartyFeed: {partyId: string}
  Notifications: undefined
  CommunityProfile: {communityId: string; communityName?: string}
  CommunityChat: {
    communityUri: string
    communityName: string
    roomId?: string
    /** A reported message a moderator opened from the report queue. */
    focusEventId?: string
  }
  CommunityRoles: {communityId: string; communityName: string}
  CommunityMembers: {communityUri: string; communityName: string}
  ModeratorDashboard: {communityUri: string; communityName: string}
  PoliciesDashboard: {
    filter?: 'Communities' | 'Parties' | 'Both'
    mode?: 'Policies' | 'Matters'
  }
  PolicyDetails: {
    item?: Record<string, unknown>
    cabildeoUri?: string
    policyUri?: string
  }
  MatterDetails: {item?: Record<string, unknown>; cabildeoUri?: string}
  Representatives: {category?: string; q?: string}
  Data: undefined
  CreatePost: undefined
  MyBase: undefined
  MyWallet: undefined
  TrustedIssuers: undefined
  ConsentAudit: undefined
  IdentityHub: undefined
  INEVerification: undefined
  AnonymousVoice: {profileId: string}
  MyAffiliations: undefined
  Memes: {view?: 'board' | 'deck'}
  Documents: {
    category?: string
    /** Scope the list to one community (e.g. a party's profile). */
    communityUri?: string
    communityName?: string
  }
  RAQ: undefined
  ProposedRAQList: undefined
  OpenQuestionsList: undefined
  AxesDiscoveryList: {initialTab?: 'official' | 'unofficial'}
  AxisDetail: {axisId: string}
  RAQResults: {
    results: AxisResult[]
    answers?: {questionId: string; value: number}[]
  }
  OpenQuestionThread: {id: string}
}

export type AllNavigatorParams = CommonNavigatorParams & {
  HomeTab: BottomTabNavigatorParams['HomeTab']
  Home: undefined
  PoliciesDashboard: {
    filter?: 'Communities' | 'Parties' | 'Both'
    mode?: 'Policies' | 'Matters'
  }
  PolicyDetails: {
    item?: Record<string, unknown>
    cabildeoUri?: string
    policyUri?: string
  }
  MatterDetails: {item?: Record<string, unknown>; cabildeoUri?: string}
  Representatives: {category?: string; q?: string}
  SearchTab: BottomTabNavigatorParams['SearchTab']
  Search: SearchParams
  Feeds: undefined
  PartyFeed: {partyId: string}
  NotificationsTab: BottomTabNavigatorParams['NotificationsTab']
  Notifications: undefined
  MyProfileTab: BottomTabNavigatorParams['MyProfileTab']
  MessagesTab: BottomTabNavigatorParams['MessagesTab']
  AtmosphereTab: BottomTabNavigatorParams['AtmosphereTab']
  DataTab: BottomTabNavigatorParams['DataTab']
  Data: undefined
  MyBase: undefined
  MyWallet: undefined
  TrustedIssuers: undefined
  ConsentAudit: undefined
  IdentityHub: undefined
  INEVerification: undefined
  AnonymousVoice: {profileId: string}
  MyAffiliations: undefined
  CreatePost: undefined
  CommunityProfile: {communityId: string; communityName?: string}
  CommunityChat: {
    communityUri: string
    communityName: string
    roomId?: string
    /** A reported message a moderator opened from the report queue. */
    focusEventId?: string
  }
  FeedsTab: BottomTabNavigatorParams['FeedsTab']
  ListsTab: BottomTabNavigatorParams['ListsTab']
  BookmarksTab: BottomTabNavigatorParams['BookmarksTab']
  SettingsTab: BottomTabNavigatorParams['SettingsTab']
  CommunityMembers: {communityUri: string; communityName: string}
  ModeratorDashboard: {communityUri: string; communityName: string}
  CommunityRoles: {communityId: string; communityName: string}
  RAQ: undefined
  ProposedRAQList: undefined
  OpenQuestionsList: undefined
  AxesDiscoveryList: {initialTab?: 'official' | 'unofficial'}
  AxisDetail: {axisId: string}
  RAQResults: {
    results: AxisResult[]
    answers?: {questionId: string; value: number}[]
  }
  OpenQuestionThread: {id: string}
  Highlights: HighlightsRouteParams
  SeeHighlightDetails: {highlightId: string}
}

export type RootStackParams = {
  Tabs: undefined
  CreatePost: undefined
}

/** Root navigation shared by the flat web stack and native tab navigator. */
export type RootNavigationProp = BaseNavigationProp<AllNavigatorParams>

export type NavigationProp<
  ParamList extends ParamListBase = AllNavigatorParams,
  RouteName extends keyof ParamList & string = keyof ParamList & string,
> = NativeStackNavigationProp<ParamList, RouteName>

/** A checked destination shared by native stacks and the web navigator. */
export type CommonNavigationDestination = {
  [Name in keyof CommonNavigatorParams]: {
    name: Name
    params: CommonNavigatorParams[Name]
  }
}[keyof CommonNavigatorParams]

export type State =
  NavigationState | Omit<PartialState<NavigationState>, 'stale'>

export type RouteParams = Record<string, string>
export type MatchResult = {params: RouteParams}
export type Route = {
  match: (path: string) => MatchResult | undefined
  build: (params?: Record<string, string | number | undefined>) => string
}
