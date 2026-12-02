import { createContext, useContext } from 'react';

import { ExportSettingsContext as IExportSettingsContext } from '../types';

export const ExportSettingsContext =
  createContext<IExportSettingsContext | null>(null);

export default function useExportSettings() {
  const context = useContext(ExportSettingsContext);

  if (!context) {
    throw new Error(
      'useExportSettings must be used inside AudioContextProvider'
    );
  }

  return context;
}
