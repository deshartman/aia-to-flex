# Voice Web Client Setup Guide

This guide will help you set up and deploy the Voice SDK web client for making calls from a browser.

## Overview

The Voice Web Client allows users to make outbound calls directly from their browser using Twilio's Voice SDK. The client features:

- Mobile-optimized UI using Twilio Paste design system
- Simple call/hang up interface
- Connection status indicator
- Call duration timer
- Error handling and display
- Flexible routing configuration

## Architecture

The solution consists of three main components:

1. **Frontend** (`src/assets/voice-client.html`): Web-based UI for making calls
2. **Token Generator** (`src/functions/voice/voice-token.ts`): Generates access tokens for the Voice SDK
3. **Call Handler** (`src/functions/voice/voice-sdk-call.protected.ts`): Handles call routing via TwiML

## Setup Instructions

### 1. Create a Twilio API Key

1. Go to [Twilio Console > API Keys](https://console.twilio.com/us1/account/keys-credentials/api-keys)
2. Click "Create API Key"
3. Give it a friendly name (e.g., "Voice SDK Key")
4. Click "Create"
5. **Important**: Save both the SID and Secret - you'll need them for your `.env` file

### 2. Create a TwiML App

1. Go to [Twilio Console > Voice > TwiML Apps](https://console.twilio.com/us1/develop/voice/manage/twiml-apps)
2. Click "Create new TwiML App"
3. Give it a friendly name (e.g., "Voice Web Client")
4. For **Voice Configuration**:
   - Request URL: `https://[YOUR_DOMAIN]/voice/voice-sdk-call` (you'll update this after deployment)
   - HTTP Method: `POST`
5. Click "Save"
6. Copy the TwiML App SID (starts with `AP`)

### 3. Configure Environment Variables

Update your `.env` file with the following variables:

```bash
# Required Variables
TWILIO_API_KEY_SID=SKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_API_KEY_SECRET=your_api_key_secret_here
VOICE_APP_SID=APxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Optional Variables
VOICE_CLIENT_IDENTITY=web-caller

# Routing Configuration
VOICE_SDK_DESTINATION_TYPE=assistant

# For AI Assistant routing (recommended)
VOICE_SDK_ASSISTANT_SID=
VOICE_SDK_GREETING=Hello! How can I help you today?
VOICE_SDK_VOICE_ID=en-US-Journey-O

# For phone number routing (alternative)
VOICE_SDK_PHONE_NUMBER=
```

### 4. Deploy to Twilio

Build and deploy the application:

```bash
npm run deploy
```

After deployment, note your domain name (e.g., `your-service-name-XXXX-dev.twil.io`).

### 5. Update TwiML App Configuration

1. Go back to your TwiML App in the [Twilio Console](https://console.twilio.com/us1/develop/voice/manage/twiml-apps)
2. Update the Voice Request URL with your actual domain:
   ```
   https://your-service-name-XXXX-dev.twil.io/voice/voice-sdk-call
   ```
3. Click "Save"

### 6. Update Environment Variables with Domain

Add your domain to the `.env` file:

```bash
DOMAIN_NAME=your-service-name-XXXX-dev.twil.io
```

Redeploy if necessary:

```bash
npm run deploy
```

## Usage

### Accessing the Voice Client

Open the voice client in a browser (preferably mobile):

```
https://your-service-name-XXXX-dev.twil.io/voice-client.html
```

### Making a Call

1. Open the voice client URL
2. Wait for "Ready" status
3. Tap/Click the "Call" button
4. The status will change to "Connecting..." then "Connected"
5. The call timer will start counting
6. To end the call, tap/Click "Hang Up"

## URL Parameters for Custom Routing

**NEW**: The Voice Client now supports URL parameters to customize call routing on a per-URL basis. This is perfect for multi-user or multi-destination scenarios!

### How It Works

Any URL parameters you add to the voice client URL will be passed to the call handler, allowing you to route calls differently for each user or use case.

### Common Use Cases

#### Route to Different AI Assistants

```
# User 1 calls Assistant A
https://your-domain.twil.io/voice-client.html?assistantSid=ASxxxx1111

# User 2 calls Assistant B
https://your-domain.twil.io/voice-client.html?assistantSid=ASxxxx2222

# With custom greeting and voice
https://your-domain.twil.io/voice-client.html?assistantSid=ASxxxx3333&greeting=Welcome!&voiceId=en-US-Neural2-A

https://aia-to-flex-2154-dev.twil.io/channels/voice/incoming-call?AssistantSid=aia_asst_0191bed9-109f-7635-9b30-daa2e62bf358&greeting=Thanks%20for%20calling%20Lendi&voiceId=M7ya1YbaeFaPXljg9BpK
```

#### Route to Different Phone Numbers

```
# Support line
https://your-domain.twil.io/voice-client.html?destinationType=phone&phoneNumber=+15551234567

# Sales line
https://your-domain.twil.io/voice-client.html?destinationType=phone&phoneNumber=+15559876543
```

#### Route to Flex with Custom Attributes

```
# Include user context in Flex task
https://your-domain.twil.io/voice-client.html?destinationType=flex&userId=user123&department=sales&priority=high
```

### Supported URL Parameters

| Parameter | Description | Example |
|-----------|-------------|---------|
| `assistantSid` | AI Assistant SID to connect to | `ASxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx` |
| `greeting` | Custom greeting for AI Assistant | `Hello!%20How%20can%20I%20help?` |
| `voiceId` | Voice ID for AI Assistant | `en-US-Neural2-A` |
| `destinationType` | Routing type: `assistant`, `phone`, `flex`, `custom` | `assistant` |
| `phoneNumber` | Phone number to dial (E.164 format) | `+15551234567` |
| Any custom param | Passed to Flex task attributes | `userId=123&department=sales` |

### Priority Order

URL parameters take **priority** over environment variables:

1. **URL Parameter** (highest priority)
2. Environment Variable
3. Default Value

This means you can set defaults in your `.env` file and override them per-URL as needed.

### Example: Multi-User Deployment

Create different links for different users:

```html
<!-- Customer Support Agent -->
<a href="https://your-domain.twil.io/voice-client.html?assistantSid=ASxxxx1&greeting=Support%20line">
  Support Line
</a>

<!-- Sales Agent -->
<a href="https://your-domain.twil.io/voice-client.html?assistantSid=ASxxxx2&greeting=Sales%20team">
  Sales Line
</a>

<!-- Technical Support -->
<a href="https://your-domain.twil.io/voice-client.html?destinationType=flex&department=technical&priority=high">
  Tech Support (Flex)
</a>
```

### URL Encoding

Remember to URL-encode special characters in your parameters:
- Space: `%20` or `+`
- `!`: `%21`
- `?`: `%3F`

Or use JavaScript:
```javascript
const greeting = "Hello! How can I help?";
const url = `https://your-domain.twil.io/voice-client.html?greeting=${encodeURIComponent(greeting)}`;
```

## Routing Configuration

The Voice SDK call handler supports multiple routing strategies. Configure via the `VOICE_SDK_DESTINATION_TYPE` environment variable:

### AI Assistant (Default)

Route calls to a Twilio AI Assistant:

```bash
VOICE_SDK_DESTINATION_TYPE=assistant
VOICE_SDK_ASSISTANT_SID=your_assistant_sid
VOICE_SDK_GREETING=Hello! How can I help you today?
VOICE_SDK_VOICE_ID=en-US-Journey-O
```

### Phone Number

Route calls to a specific phone number:

```bash
VOICE_SDK_DESTINATION_TYPE=phone
VOICE_SDK_PHONE_NUMBER=+1234567890
```

### Flex

Route calls to your Flex contact center:

```bash
VOICE_SDK_DESTINATION_TYPE=flex
FLEX_WORKSPACE_SID=WSxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
FLEX_WORKFLOW_SID=WWxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### Custom

For custom TwiML logic, set to `custom` and modify the handler in `src/functions/voice/voice-sdk-call.protected.ts`.

## File Structure

```
aia-to-flex/
├── src/
│   ├── assets/
│   │   └── voice-client.html              # Voice client UI
│   └── functions/
│       └── voice/
│           ├── voice-token.ts             # Token generation (unprotected)
│           └── voice-sdk-call.protected.ts # Call handler (protected webhook)
└── .env                                    # Configuration
```

## Troubleshooting

### "Failed to fetch access token"

- Ensure the function is deployed correctly
- Check browser console for detailed error messages
- Verify the domain is correct in the fetch URL

### "Device error" or initialization fails

- Verify your API Key SID and Secret are correct
- Check that the TwiML App SID is correct
- Ensure microphone permissions are granted

### Call connects but no audio

- Check microphone/speaker permissions in browser
- Try a different browser (Chrome/Safari recommended)
- Ensure you're using HTTPS (required for microphone access)

### "Failed to connect"

- Verify the TwiML App Voice URL is configured correctly
- Check that the destination configuration is valid (Assistant SID, phone number, etc.)
- Review Twilio debugger logs for detailed error messages

### Mobile Browser Issues

- Ensure you're using HTTPS
- Grant microphone permissions when prompted
- Test on latest Chrome or Safari
- Some mobile browsers may require user interaction before audio works

## Security Considerations

### Token Function

The `voice-token.ts` function is **unprotected** to allow the web client to fetch tokens directly. In production, you should:

1. Add authentication (make it `.protected.ts`)
2. Implement user session validation
3. Add rate limiting
4. Consider generating tokens server-side with user authentication

### Call Handler

The `voice-sdk-call.protected.ts` is a protected webhook that requires Twilio authentication headers. This prevents unauthorized calls.

## Quick Reference: URL Parameter Examples

### Single Assistant Deployment
Set environment variables once, use simple URL:
```bash
# .env
VOICE_SDK_DESTINATION_TYPE=assistant
VOICE_SDK_ASSISTANT_SID=ASxxxxxxxxxxxx
```
```
https://your-domain.twil.io/voice-client.html
```

### Multi-Assistant Deployment
Override per URL:
```
# Different assistants for different teams
https://your-domain.twil.io/voice-client.html?assistantSid=ASxxxx1111
https://your-domain.twil.io/voice-client.html?assistantSid=ASxxxx2222
https://your-domain.twil.io/voice-client.html?assistantSid=ASxxxx3333
```

### Phone Dialing
```
https://your-domain.twil.io/voice-client.html?destinationType=phone&phoneNumber=+15551234567
```

### Flex with Context
```
https://your-domain.twil.io/voice-client.html?destinationType=flex&userId=12345&product=premium
```

## Next Steps

- Add user authentication to the token endpoint
- Customize the UI styling
- Add additional call controls (mute, hold, etc.)
- Implement call history/logging
- Add support for incoming calls
- Integrate with your existing user management system
- Generate unique URLs per user with custom routing parameters

## Support

For issues or questions:
- Check [Twilio Voice SDK Documentation](https://www.twilio.com/docs/voice/sdks/javascript)
- Review [Twilio Debugger](https://www.twilio.com/console/debugger) for call logs
- Visit [Twilio Support](https://support.twilio.com)
