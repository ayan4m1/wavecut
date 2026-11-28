import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { getLogger, setLogLevel } from './logging.ts';

const log = getLogger('index');
const config = loadConfig();

setLogLevel(config.log.level);

log.info('Starting up...');

const { host, port } = config.listen;

createApp(config).listen(port, host, (error) => {
  if (error) {
    log.error(`Failed to listen on ${host}:${port}: ${error.message}`);
    process.exit(1);
  }

  log.info(`Listening on ${host}:${port}`);
});
