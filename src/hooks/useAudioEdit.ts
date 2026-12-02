import { createContext, useContext } from 'react';

import { AudioEditContext as IAudioEditContext } from '../types';

export const AudioEditContext = createContext<IAudioEditContext | null>(null);

export default function useAudioEdit() {
  const context = useContext(AudioEditContext);

  if (!context) {
    throw new Error('useAudioEdit must be used inside AudioContextProvider');
  }

  return context;
}
