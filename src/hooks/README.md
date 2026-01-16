# Recipe Labs - Automation Hooks

## Quick Start

Add the middleware to your Express app:

```javascript
const { automationMiddleware, onLeadCreated, onDealWon, onSystemAlert } = require('./hooks/automation-hooks');

// Auto-trigger hooks on API responses
app.use(automationMiddleware);
```

## Manual Triggers

```javascript
// When a new lead is created
await onLeadCreated({
  name: 'John Doe',
  company: 'Acme Corp',
  email: 'john@acme.com',
  score: 85,
  source: 'website',
  category: 'enterprise'
});

// When a deal is won
await onDealWon({
  name: 'Enterprise Contract',
  client: 'Acme Corp',
  value: 50000,
  rep: 'Simeon'
});

// System alerts
await onSystemAlert({
  title: 'API Error',
  message: 'HubSpot connection failed',
  severity: 'critical',
  service: 'hubspot'
});
```

## n8n Webhook Endpoints

| Event | Endpoint |
|-------|----------|
| Lead Created | `/webhook/lead-created` |
| Lead Qualified | `/webhook/lead-qualified` |
| Deal Won | `/webhook/deal-won` |
| System Alert | `/webhook/system-alert` |
| Client Inquiry | `/webhook/client-inquiry` |
| Email Sent | `/webhook/email-sent` |
| Email Reply | `/webhook/email-reply` |
| Workflow Complete | `/webhook/workflow-complete` |

## Environment Variables

```
N8N_WEBHOOK_URL=https://n8n.srv1167160.hstgr.cloud/webhook
```
