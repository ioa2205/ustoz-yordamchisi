# Launch Communication Templates

Replace angle-bracket placeholders before the cutover. Keep the approved messages in the incident
channel so the incident commander can send them without composing under pressure.

## Beta Announcement (T-7 Days)

Subject: Scheduled Ustoz Yordamchisi upgrade on `<date>`

Hello,

We are upgrading Ustoz Yordamchisi on `<date>` at `<time>` Asia/Tashkent. We expect up to 30
minutes of downtime. Your existing account and teaching data will remain available after the
upgrade.

We will send a confirmation when the upgrade is complete. If you need help afterward, contact
`<support email>`.

## Maintenance Banner

Ustoz Yordamchisi is being upgraded. Login and editing are temporarily unavailable. We expect to
finish by `<time>`.

## Welcome To V2

Subject: Ustoz Yordamchisi has been upgraded

Hello,

The Ustoz Yordamchisi upgrade is complete. You can sign in at
`https://ustoz-yordamchisi.uz`. Your existing account and teaching data are ready.

If anything looks wrong, contact `<support email>` and include the email address you use to sign
in.

## Rollback Notice

Subject: Ustoz Yordamchisi upgrade postponed

Hello,

We found an issue during today's upgrade and fully restored the previous version. Your account and
data remain available. We will investigate before scheduling another attempt.

We are sorry for the interruption. Contact `<support email>` if you need help.

## Incident Channel Updates

Maintenance start:

```text
<time> Asia/Tashkent: maintenance started. Legacy is moving to read-only mode. Next update in 15m.
```

Successful cutover:

```text
<time> Asia/Tashkent: v2 is serving public traffic. Login, dashboard, and lesson smoke checks passed. Active monitoring continues.
```

Rollback:

```text
<time> Asia/Tashkent: rollback started. Returning traffic and writes to legacy. Next update in 15m.
```
