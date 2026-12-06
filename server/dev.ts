process.env.NODE_ENV ??= 'development';
process.env.DEMO_MODE ??= '1';
await import('@server/index');
