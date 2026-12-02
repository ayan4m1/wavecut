import { createContext, useContext } from 'react';

import { EditorViewContext as IEditorViewContext } from '../types';

export const EditorViewContext = createContext<IEditorViewContext | null>(null);

export default function useEditorView() {
  const context = useContext(EditorViewContext);

  if (!context) {
    throw new Error('useEditorView must be used inside AudioContextProvider');
  }

  return context;
}
