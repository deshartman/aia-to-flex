# Twilio AI Assistant to Flex Integration

This project provides serverless functions to integrate Twilio AI Assistants with Flex, enabling AI-powered conversations across multiple channels (SMS, WhatsApp, Voice, Web Chat, and Conversations) with seamless handover to human agents.

## Features

- AI-powered conversations through Twilio AI Assistants
- Multi-channel support: SMS, WhatsApp, Voice, Flex Web Chat, and Twilio Conversations
- Seamless handover from AI to Flex human agents
- Outbound calling initiated by AI Assistant with custom greetings
- SMS verification code sending and validation
- Context persistence using Twilio Sync for multi-session conversations
- TypeScript-based Twilio Functions
- Session management for messaging channels
- Support for Flex Webchat integration via Studio
- Customizable voice greetings and voice IDs for voice calls

## Prerequisites

- Node.js 22.x (see `.nvmrc`)
- Twilio account with:
  - Flex enabled
  - AI Assistants access
  - Conversations API access

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env` file based on the `.env.example` template:

```bash
cp .env.example .env
```

Edit the `.env` file and fill in your Twilio credentials:

```bash
# Required
ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
AUTH_TOKEN=your_auth_token_here
FLEX_WORKSPACE_SID=WSxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
FLEX_WORKFLOW_SID=WWxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Required for outbound calls and SMS verification
TWILIO_MOBILE_NUMBER=+1xxxxxxxxxx

# Optional for context persistence (Twilio Sync)
SYNC_SERVICE_SID=
SYNC_MAP_NAME=BrokerContext

# Will be set after first deployment
DOMAIN_NAME=
```

### 3. Build the Project

Build TypeScript files and copy assets to the `dist` directory:

```bash
npm run build
```

### 4. Run Locally

Start the local development server:

```bash
npm start
```

This will:
- Automatically run `npm run build` first (via prestart script)
- Start the server on port 3000 (default)
- Make functions available at `http://localhost:3000/`

### 5. Deploy to Twilio

Deploy to your Twilio account:

```bash
npm run deploy
```

After deployment:
1. Note the domain name from the deployment output (e.g., `aia-to-flex-XXXX-dev.twil.io`)
2. Update your `.env` file with the `DOMAIN_NAME` value
3. Redeploy to ensure the domain is properly configured:
   ```bash
   npm run deploy
   ```

## Twilio Configuration

### 1. Create an AI Assistant

1. Go to the [Twilio AI Assistants Console](https://console.twilio.com/us1/develop/ai-assistants/assistants)
2. Click "Create new Assistant"
3. Configure your assistant with:
   - Instructions and knowledge base
   - Tools (including the Flex handover tool)
4. Test using the built-in Simulator
5. Copy your Assistant SID (starts with `aia_asst_`) to your `.env` file

### 2. Configure Flex

1. Go to [Flex TaskRouter Workspaces](https://console.twilio.com/us1/develop/flex/manage/task-assignment/workspaces)
2. Select your Flex workspace
3. Copy the Workspace SID to `.env` as `FLEX_WORKSPACE_SID`
4. Navigate to Workflows within the workspace
5. Copy your desired Workflow SID to `.env` as `FLEX_WORKFLOW_SID`

### 3. Configure AI Assistant Tools

Configure the tools your AI Assistant can use during conversations:

#### Flex Handover Tool

1. In your AI Assistant configuration, add a new tool
2. Configure it as follows:
   - Name: `flex-handover` (or your preferred name)
   - Description: "Transfer the conversation to a human agent in Flex"
   - Method: `POST`
   - URL: `https://YOUR_DOMAIN_NAME/tools/flex-handover`
   - Replace `YOUR_DOMAIN_NAME` with your deployment domain

#### Outbound Call Tool

Allows the AI Assistant to initiate outbound phone calls.

1. Ensure `TWILIO_MOBILE_NUMBER` is configured in your `.env` file (required for caller ID)
2. In your AI Assistant configuration, add a new tool
3. Configure it as follows:
   - Name: `outbound-call` (or your preferred name)
   - Description: "Initiate an outbound phone call with an AI assistant greeting"
   - Method: `POST`
   - URL: `https://YOUR_DOMAIN_NAME/tools/outbound-call`
   - Parameters:
     - `number` (required): The phone number to call (E.164 format)
     - `greeting` (required): The initial greeting message for the call
     - `AssistantSid` (required): The AI Assistant SID to use for the call

#### SMS Verification Tools

Allows the AI Assistant to send and verify SMS verification codes.

1. Ensure `TWILIO_MOBILE_NUMBER` is configured in your `.env` file (required for sending SMS)
2. In your AI Assistant configuration, add these tools:

**Send Verification Code:**
   - Name: `verify-send`
   - Description: "Send an SMS verification code to a phone number"
   - Method: `POST`
   - URL: `https://YOUR_DOMAIN_NAME/tools/verify-send`
   - Parameters:
     - `from` (required): The phone number to send the verification code to

**Verify Code:**
   - Name: `verify-code`
   - Description: "Verify an SMS verification code"
   - Method: `POST`
   - URL: `https://YOUR_DOMAIN_NAME/tools/verify-code`
   - Parameters:
     - `code` (required): The verification code to check

#### Context Persistence Tools (Twilio Sync)

Allows the AI Assistant to save and retrieve conversation context across multiple sessions using Twilio Sync.

1. **Optional Configuration** - Add to your `.env` file:
   ```bash
   # Leave SYNC_SERVICE_SID empty to use the default Sync service
   SYNC_SERVICE_SID=
   SYNC_MAP_NAME=BrokerContext
   ```

2. In your AI Assistant configuration, add these tools:

**Save Context:**
   - Name: `save-sync-context`
   - Description: "Save conversation context for a customer by their phone number"
   - Method: `POST`
   - URL: `https://YOUR_DOMAIN_NAME/tools/save-sync-context`
   - Parameters:
     - `number` (required): Customer phone number (used as storage key)
     - `context` (required): Context text to save (e.g., conversation summary, customer details)

**Read Context:**
   - Name: `read-sync-context`
   - Description: "Retrieve saved conversation context for a customer by their phone number"
   - Method: `POST`
   - URL: `https://YOUR_DOMAIN_NAME/tools/read-sync-context`
   - Parameters:
     - `number` (required): Customer phone number (used as storage key)

**Notes:**
- Context is stored with a 24-hour TTL (time-to-live) and expires automatically
- The Sync Map named "BrokerContext" will be created automatically on first use
- Each customer's context is keyed by their phone number for easy retrieval across sessions
- Context includes a timestamp for tracking when it was last updated

### 4. Set Up Channel Integration

Choose one or more channels to connect:

#### Option A: Twilio Conversations (Recommended for WhatsApp & Multi-Channel)

Supports multi-channel (SMS, WhatsApp, Chat) and Flex handoffs. **Use this for WhatsApp integration.**

1. Go to [Conversations Services](https://console.twilio.com/us1/develop/conversations/manage/services)
2. Select your Conversations Service (or create one)
3. Configure webhooks:
   - Method: `POST`
   - URL: `https://YOUR_DOMAIN_NAME/channels/conversations/handler?AssistantSid=YOUR_ASSISTANT_SID`
   - Webhook Filters: Check both "onMessageAdded" and "onParticipantRemoved"
   - This unified handler routes all Conversations API events and includes:
     - Automatic Flex agent detection and AI pause during human handoff
     - AI reactivation when Flex agents leave the conversation
     - Comprehensive logging for debugging

#### Option B: Direct SMS Integration

For direct SMS without Conversations API:

1. Go to [Phone Numbers](https://console.twilio.com/us1/develop/phone-numbers/manage/active)
2. Select your SMS-capable number
3. Under "Messaging Configuration":
   - Configure With: `Webhooks, TwiML Bins, Functions, Studio...`
   - When a message comes in: `https://YOUR_DOMAIN_NAME/channels/messaging/incoming`
   - Method: `POST`

#### Option C: Direct WhatsApp (Legacy)

For standalone WhatsApp without Conversations API:

1. Go to [WhatsApp Senders](https://console.twilio.com/us1/develop/sms/senders/whatsapp-senders)
2. Select your WhatsApp sender or use the Sandbox
3. Configure webhook:
   - When a message comes in: `https://YOUR_DOMAIN_NAME/channels/messaging/incoming`
   - Method: `POST`

**Note:** For new WhatsApp integrations, use Option A (Conversations API) instead.

#### Option D: Voice

For incoming voice calls handled by AI Assistant:

1. Go to [Phone Numbers](https://console.twilio.com/us1/develop/phone-numbers/manage/active)
2. Select your voice-capable phone number
3. Under "Voice Configuration":
   - Configure With: `Webhooks, TwiML Bins, Functions, Studio...`
   - When a call comes in: `https://YOUR_DOMAIN_NAME/channels/voice/incoming-call?AssistantSid=YOUR_ASSISTANT_SID&greeting=YOUR_GREETING&voiceId=VOICE_ID`
   - Method: `POST`
4. URL Parameters (all optional):
   - `AssistantSid`: Your AI Assistant SID (defaults to value from `.env`)
   - `greeting`: Custom greeting message (e.g., "Thanks for calling! How can I help you?")
   - `voiceId`: Voice ID to use for the assistant (e.g., "en-US-Journey-O", "en-US-Neural2-A")
   - If parameters are not provided, defaults from the function will be used

**Note:** You can also use the setup page at `https://YOUR_DOMAIN_NAME/index.html` to generate the webhook URL with your custom greeting and voice ID.

#### Option E: Flex Webchat

For pre-agent AI handling in Flex Webchat, use the Conversations API approach (Option A) with the unified handler. The handler automatically detects all conversation types including Flex webchat.

## Available Functions

### Channel Handlers

#### Conversations API
- `/channels/conversations/handler` - **Unified handler** for all Conversations API webhook events
  - Routes events based on EventType: "onMessageAdded", "onParticipantRemoved"
  - Automatic Flex agent detection with AI pause during human handoff
  - AI reactivation when Flex agents leave the conversation
  - Handles session management via Conversations
  - Comprehensive logging for debugging
  - Supports all channels: WhatsApp, SMS, Chat, Flex Webchat
- `/channels/conversations/response` - Processes AI Assistant responses and sends via Conversations API

#### Direct Messaging API
- `/channels/messaging/incoming` - Handles direct SMS/WhatsApp messages (without Conversations API)
  - Uses traditional messaging webhooks
  - Session management via cookies
  - Returns TwiML responses
- `/channels/messaging/response` - Processes AI Assistant responses and sends via Messaging API

#### Voice
- `/channels/voice/incoming-call` - Voice channel handler with customizable greeting and voice ID (protected)

### Understanding Conversations API vs Direct Messaging

This project supports two different Twilio messaging approaches:

#### Conversations API (Recommended)
- **Use for:** Multi-channel support, WhatsApp, complex messaging flows, Flex integration
- **Event Types:** `onMessageAdded`, `onParticipantRemoved` (routed automatically)
- **Event Properties:** `Author`, `ConversationSid`, `ChatServiceSid`, `ParticipantSid`, `Identity`
- **Session Format:** `conversations__serviceSid/conversationSid`
- **Webhook:** `/channels/conversations/handler`
- **Response Handler:** `/channels/conversations/response`
- **Features:**
  - Unified conversation across multiple channels
  - Automatic Flex agent detection and AI handoff management
  - Rich participant management
  - Comprehensive debug logging

#### Direct Messaging API
- **Use for:** Simple SMS/WhatsApp without Conversations overhead
- **Event Properties:** `From`, `To`, `Body`
- **Session Format:** `messaging__to/uuid` (with cookies)
- **Webhook:** `/channels/messaging/incoming`
- **Response Handler:** `/channels/messaging/response`
- **Features:**
  - Simpler setup for basic messaging
  - TwiML response support
  - Cookie-based session management

### Tools

AI Assistant tools that can be called during conversations:

- `/tools/flex-handover` - Transfers conversations to Flex human agents
- `/tools/outbound-call` - Initiates outbound phone calls with AI Assistant greeting
- `/tools/verify-send` - Sends SMS verification codes to phone numbers
- `/tools/verify-code` - Verifies SMS verification codes
- `/tools/save-sync-context` - Saves conversation context to Twilio Sync by phone number
- `/tools/read-sync-context` - Retrieves saved conversation context from Twilio Sync by phone number

### Utilities

- `/conversations/create-conversation` - Creates new Conversations

## Development

### Project Structure

```
aia-to-flex/
├── src/
│   ├── functions/
│   │   ├── channels/         # Channel-specific handlers
│   │   │   ├── conversations/
│   │   │   │   ├── handler.ts                 # Unified Conversations API webhook handler
│   │   │   │   └── response.ts                # AI responses via Conversations API
│   │   │   ├── messaging/
│   │   │   │   ├── incoming.protected.ts      # Direct SMS/WhatsApp handler
│   │   │   │   └── response.ts                # AI responses via Messaging API
│   │   │   └── voice/
│   │   │       └── incoming-call.protected.ts # Voice handler
│   │   ├── tools/            # AI Assistant tools
│   │   │   ├── flex-handover.ts
│   │   │   ├── outbound-call.ts
│   │   │   ├── verify-send.ts
│   │   │   ├── verify-code.ts
│   │   │   ├── save-sync-context.ts
│   │   │   └── read-sync-context.ts
│   │   └── conversations/    # Conversation utilities
│   │       └── create-conversation.ts
│   ├── assets/               # Shared utilities
│   │   └── utils.private.ts
│   └── types/                # TypeScript type definitions
│       ├── twilio.d.ts
│       ├── events.d.ts
│       └── utils.d.ts
├── dist/                     # Built output (generated)
├── .env                      # Environment variables (not in git)
├── .env.example              # Environment variables template
└── package.json
```

### NPM Scripts

- `npm test` - Type-check TypeScript without emitting files
- `npm run build` - Build TypeScript and copy assets to dist/
- `npm start` - Build and run locally (with auto-rebuild)
- `npm run deploy` - Build and deploy to Twilio

### Protected Functions

Functions with `.protected.ts` extension require Twilio authentication headers when called. These are:
- `/channels/messaging/incoming.protected.ts` - Direct messaging webhook handler
- `/channels/voice/incoming-call.protected.ts` - Voice call handler

Note: The unified Conversations handler (`handler.ts`) does not use the `.protected` extension but is still secured by Twilio's webhook signature validation.

### Private Assets

Files with `.private.ts` extension (like `utils.private.ts`) are not publicly accessible and can only be imported by other functions.

### Debug Logging

The unified `/channels/conversations/handler` includes comprehensive logging:
- All logs are prefixed with `[handler]`, `[handler:messageAdded]`, or `[handler:participantRemoved]` for easy filtering
- Logs include:
  - Event type routing
  - Incoming message details (author, conversation SID, message preview)
  - Assistant SID retrieval
  - Flex agent detection and handoff state changes
  - Participant removal events and AI reactivation
  - Request body preparation
  - Send status (success/failure with error details)

## Troubleshooting

### Check Function Logs

View logs in the Twilio Console:
1. Go to [Functions Logs](https://console.twilio.com/us1/develop/functions/logs)
2. Enable Live Logs for real-time debugging

### Common Issues

**Issue: AI Assistant not responding**
- Verify `ASSISTANT_SID` is correct in `.env`
- Check AI Assistant is active in the Console
- Review Function logs for errors

**Issue: Flex handover not working**
- Verify `FLEX_WORKSPACE_SID` and `FLEX_WORKFLOW_SID` are correct
- Ensure the Flex handover tool is configured in your AI Assistant
- Check that Flex agents are available

**Issue: "Missing x-session-id header" error**
- Ensure the channel webhook is properly configured
- Verify the conversation is using the Conversations API

**Issue: Webhook not receiving messages**
- Verify webhook URLs match your deployed domain
- Check webhook configuration in Twilio Console
- Ensure HTTPS is used (required by Twilio)
- Verify you're using the correct webhook endpoint:
  - Use `/channels/conversations/handler` for Conversations API (all channels)
  - Use `/channels/messaging/incoming` for direct SMS/WhatsApp messaging
- Ensure webhook filters include both "onMessageAdded" and "onParticipantRemoved" for Conversations API

**Issue: Getting errors about missing From/To or Author/ConversationSid**
- This indicates a mismatch between the webhook endpoint and the integration type:
  - Conversations API events have `Author`, `ConversationSid`, `ChatServiceSid`, `EventType`
  - Direct messaging events have `From`, `To`
- Check debug logs (prefixed with `[handler]`) to see what event properties are available
- Use the appropriate webhook endpoint for your integration type

**Issue: AI not resuming after Flex agent leaves**
- Verify webhook filters include "onParticipantRemoved" event
- Check logs for `[handler:participantRemoved]` entries
- Ensure Flex agents have Worker identity (starts with "WK")
- Review conversation attributes to confirm `flexAgentActive` flag is being updated

**Issue: Voice calls not connecting to AI Assistant**
- Verify the voice webhook URL is correctly configured on your phone number
- Check that the `AssistantSid` parameter is correct (or set in `.env`)
- Test the webhook URL in the Function logs
- Ensure the phone number has voice capabilities enabled

**Issue: Custom voice greeting or voice ID not working**
- Verify the `greeting` and `voiceId` parameters are URL-encoded in the webhook
- Check that the voice ID is valid (see [Twilio Voices](https://www.twilio.com/docs/voice/twiml/say/text-speech#available-voices-and-languages))
- Use the setup page at `/index.html` to generate the correct webhook URL

**Issue: Sync context tools not working**
- Verify the Sync Map "BrokerContext" exists or will be created automatically on first use
- Check `SYNC_SERVICE_SID` in `.env` (can be left empty to use default service)
- Review Function logs for `[SaveSyncContext]` or `[ReadSyncContext]` errors
- Ensure phone numbers are in E.164 format (e.g., +1234567890)
- Context has a 24-hour TTL - verify you're not trying to read expired context

### Enable Debug Logging

Functions include extensive logging with prefixes like `[flex-handover]` and `[messageAdded]` for easy filtering.

## Security Notes

- Never commit your `.env` file to version control
- Rotate your `AUTH_TOKEN` regularly
- Use protected functions for sensitive endpoints
- Review Twilio [security best practices](https://www.twilio.com/docs/usage/security)

## Additional Resources

- [Twilio AI Assistants Documentation](https://www.twilio.com/docs/ai-assistants)
- [Twilio Flex Documentation](https://www.twilio.com/docs/flex)
- [Twilio Conversations Documentation](https://www.twilio.com/docs/conversations)
- [Twilio Functions Documentation](https://www.twilio.com/docs/serverless/functions-assets)
- [Project Setup Guide](https://ai-assistants-samples1-6406-dlkezi.twil.io/index.html)

## License

Private - Not for redistribution
