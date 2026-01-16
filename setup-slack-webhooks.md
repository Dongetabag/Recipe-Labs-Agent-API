# Recipe Labs - Slack Webhook Setup Guide

## Quick Setup (Priority Channels)

Start with these 5 high-value channels, then add more later:

### 1. #leads-hot (Hot Leads)
1. Go to: https://api.slack.com/apps
2. Select your app → Incoming Webhooks → Add New Webhook
3. Select channel: `#leads-hot`
4. Copy webhook URL → Add to .env as `SLACK_WEBHOOK_LEADS_HOT`

### 2. #deals-won (Closed Deals)
- Channel: `#deals-won`
- Env var: `SLACK_WEBHOOK_DEALS_WON`

### 3. #system-alerts (System Issues)
- Channel: `#system-alerts`
- Env var: `SLACK_WEBHOOK_SYSTEM_ALERTS`

### 4. #leads-new (New Leads)
- Channel: `#leads-new`
- Env var: `SLACK_WEBHOOK_LEADS_NEW`

### 5. #automation-logs (Workflow Logs)
- Channel: `#automation-logs`
- Env var: `SLACK_WEBHOOK_AUTOMATION_LOGS`

---

## Full Channel List (27 Total)

### Sales & Leads
| Channel | Env Variable | Purpose |
|---------|-------------|---------|
| #leads-new | SLACK_WEBHOOK_LEADS_NEW | All new leads |
| #leads-hot | SLACK_WEBHOOK_LEADS_HOT | High-score leads (80+) |
| #leads-qualified | SLACK_WEBHOOK_LEADS_QUALIFIED | Qualified leads |
| #leads-lost | SLACK_WEBHOOK_LEADS_LOST | Lost opportunities |

### Email & Outreach
| Channel | Env Variable | Purpose |
|---------|-------------|---------|
| #email-sent | SLACK_WEBHOOK_EMAIL_SENT | Outbound emails |
| #email-replies | SLACK_WEBHOOK_EMAIL_REPLIES | Responses received |
| #email-bounces | SLACK_WEBHOOK_EMAIL_BOUNCES | Failed deliveries |
| #outreach-campaigns | SLACK_WEBHOOK_OUTREACH_CAMPAIGNS | Campaign updates |

### Client & Projects
| Channel | Env Variable | Purpose |
|---------|-------------|---------|
| #client-inquiries | SLACK_WEBHOOK_CLIENT_INQUIRIES | New inquiries |
| #client-onboarding | SLACK_WEBHOOK_CLIENT_ONBOARDING | Onboarding progress |
| #client-feedback | SLACK_WEBHOOK_CLIENT_FEEDBACK | Reviews & NPS |
| #projects-active | SLACK_WEBHOOK_PROJECTS_ACTIVE | Project updates |

### Deals & Revenue
| Channel | Env Variable | Purpose |
|---------|-------------|---------|
| #deals-pipeline | SLACK_WEBHOOK_DEALS_PIPELINE | Stage changes |
| #deals-won | SLACK_WEBHOOK_DEALS_WON | Closed deals 🎉 |
| #deals-at-risk | SLACK_WEBHOOK_DEALS_AT_RISK | Stalled deals |
| #invoices | SLACK_WEBHOOK_INVOICES | Payment tracking |

### Automation & System
| Channel | Env Variable | Purpose |
|---------|-------------|---------|
| #automation-logs | SLACK_WEBHOOK_AUTOMATION_LOGS | Workflow executions |
| #system-alerts | SLACK_WEBHOOK_SYSTEM_ALERTS | Critical alerts |
| #daily-briefing | SLACK_WEBHOOK_DAILY_BRIEFING | Morning reports |
| #ai-insights | SLACK_WEBHOOK_AI_INSIGHTS | AI recommendations |

### Analytics & Reporting
| Channel | Env Variable | Purpose |
|---------|-------------|---------|
| #metrics-daily | SLACK_WEBHOOK_METRICS_DAILY | Daily KPIs |
| #metrics-weekly | SLACK_WEBHOOK_METRICS_WEEKLY | Weekly rollups |
| #conversion-alerts | SLACK_WEBHOOK_CONVERSION_ALERTS | Rate changes |

### Talent & Events (Day Hill Dome)
| Channel | Env Variable | Purpose |
|---------|-------------|---------|
| #talent-inquiries | SLACK_WEBHOOK_TALENT_INQUIRIES | Booking requests |
| #talent-confirmed | SLACK_WEBHOOK_TALENT_CONFIRMED | Confirmed acts |
| #events-upcoming | SLACK_WEBHOOK_EVENTS_UPCOMING | Event reminders |
| #events-revenue | SLACK_WEBHOOK_EVENTS_REVENUE | Ticket sales |

---

## After Adding Webhooks

1. Edit `/var/www/recipe-labs-agent/backend/.env`
2. Add each webhook URL
3. Restart: `pm2 restart recipe-labs-agent-api --update-env`
