import React, { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, StyleSheet } from 'react-native';

/**
 * Keeps what is typed in above the keyboard. The app draws from edge to edge,
 * so Android no longer makes room for a keyboard by itself. Only while it is up:
 * once it was put away React Native left a strip as high as the bars of the phone
 * empty, with the button floating above it (a real Android 14, 2026-12-27).
 */
export default function KeyboardRoom({ children }: { children: React.ReactNode }) {
  const typing = useTyping();
  return (
    <KeyboardAvoidingView behavior="padding" enabled={typing} style={styles.fill}>
      {children}
    </KeyboardAvoidingView>
  );
}

/** While someone types, the buttons under the page give their room to what is typed. */
export function useTyping(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return typing;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
