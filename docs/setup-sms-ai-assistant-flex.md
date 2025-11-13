# Setting Up SMS to Route Through AI Assistant to Flex

This guide explains how to configure a Twilio phone number to route inbound SMS messages through an AI Assistant before routing to Flex agents.

## Prerequisites

- Twilio Flex account with Conversations enabled
- AI Assistant deployed and configured
- Phone number with SMS capabilities
- Messaging Service configured
- Conversations Service SID

## Configuration Overview

This guide covers **two integration approaches**:

### Option A: Conversations API (Recommended)
The routing flow works as follows:

1. SMS/WhatsApp arrives at phone number
2. Messaging Service routes to Conversations API
3. Conversations creates a new conversation (autocreation)
4. Webhook triggers unified handler for all events
5. Handler routes based on EventType:
   - onMessageAdded: AI Assistant processes and responds (if no Flex agent active)
   - onParticipantRemoved: Detects Flex agent departure and reactivates AI
6. AI Assistant hands off to Flex when needed (sets flexAgentActive flag)
7. Flex agent handles conversation (AI paused)
8. Flex agent leaves (onParticipantRemoved), AI resumes

**Webhook endpoint:**
- `/channels/conversations/handler` - Unified handler with event routing

**Event Types:** `onMessageAdded`, `onParticipantRemoved`

**Event Properties:** `Author`, `ConversationSid`, `ChatServiceSid`, `Body`, `Identity`, `EventType`

### Option B: Direct Messaging API
For simpler SMS/WhatsApp without Conversations overhead:

1. SMS/WhatsApp arrives at phone number
2. Webhook directly calls AI Assistant handler
3. AI Assistant processes and responds
4. AI Assistant hands off to Flex when needed

**Webhook endpoint:** `/channels/messaging/incoming`

**Event Properties:** `From`, `To`, `Body`

## Comparison: Which Option to Choose?

| Feature | Option A: Conversations API | Option B: Direct Messaging |
|---------|----------------------------|---------------------------|
| **Use Case** | WhatsApp, multi-channel, complex flows | Simple SMS |
| **Webhook** | `/channels/conversations/handler` | `/channels/messaging/incoming` |
| **Configuration** | Phone → Messaging Service → Conversations | Phone → Direct webhook |
| **Event Types** | `onMessageAdded`, `onParticipantRemoved` | N/A |
| **Event Properties** | `Author`, `ConversationSid`, `ChatServiceSid`, `Body`, `Identity` | `From`, `To`, `Body` |
| **Session Format** | `conversations__SERVICE_SID/CONVERSATION_SID` | `messaging__TO/UUID` |
| **Response Handler** | `/channels/conversations/response` | `/channels/messaging/response` |
| **Debug Logging** | ✓ Comprehensive (`[handler]` prefix) | ✗ None |
| **Flex Integration** | ✓ Excellent (with AI pause/resume) | ✓ Basic |
| **Multi-channel** | ✓ Yes | ✗ No |
| **Setup Steps** | More (Steps 1-3) | Fewer (Step 1 only) |
| **Best For** | Production WhatsApp & SMS with Flex | Quick SMS-only setup |

## Step 1: Configure Phone Number

### For Option A (Conversations API):

1. Go to **Phone Numbers** → **Manage** → **Active Numbers** in Twilio Console
2. Select your phone number
3. Under **Messaging Configuration**:
   - **Configure with**: "Webhooks, TwiML Bins, Functions, Studio, or Proxy"
   - **Messaging Service**: Select your messaging service
   - **A message comes in**: Leave **blank/empty** (critical - allows Messaging Service to handle routing)
4. Click **Save**

### For Option B (Direct Messaging):

1. Go to **Phone Numbers** → **Manage** → **Active Numbers** in Twilio Console
2. Select your phone number
3. Under **Messaging Configuration**:
   - **Configure with**: "Webhooks, TwiML Bins, Functions, Studio, or Proxy"
   - **A message comes in**: `https://[your-service].twil.io/channels/messaging/incoming`
   - **Method**: POST
4. Click **Save**

## Step 2: Add Phone Number to Messaging Service (Option A Only)

**Note:** Skip this step if using Option B (Direct Messaging).

### Via Console:
1. Go to **Messaging** → **Services** → Select your service
2. Click **Senders** → **Add Senders**
3. Select your phone number
4. Click **Add**

### Via CLI:
```bash
twilio api:messaging:v1:services:phone-numbers:create \
  --service-sid <MESSAGING_SERVICE_SID> \
  --phone-number-sid <PHONE_NUMBER_SID>
```

## Step 3: Create Conversations Address (Option A Only)

**Note:** Skip this step if using Option B (Direct Messaging).

This is the critical step that connects SMS to your AI Assistant via Conversations API.

### Via Console:
1. Navigate to **Messaging** → **Conversations** → **Manage** → **Addresses**
   - Or go to: `https://console.twilio.com/us1/develop/conversations/channels/addresses`
2. Click **Add an Address**
3. Configure:
   - **Type**: SMS
   - **Phone Number**: Select your phone number
   - **Friendly Name**: (optional) e.g., "AI Assistant Address"

   **Auto-creation Settings:**
   - **Enable Auto-creation**: Toggle ON
   - **Conversations Service**: Select your Conversations Service SID

   **Integration Type:**
   - Select **Webhook** (not Studio Flow)

   **Webhook Configuration:**
   - **Webhook URL**: Your AI Assistant webhook URL
     ```
     https://your-function.twil.io/channels/conversations/handler?AssistantSid=YOUR_ASSISTANT_SID
     ```
   - **Webhook Method**: POST
   - **Webhook Filters**: Check **both** "onMessageAdded" and "onParticipantRemoved"

   **Important:**
   - The AssistantSid query parameter is optional (uses environment variable if not provided) but recommended
   - **Both webhook filters are required** for proper AI handoff management (pause during Flex, resume when agent leaves)

4. Click **Save**

### Via CLI:
```bash
twilio api:conversations:v1:configuration:addresses:create \
  --type sms \
  --address "<PHONE_NUMBER>" \
  --friendly-name "AI Assistant Address" \
  --auto-creation.enabled \
  --auto-creation.type webhook \
  --auto-creation.conversation-service-sid <CONVERSATION_SERVICE_SID> \
  --auto-creation.webhook-url "https://your-function.twil.io/channels/conversations/handler?AssistantSid=YOUR_ASSISTANT_SID" \
  --auto-creation.webhook-method POST \
  --auto-creation.webhook-filters onMessageAdded onParticipantRemoved
```

## Step 4: Verify Configuration

### Check Phone Number:
```bash
twilio api:core:incoming-phone-numbers:fetch --sid <PHONE_NUMBER_SID>
```

Verify:
- `smsUrl` is empty
- Number is assigned to correct Messaging Service

### Check Conversations Address:
```bash
twilio api:conversations:v1:configuration:addresses:list
```

Verify:
- Address exists for your phone number
- `autoCreation.enabled` is true
- `autoCreation.type` is "webhook"
- `webhook_url` points to your unified handler
- `webhook_filters` includes both "onMessageAdded" and "onParticipantRemoved"

## Step 5: Test

1. Send an SMS to your configured phone number
2. Verify:
   - AI Assistant receives the webhook
   - AI Assistant responds
   - Conversation is created in Conversations API
   - AI Assistant can successfully hand off to Flex

## Troubleshooting

### Messages not reaching AI Assistant
- Verify phone number's `smsUrl` is blank
- Check phone number is in Messaging Service
- Verify Conversations Address exists for the number
- Check AI Assistant webhook URL is correct and accessible

### AI Assistant not creating Flex interactions
- Verify your AI Assistant has correct Flex configuration
- Check Interactions API credentials
- Review AI Assistant logs for handoff errors

## Key Integration Points

The configuration creates one of these flows:

### Option A: Conversations API Flow

```
SMS/WhatsApp Message
    ↓
Phone Number (no smsUrl)
    ↓
Messaging Service (default for Conversations)
    ↓
Conversations API (autocreation enabled)
    ↓
Webhook → /channels/conversations/handler
    ↓
Event Router (based on EventType)
    ├─ onMessageAdded → AI Assistant (if no Flex agent active)
    │   ↓
    │   Response via Conversations API
    │
    └─ onParticipantRemoved → Check for Flex agent departure
        ↓
        Reactivate AI if no Flex agents remain
    ↓
Flex Interaction (when handoff triggered)
    ├─ Creates task
    └─ Sets flexAgentActive flag (AI pauses)
    ↓
TaskRouter → Agent (handles conversation)
    ↓
Agent leaves → onParticipantRemoved → AI resumes
```

### Option B: Direct Messaging Flow

```
SMS/WhatsApp Message
    ↓
Phone Number (with webhook configured)
    ↓
Webhook → /channels/messaging/incoming
    ↓
AI Assistant (processes with From, To, Body)
    ↓
Response via Messaging API (TwiML)
    ↓
Flex Interaction (when handoff triggered)
    ↓
TaskRouter → Agent
```

## Important Notes

### For Option A (Conversations API):
- **Do not set an smsUrl** on the phone number - it will bypass the Messaging Service
- The Messaging Service must be configured as the default for your Conversations
- **Both webhook filters required**: "onMessageAdded" and "onParticipantRemoved"
  - onMessageAdded: Triggers for every new message (AI processes if no Flex agent active)
  - onParticipantRemoved: Detects when Flex agent leaves to reactivate AI
- The ConversationSid links everything together from SMS through to Flex
- Session ID format: `conversations__SERVICE_SID/CONVERSATION_SID`
- The unified handler includes comprehensive debug logging with `[handler]` prefix for easier troubleshooting
- Flex agent detection: Worker identities start with "WK" prefix
- Conversation attributes track state via `flexAgentActive` flag

### For Option B (Direct Messaging):
- **Set the smsUrl** on the phone number to point to your webhook
- No Messaging Service or Conversations configuration needed
- Webhook receives standard SMS webhook parameters (`From`, `To`, `Body`)
- Session ID format: `messaging__TO/UUID`
- Uses cookie-based session management
- Returns TwiML responses
