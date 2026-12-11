const requiredEnv = [
    'PORT',
    'NODE_ENV',
    'DB_HOST',
    'DB_PORT',
    'DB_NAME',
    'DB_USER',
    'DB_PASSWORD',
  ];
  
  for (const key of requiredEnv) {
    if (!process.env[key]) {
      console.error(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'fatal',
          service: 'sre-observability-api',
          message: `ABORTED: required environment variable is missing: ${key}`,
        })
      );
      process.exit(1);
    }
  }
  
  export const config = {
    port: parseInt(process.env.PORT, 10) || 3000,
    nodeEnv: process.env.NODE_ENV,
    logLevel: process.env.LOG_LEVEL || 'info',
    appVersion: process.env.APP_VERSION || '1.0.0',
    db: {
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT, 10) || 5432,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      poolMax: parseInt(process.env.DB_POOL_MAX, 10) || 10,
    },
  };