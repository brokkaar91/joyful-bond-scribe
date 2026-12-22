import React, { useState } from 'react';

import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';

import { Row } from './ui/Rows';

/** "Put Focus next to your wifi button": Android asks (13 and newer), or one line says how. */
export default function FocusTileRow() {
  const [state, setState] = useState<'ask' | 'added' | 'unsupported'>('ask');
  const how = tr('Swipe down twice from the top, tap the pencil and drag Focus up.');
  return (
    <Row
      title={tr('Put Focus next to your wifi button')}
      detail={state === 'added' ? tr('It’s there. Swipe down from the top to see it.') : state === 'unsupported' ? how : tr('One tap closes your apps, without opening ScreenLimit.')}
      chevron={state === 'ask'}
      onPress={() => void PauseLoopNative.requestFocusTile().then((r) => setState(r === 'no' ? 'ask' : r))}
    />
  );
}
