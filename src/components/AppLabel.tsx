/**
 * An app's icon or name, drawn by the phone itself. Only an iPhone does that
 * (AppLabel.ios.tsx): Android simply gives us both.
 */
export type AppLabelProps = { packageName: string; part: 'icon' | 'name'; size: number; color?: string };

/** The phone can draw this app. */
export function useDrawnByPhone(_packageName: string): boolean {
  return false;
}

export default function AppLabel(_: AppLabelProps) {
  return null;
}
