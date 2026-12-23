import { app } from '@azure/functions';
import './sheets.js';
import './pluggy.js';
import './pluggyWebhook.js';
import './passport.js';
import './swagger.js';

app.http('HealthCheck', {
    methods: ['GET'],
    authLevel: 'anonymous',
    route: 'health',
    handler: () => ({
        headers: { 'Access-Control-Allow-Origin': '*' },
        jsonBody: { Status: 'Healthy', Timestamp: new Date().toISOString(), Version: '1.0.0' },
    }),
});
