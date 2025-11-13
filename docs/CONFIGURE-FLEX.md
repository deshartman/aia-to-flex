# Configuring Flex Handover with AI Assistant

This guide documents the configuration required to enable AI Assistant to hand over SMS conversations to Twilio Flex agents.

## Architecture Overview

The handover flow supports two integration paths:

### Option A: Conversations API Flow (Recommended)

```
SMS/WhatsApp Message
    ↓
Phone Number
    ↓
Messaging Service
    ↓
Conversations API (autocreation)
    ↓
Webhook → /channels/conversations/handler
    ↓
Event Router (based on EventType)
    ├─ onMessageAdded → AI Assistant (if no Flex agent active)
    └─ onParticipantRemoved → Check for Flex agent departure
    ↓
User requests agent → AI Assistant calls flex-handover tool
    ↓
Flex Interaction API (creates task + sets flexAgentActive flag)
    ↓
TaskRouter → Flex Agent (AI pauses during human conversation)
    ↓
Agent leaves → onParticipantRemoved → AI reactivates
```

### Option B: Direct Messaging Flow

```
SMS/WhatsApp Message
    ↓
Phone Number
    ↓
Webhook → /channels/messaging/incoming
    ↓
AI Assistant (processes message)
    ↓
User requests agent → AI Assistant calls flex-handover tool
    ↓
Flex Interaction API (creates task)
    ↓
TaskRouter → Flex Agent
```

## Prerequisites

- Twilio Flex account with Conversations enabled
- AI Assistant deployed and configured
- Phone number with SMS capabilities
- Messaging Service configured
- Conversations Service SID
- Flex Workspace SID and Workflow SID
- Serverless functions deployed to Twilio

## Required Components

### 1. Serverless Functions

Deploy the following functions to Twilio:

**Conversations API Handlers:**
- **handler** - Unified handler for all Conversations API webhook events
  - Routes events based on EventType ("onMessageAdded", "onParticipantRemoved")
  - Manages Flex agent detection and AI handoff state
  - Comprehensive logging for debugging
- **response** - Handles AI Assistant responses and sends them back via Conversations API

**Direct Messaging Handlers:**
- **messaging/incoming** - Handles direct SMS/WhatsApp webhooks (without Conversations API)
- **messaging/response** - Handles AI Assistant responses via Messaging API

**Tools:**
- **flex-handover** - Creates Flex interactions to transfer conversations to agents and sets flexAgentActive flag

### 2. Dependencies

Ensure `serverless/package.json` includes:

```json
{
  "dependencies": {
    "twilio": "^5.3.2",
    "@twilio/runtime-handler": "^1.3.0"
  }
}
```

The `@twilio/runtime-handler` is critical for accessing HTTP headers in deployed functions.

## Configuration Steps

### Step 1: Deploy Serverless Functions

```bash
cd serverless
npm install
twilio serverless:deploy
```

Note the deployment URL (e.g., `https://flex-add-participant-serverless-3319-dev.twil.io`)

### Step 2: Choose Your Integration Approach

You have two options for integrating with the AI Assistant:

#### Option A: Conversations API (Recommended for Multi-Channel & WhatsApp)

**Best for:** WhatsApp, multi-channel support, complex messaging flows, better Flex integration

**Features:**
- Unified conversation across multiple channels
- Rich participant management
- Automatic Flex agent detection and AI pause during handoff
- AI reactivation when Flex agents leave
- Comprehensive debug logging with `[handler]` prefix
- Better Flex handover experience

**Event Types:**
- `onMessageAdded`: New message in conversation
- `onParticipantRemoved`: Participant leaves conversation (for Flex agent detection)

**Event Properties:**
- `Author`: Participant's address (e.g., "whatsapp:+1234567890")
- `ConversationSid`: Conversation identifier
- `ChatServiceSid`: Service SID
- `Body`: Message content
- `Identity`: Participant identity (for removal events)

**Session Format:** `conversations__SERVICE_SID/CONVERSATION_SID`

#### Option B: Direct Messaging API

**Best for:** Simple SMS/WhatsApp without Conversations overhead

**Features:**
- Simpler setup for basic messaging
- TwiML response support
- Cookie-based session management

**Event Properties:**
- `From`: Sender phone number
- `To`: Receiver phone number
- `Body`: Message content

**Session Format:** `messaging__TO/UUID`

### Quick Comparison

| Feature | Conversations API | Direct Messaging |
|---------|-------------------|------------------|
| **Best For** | WhatsApp, multi-channel, Flex integration | Simple SMS without overhead |
| **Webhook** | `/channels/conversations/handler` | `/channels/messaging/incoming` |
| **Event Types** | `onMessageAdded`, `onParticipantRemoved` | N/A |
| **Event Props** | `Author`, `ConversationSid`, `ChatServiceSid`, `Identity` | `From`, `To`, `Body` |
| **Session Format** | `conversations__SERVICE_SID/CONVERSATION_SID` | `messaging__TO/UUID` |
| **Debug Logging** | Yes (`[handler]` prefix) | No |
| **Response Type** | JSON (Conversations API) | TwiML |
| **Session Mgmt** | Via Conversations | Cookie-based |
| **Flex Handover** | Full integration with AI pause/resume | Basic integration |
| **Setup Complexity** | Moderate (requires Conversations config) | Simple (direct webhook) |

### Step 3: Configure Webhook (Choose Based on Option Above)

#### Option A: Conversations API Webhook

Navigate to **Flex** → **Messaging** in Twilio Console.

Configure the SMS address with:

- **Address type**: SMS
- **Phone Number**: Your Twilio phone number (e.g., +61468064496)
- **Address friendly name**: Descriptive name (e.g., "Hoons")
- **Integration type**: Webhook
- **Webhook URL**:
  ```
  https://[your-service].twil.io/channels/conversations/handler?AssistantSid=[YOUR_ASSISTANT_SID]
  ```
- **Webhook Filters**: Check **both** "onMessageAdded" and "onParticipantRemoved"

**Example:**
```
https://aia-to-flex-2154-dev.twil.io/channels/conversations/handler?AssistantSid=aia_asst_0191bed9-109f-7635-9b30-daa2e62bf358
```

**Important:** The `AssistantSid` query parameter is optional (will use environment variable if not provided), but recommended for clarity. **Both webhook filters are required** for proper AI handoff management.

![Flex Conversations Address Configuration](screenshots/flex-address-config.png)

**Via CLI:**

```bash
twilio api:conversations:v1:configuration:addresses:update \
  --sid [ADDRESS_SID] \
  --auto-creation.type webhook \
  --auto-creation.enabled \
  --auto-creation.webhook-url "https://[your-service].twil.io/channels/conversations/handler?AssistantSid=[YOUR_ASSISTANT_SID]" \
  --auto-creation.webhook-method POST \
  --auto-creation.webhook-filters onMessageAdded onParticipantRemoved
```

#### Option B: Direct Messaging Webhook

Navigate to **Phone Numbers** → **Manage** in Twilio Console.

Select your phone number and configure:

- **Messaging Configuration**
- **Configure With**: Webhooks, TwiML Bins, Functions, Studio...
- **When a message comes in**:
  ```
  https://[your-service].twil.io/channels/messaging/incoming
  ```
- **Method**: POST

**Example:**
```
https://flex-add-participant-serverless-3319-dev.twil.io/channels/messaging/incoming
```

### Step 4: Configure AI Assistant Tool

Navigate to **AI Assistants** → **Tools** in Twilio Console.

Create or edit the "Flex Handover" tool with:

- **Name**: Flex Handover
- **Description**:
  ```
  You MUST use this if you don't know how to fulfill the request to let another
  customer service agent handle the conversation.
  ```
- **HTTP Method**: POST
- **Webhook URL**:
  ```
  https://[your-service].twil.io/tools/flex-handover?FlexWorkspaceSid=[workspace-sid]&FlexWorkflowSid=[workflow-sid]
  ```
- **Input Schema**: `{}`
- **Authorization Provider**: None

**Example:**
```
https://flex-add-participant-serverless-3319-dev.twil.io/tools/flex-handover?FlexWorkspaceSid=WS5e72dc5a78882d1c1dfdc5be47d985c7&FlexWorkflowSid=WWae7852c3d692e2b538335c9eb678d931
```

![AI Assistant Tool Configuration](screenshots/ai-assistant-tool-config.png)

### Step 5: Set Environment Variables

Configure the following in your serverless `.env` file:

```env
ACCOUNT_SID=your_account_sid
AUTH_TOKEN=your_auth_token
FLEX_WORKSPACE_SID=WS5e72dc5a78882d1c1dfdc5be47d985c7
FLEX_WORKFLOW_SID=WWae7852c3d692e2b538335c9eb678d931
```

## How It Works

### Message Flow

1. **SMS Arrives**: User sends SMS to your Twilio number
2. **Conversations Creates Session**: Auto-creation creates a conversation
3. **Webhook Triggers**: `onMessageAdded` triggers your messageAdded function
4. **AI Processing**: Function sends message to AI Assistant with:
   - `body`: The message text
   - `identity`: User identity (e.g., `user_id:+61401277115`)
   - `session_id`: Conversation identifier (e.g., `conversations__SERVICE_SID/CONVERSATION_SID`)
   - `webhook`: Callback URL for AI response

5. **AI Response**: AI Assistant processes and responds via the response function
6. **Handover Request**: When user asks for an agent, AI calls flex-handover tool

### Flex Handover Flow

When the AI Assistant calls the flex-handover tool:

1. **Headers Received**: Twilio automatically sends:
   - `X-Session-Id`: The conversation session identifier
   - `X-Identity`: The user identity
   - `X-Twilio-Signature`: Security signature

2. **Session Parsing**: Function extracts:
   - Service SID from session ID
   - Conversation SID from session ID
   - User identity and channel type

3. **Flex Interaction Created**: Function calls Flex Interactions API to create a task:
   ```javascript
   {
     channel: {
       type: "sms", // or "whatsapp", "web"
       initiated_by: "customer",
       properties: {
         media_channel_sid: conversationsSid
       }
     },
     routing: {
       properties: {
         workspace_sid: FLEX_WORKSPACE_SID,
         workflow_sid: FLEX_WORKFLOW_SID,
         task_channel_unique_name: "chat",
         attributes: {
           from: "+61401277115",
           customerName: "+61401277115",
           customerAddress: "+61401277115"
         }
       }
     }
   }
   ```

4. **Task Routed**: TaskRouter routes the task to available Flex agents
5. **Agent Accepts**: Agent sees the conversation and can respond

## Verification

### Check Conversations Address Configuration

```bash
twilio api:conversations:v1:configuration:addresses:list
```

Verify:
- Address exists for your phone number
- `autoCreation.enabled` is true
- `autoCreation.type` is "webhook"
- `webhook_url` points to deployed handler function
- `webhook_filters` includes both "onMessageAdded" and "onParticipantRemoved"

### Check AI Assistant Tool

In the AI Assistants console:
1. Navigate to your Assistant
2. Click "Tools"
3. Verify "Flex Handover" tool exists
4. Verify webhook URL points to deployed function
5. Verify description is clear about when to use it

### Test the Flow

1. Send "Hi" to your SMS number
2. Verify AI Assistant responds
3. Send "Hand me over to an agent"
4. Verify:
   - AI responds with transfer message
   - Flex interaction is created
   - Task appears in Flex for agents
   - Agent can accept and continue the conversation

### View Logs

**Deployed Function Logs:**
```bash
twilio serverless:logs --tail
```

Or in Twilio Console:
**Functions & Assets** → **Services** → **flex-add-participant-serverless** → **Logs**

**Monitor Alerts:**
```bash
twilio api:monitor:v1:alerts:list --limit 5
```

## Troubleshooting

### No Logs Appearing

**Issue**: SMS arrives but no logs in serverless functions

**Solutions**:
- Verify webhook URL in Conversations Address is correct
- Check that functions are deployed (not running locally)
- Ensure phone number is in the Messaging Service
- Clear old conversations that may have cached webhook URLs

```bash
# Close old conversation
twilio api:conversations:v1:conversations:update --state=closed --sid [CONVERSATION_SID]
```

### Headers Undefined (`event.request` is undefined)

**Issue**: Function crashes with "Cannot read properties of undefined (reading 'headers')"

**Solutions**:
- Ensure `@twilio/runtime-handler` is in dependencies
- Deploy functions to Twilio (headers don't work in local development)
- Redeploy after adding runtime handler

```bash
cd serverless
npm install
twilio serverless:deploy
```

### Webhook Timeout (Error 50076)

**Issue**: Conversation webhook times out after 5 seconds

**Solutions**:
- Add defensive checks for `event.request` existence
- Return errors quickly instead of letting function hang
- Add comprehensive logging to identify slow operations
- Ensure Flex API calls complete quickly

### Tool Not Triggering

**Issue**: AI doesn't call the flex-handover tool

**Solutions**:
- Improve tool description to be more explicit
- Test with direct handover requests like "transfer me to an agent"
- Verify tool is enabled in AI Assistant configuration
- Check AI Assistant logs for tool selection

### Interaction Creation Fails

**Issue**: Tool is called but Flex interaction creation fails

**Solutions**:
- Verify `FLEX_WORKSPACE_SID` and `FLEX_WORKFLOW_SID` are correct
- Check that user has permissions for Flex Interactions API
- Verify conversation SID and service SID are valid
- Check Flex configuration allows chat channel tasks

## Important Notes

### Local vs Deployed

- **Local development** (`twilio serverless:start`): Headers are NOT available, `event.request` is undefined
- **Deployed functions**: Headers are available via `event.request.headers`
- Always test handover functionality with deployed functions

### Security

- Headers (`X-Session-Id`, `X-Identity`, `X-Twilio-Signature`) cannot be manipulated by the AI
- Use `X-Twilio-Signature` to verify requests are from Twilio
- Never expose sensitive credentials in query parameters
- Store configuration (workspace SID, workflow SID) as environment variables

### Stale Conversations

Old conversations may have cached webhook configurations or state. When making configuration changes:

1. List conversations for a participant:
   ```bash
   twilio api:conversations:v1:participant-conversations:list --address "+61401277115"
   ```

2. Close old conversations:
   ```bash
   twilio api:conversations:v1:conversations:update --state=closed --sid [CONVERSATION_SID]
   ```

3. Test with fresh conversation

## Key Files

**Conversations API Handlers:**
- `src/functions/channels/conversations/handler.ts` - Unified Conversations webhook handler
  - Routes events based on EventType
  - Manages Flex agent detection and AI pause/resume
  - Comprehensive debug logging
- `src/functions/channels/conversations/response.ts` - Handles AI Assistant responses via Conversations API

**Direct Messaging Handlers:**
- `src/functions/channels/messaging/incoming.protected.ts` - Direct SMS/WhatsApp webhook handler
- `src/functions/channels/messaging/response.ts` - Handles AI Assistant responses via Messaging API

**Tools:**
- `src/functions/tools/flex-handover.ts` - Creates Flex interactions and sets flexAgentActive flag

**Shared Utilities:**
- `src/assets/utils.private.ts` - Shared utility functions (signRequest, getAssistantSid, readConversationAttributes, etc.)
- `src/types/events.d.ts` - TypeScript event type definitions
- `src/types/utils.d.ts` - TypeScript utility function definitions
- `src/types/twilio.d.ts` - TypeScript context type definitions

**Configuration:**
- `package.json` - Dependencies including runtime handler
- `.env` - Environment variables and configuration

## References

- [Twilio AI Assistants Documentation](https://www.twilio.com/docs/alpha/ai-assistants)
- [Twilio Conversations API](https://www.twilio.com/docs/conversations)
- [Twilio Flex Interactions API](https://www.twilio.com/docs/flex/developer/conversations/interactions-api)
- [Serverless Functions](https://www.twilio.com/docs/serverless/functions-assets/functions)
- [AI Assistants Tools](https://www.twilio.com/docs/alpha/ai-assistants/tools)
