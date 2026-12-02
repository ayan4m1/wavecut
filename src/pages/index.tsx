import { Row } from 'react-bootstrap';

import Viewer from '../components/Viewer';
import SidePanel from '../components/SidePanel';
import AudioContextProvider from '../components/AudioContextProvider';

export const Component = () => (
  <AudioContextProvider>
    <Row>
      <title>Wavecut</title>
      <Viewer />
      <SidePanel />
    </Row>
  </AudioContextProvider>
);
