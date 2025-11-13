// Imports global types
import "@twilio-labs/serverless-runtime-types";
// Fetches specific types
import {
  Context,
  ServerlessCallback,
  ServerlessFunctionSignature,
} from "@twilio-labs/serverless-runtime-types/types";

import { MyContext } from "../../../types/twilio";
import { ConversationWebhookEvent } from "../../../types/events";

export const handler: ServerlessFunctionSignature<MyContext, ConversationWebhookEvent> =
  async function (
    context: Context<MyContext>,
    event: ConversationWebhookEvent,
    callback: ServerlessCallback
  ) {
    const { signRequest, getAssistantSid, sendMessageToAssistant, readConversationAttributes } = require(Runtime.getAssets()['/utils.js'].path);

    try {
      const eventType = event.EventType;
      console.log(`[handler] Received event type: ${eventType}`);

      // Route based on event type
      switch (eventType) {
        case "onMessageAdded":
          await handleMessageAdded(context, event, callback, { signRequest, getAssistantSid, sendMessageToAssistant, readConversationAttributes });
          break;

        case "onParticipantRemoved":
          await handleParticipantRemoved(context, event, callback, { readConversationAttributes });
          break;

        default:
          console.log(`[handler] Unhandled event type: ${eventType}`);
          return callback(null, "");
      }
    } catch (err) {
      console.error("[handler] Function failed", err);
      return callback(err as Error);
    }
  };

// Handle onMessageAdded events
async function handleMessageAdded(
  context: Context<MyContext>,
  event: ConversationWebhookEvent,
  callback: ServerlessCallback,
  utils: any
) {
  const { signRequest, getAssistantSid, sendMessageToAssistant, readConversationAttributes } = utils;

  try {
    console.log(`[handler:messageAdded] Message from Author: ${event.Author}, Body: ${event.Body}`);

    const assistantSid = await getAssistantSid(context, event);
    const { ConversationSid, ChatServiceSid, Author, Body } = event;

    if (!ConversationSid || !ChatServiceSid || !Author || !Body) {
      console.log(`[handler:messageAdded] Missing required fields`);
      return callback(null, "");
    }

    const AssistantIdentity =
      typeof event.AssistantIdentity === "string"
        ? event.AssistantIdentity
        : undefined;

    const identity = Author.includes(":") ? Author : `user_id:${Author}`;
    const client = context.getTwilioClient();

    // Read conversation attributes
    const attributes = await readConversationAttributes(
      context,
      ChatServiceSid,
      ConversationSid
    );

    // Check if a Flex agent is actively handling the conversation
    if (attributes.flexAgentActive) {
      console.log(`[handler:messageAdded] Ignoring message - Flex agent is active`);
      return callback(null, "");
    }

    console.log(`[handler:messageAdded] Setting assistantIsTyping to true`);
    await client.conversations.v1
      .services(ChatServiceSid)
      .conversations(ConversationSid)
      .update({
        attributes: JSON.stringify({ ...attributes, assistantIsTyping: true }),
      });

    const token = await signRequest(context, event);

    const params = new URLSearchParams();
    params.append("_token", token);
    if (typeof AssistantIdentity === "string") {
      params.append("_assistantIdentity", AssistantIdentity);
    }

    const body = {
      body: Body,
      identity,
      session_id: `conversations__${ChatServiceSid}/${ConversationSid}`,
      webhook: `https://${context.DOMAIN_NAME}/channels/conversations/response?${params.toString()}`,
    };

    console.log(`[handler:messageAdded] Sending message to assistant:`, JSON.stringify(body, null, 2));
    console.log(`[handler:messageAdded] AssistantSid: ${assistantSid}`);

    const response = new Twilio.Response();
    response.appendHeader("content-type", "text/plain");
    response.setBody("");

    try {
      await sendMessageToAssistant(context, assistantSid, body);
      console.log(`[handler:messageAdded] Message sent successfully to assistant`);
    } catch (err) {
      console.error("[handler:messageAdded] Failed to send message to assistant", err);
    }

    return callback(null, response);
  } catch (err) {
    console.error("[handler:messageAdded] Failed to process message", err);
    return callback(err as Error);
  }
}

// Handle onParticipantRemoved events
async function handleParticipantRemoved(
  context: Context<MyContext>,
  event: ConversationWebhookEvent,
  callback: ServerlessCallback,
  utils: any
) {
  const { readConversationAttributes } = utils;

  try {
    console.log(`[handler:participantRemoved] Participant removed - Identity: ${event.Identity}`);

    const { ConversationSid, ChatServiceSid, Identity } = event;

    if (!ConversationSid || !ChatServiceSid || !Identity) {
      console.log(`[handler:participantRemoved] Missing required fields`);
      return callback(null, "");
    }

    const client = context.getTwilioClient();

    // Read current conversation attributes
    const attributes = await readConversationAttributes(
      context,
      ChatServiceSid,
      ConversationSid
    );

    // Only process if a Flex agent was previously active
    if (!attributes.flexAgentActive) {
      console.log(`[handler:participantRemoved] No Flex agent was active, nothing to do`);
      return callback(null, "");
    }

    // Check if the removed participant was a Flex agent (Worker identity pattern)
    // Flex Worker identities typically start with "WK" (Worker SID)
    const isFlexAgent = Identity && Identity.startsWith("WK");

    if (!isFlexAgent) {
      console.log(`[handler:participantRemoved] Removed participant was not a Flex agent`);
      return callback(null, "");
    }

    console.log(`[handler:participantRemoved] Flex agent left, checking for remaining agents`);

    // Get remaining participants
    const participants = await client.conversations.v1
      .services(ChatServiceSid)
      .conversations(ConversationSid)
      .participants.list();

    // Check if any remaining participants are Flex agents
    const remainingFlexAgents = participants.filter(p =>
      p.identity && p.identity.startsWith("WK")
    );

    console.log(`[handler:participantRemoved] Remaining Flex agents: ${remainingFlexAgents.length}`);

    if (remainingFlexAgents.length === 0) {
      // No more Flex agents, reactivate AI Assistant
      console.log(`[handler:participantRemoved] No Flex agents remaining, reactivating AI Assistant`);

      await client.conversations.v1
        .services(ChatServiceSid)
        .conversations(ConversationSid)
        .update({
          attributes: JSON.stringify({
            ...attributes,
            flexAgentActive: false,
          }),
        });

      console.log(`[handler:participantRemoved] AI Assistant reactivated successfully`);
    } else {
      console.log(`[handler:participantRemoved] Other Flex agents still present, keeping AI inactive`);
    }

    return callback(null, "");
  } catch (err) {
    console.error("[handler:participantRemoved] Failed to process participant removal", err);
    return callback(err as Error);
  }
}
