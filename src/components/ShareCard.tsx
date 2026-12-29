import React, { useRef, useState } from 'react';
import { Platform, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import { tr } from '@/i18n';
import { space, useTheme } from '@/theme';

/** The shared picture: 9:16, for a Story. Drawn at this size and saved at 1080 × 1920. */
export const CARD_W = 360;
export const CARD_H = 640;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** A picture that fails to draw must not take the app down: the text is shared instead. */
class ShareBoundary extends React.Component<{ onError: () => void; children: React.ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onError();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Makes one 9:16 picture and opens Android's share sheet; text when a picture
 * cannot be made. `layer` goes last on the screen: the picture is drawn in view,
 * because capturing a view off screen closed the app on Android (2026-10-04).
 */
export function useShareCard() {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [card, setCard] = useState<React.ReactNode>(null);
  const failed = useRef(false);
  const ref = useRef<View>(null);

  async function share(picture: React.ReactNode, text: string, title: string): Promise<void> {
    if (card) return;
    const asText = () => Share.share({ message: text }).then(() => undefined, () => undefined);
    if (Platform.OS === 'web') return asText();
    failed.current = false;
    setCard(picture);
    try {
      // Two frames and a little more: laid out and painted before the capture.
      await nextFrame();
      await nextFrame();
      await wait(150);
      if (failed.current || !ref.current) throw new Error('picture not drawn');
      const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1920 });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: title });
      else await asText();
    } catch {
      await asText();
    } finally {
      setCard(null);
    }
  }

  const scale = Math.min(1, (width - 32) / CARD_W, (height - insets.top - insets.bottom - 96) / CARD_H);
  const layer = card ? (
    <View style={[StyleSheet.absoluteFill, styles.making]} pointerEvents="none">
      <View style={{ transform: [{ scale }] }}>
        <View ref={ref} collapsable={false}>
          <ShareBoundary onError={() => (failed.current = true)}>{card}</ShareBoundary>
        </View>
      </View>
      <Text style={[t.caption, { color: '#DCE8F0' }]}>{tr('Making your image…')}</Text>
    </View>
  ) : null;
  return { share, making: card !== null, layer };
}

const styles = StyleSheet.create({
  making: { alignItems: 'center', justifyContent: 'center', gap: space.md, backgroundColor: '#0A1C30' },
});
