import { loadConfig } from './config.ts';
import { getLogger, setLogLevel } from './logging.ts';

const log = getLogger('index');
const config = loadConfig();

setLogLevel(config.log.level);

log.info('Starting up...');
