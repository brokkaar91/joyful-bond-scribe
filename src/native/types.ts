/** What both phones answer; the rest of each native side is in its own file. */

export type PermissionStatus = {
  accessibility: boolean;
  usageStats: boolean;
  overlay: boolean;
  notifications: boolean;
  /** True when the accessibility service was killed by the OEM or an update. */
  serviceHealthy: boolean;
};

export type InstalledApp = {
  packageName: string;
  label: string;
  /** PNG, base64. Only launcher apps, listed via <queries>. */
  iconBase64: string | null;
  /** Android's ApplicationInfo.category (0 game, 1 audio, 2 video, 3 image, 4 social, 5 news, 6 maps, 7 productivity), -1 none. */
  category?: number;
};
