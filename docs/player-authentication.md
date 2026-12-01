# Player authentication

Player email and phone sign-in are handled by the Arrows API.

## Email codes

The server generates a six-digit code, stores only its keyed hash in MongoDB, and sends the code with Resend. Configure `RESEND_API_KEY` and `EMAIL_OTP_FROM` in the server environment. The sender must belong to a verified Resend domain.

## Phone codes

The server generates and verifies the code, stores only its keyed hash in MongoDB, and sends the message to an SMS adapter. Configure these server-only environment values:

```env
SMS_GATEWAY_URL=https://your-sms-adapter.example/send
SMS_GATEWAY_API_KEY=your-secret-api-key
SMS_GATEWAY_SENDER_ID=ARROWS
```

The adapter receives an HTTPS `POST`, a Bearer authorization header, and JSON with this shape:

```json
{
  "to": "+919876543210",
  "from": "ARROWS",
  "message": "Your Arrows sign-in code is 123456. It expires in 10 minutes."
}
```

The adapter should return a successful 2xx response only after accepting the SMS. Provider-specific API details belong in that adapter; do not put SMS credentials in the app or APK. Add provider credentials in Render's private environment. Phone sign-in stays disabled until all three settings are configured.

## Account linking and old accounts

Email and phone can be linked to one Arrows player, or used for separate players. Phone numbers are normalized to international format and can belong to one player only. Old provider identity rows remain available as compatibility mappings so users can sign in with a previously verified email or phone and keep the corresponding Arrows save.

OTP challenges expire after 10 minutes, have a one-minute resend cooldown, and allow at most five verification attempts. API-level request limits also apply.
