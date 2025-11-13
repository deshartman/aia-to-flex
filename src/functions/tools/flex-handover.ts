// Imports global types
import "@twilio-labs/serverless-runtime-types";
// Fetches specific types
import {
  Context,
  ServerlessCallback,
  ServerlessFunctionSignature,
} from "@twilio-labs/serverless-runtime-types/types";

import { MyContext } from "../../types/twilio";
import { FlexHandoverEvent } from "../../types/events";

export const handler: ServerlessFunctionSignature<MyContext, FlexHandoverEvent> =
  async function (
    context: Context<MyContext>,
    event: FlexHandoverEvent,
    callback: ServerlessCallback
  ) {
    const { readConversationAttributes } = require(Runtime.getAssets()['/utils.js'].path);

    const startTime = Date.now();
    console.log("[flex-handover] Function started");
    console.log("[flex-handover] Event structure:", JSON.stringify(event, null, 2));
    console.log("[flex-handover] Event.request exists:", !!event.request);
    console.log(
      "[flex-handover] Event.request.headers exists:",
      !!(event.request?.headers)
    );

    const client = context.getTwilioClient();

    const FLEX_WORKFLOW_SID = event.FlexWorkflowSid || context.FLEX_WORKFLOW_SID;
    const FLEX_WORKSPACE_SID = event.FlexWorkspaceSid || context.FLEX_WORKSPACE_SID;

    if (!FLEX_WORKFLOW_SID || !FLEX_WORKSPACE_SID) {
      console.error("[flex-handover] Missing Flex configuration");
      return callback(
        new Error("Missing configuration for FLEX_WORKSPACE_SID OR FLEX_WORKFLOW_SID")
      );
    }

    // Defensive header access - check if event.request exists
    if (!event.request || !event.request.headers) {
      console.error(
        "[flex-handover] ERROR: event.request or event.request.headers is undefined"
      );
      console.error("[flex-handover] Available event properties:", Object.keys(event));
      return callback(
        new Error(
          "Invalid request structure - missing headers. event.request is undefined."
        )
      );
    }

    console.log(
      "[flex-handover] Headers:",
      JSON.stringify(event.request.headers, null, 2)
    );

    const sessionId = event.request.headers["x-session-id"];
    const identityHeader = event.request.headers["x-identity"];

    console.log("[flex-handover] x-session-id:", sessionId);
    console.log("[flex-handover] x-identity:", identityHeader);

    if (!sessionId) {
      console.error("[flex-handover] ERROR: x-session-id header is missing");
      return callback(new Error("Missing x-session-id header"));
    }

    const [serviceSid, conversationsSid] = sessionId
      .replace("webhook:", "")
      .replace("conversations__", "")
      .split("/");
    const [traitName, identity] = identityHeader?.split(":") || [null, null];

    if (!identity || !conversationsSid) {
      console.error("[flex-handover] ERROR: Missing identity or conversationsSid");
      console.error("[flex-handover] identity:", identity);
      console.error("[flex-handover] conversationsSid:", conversationsSid);
      return callback(
        new Error("Invalid request - missing identity or conversation SID")
      );
    }

    console.log("[flex-handover] Extracted values:");
    console.log("[flex-handover] - serviceSid:", serviceSid);
    console.log("[flex-handover] - conversationsSid:", conversationsSid);
    console.log("[flex-handover] - traitName:", traitName);
    console.log("[flex-handover] - identity:", identity);

    try {
      console.log("[flex-handover] Starting Flex handover process...");
      let from = identity;
      let customerName = identity;
      let customerAddress = identity;
      let channelType = "chat";

      console.log(
        "[flex-handover] Determining channel type from sessionId, identity and traitName..."
      );

      // Check session ID first for voice channels
      if (sessionId.startsWith("voice:")) {
        channelType = "voice";
        // For voice, use the full identity header
        let fullIdentity = identityHeader || identity;

        // Remove "client:" segment if present (e.g., "phone:client:+61468153213" -> "phone:+61468153213")
        if (fullIdentity.includes(":client:")) {
          fullIdentity = fullIdentity.replace(":client:", ":");
          console.log("[flex-handover] Removed 'client:' from identity:", fullIdentity);
        }

        from = fullIdentity;
        console.log("[flex-handover] Full identity for voice channel:", fullIdentity);
        customerName = fullIdentity;
        customerAddress = fullIdentity;
        console.log("[flex-handover] Channel type: Voice (detected from sessionId)");
      } else if (traitName === "whatsapp") {
        channelType = "whatsapp";
        from = `whatsapp:${identity}`;
        customerName = from;
        customerAddress = from;
        console.log("[flex-handover] Channel type: WhatsApp");
      } else if (identity.startsWith("+")) {
        channelType = "sms";
        customerName = from;
        customerAddress = from;
        console.log("[flex-handover] Channel type: SMS");
      } else if (identity.startsWith("FX")) {
        // Flex webchat
        channelType = "web";
        customerName = from;
        customerAddress = from;
        console.log("[flex-handover] Channel type: Web (Flex webchat)");
        try {
          const user = await client.conversations.users(identity).fetch();
          from = user.friendlyName;
          console.log("[flex-handover] Fetched user friendly name:", from);
        } catch (err: any) {
          console.error(
            "[flex-handover] Error fetching user friendly name:",
            err.message
          );
        }
      } else {
        console.log("[flex-handover] Channel type: Default (chat)");
      }

      console.log("[flex-handover] Customer details:");
      console.log("[flex-handover] - from:", from);
      console.log("[flex-handover] - customerName:", customerName);
      console.log("[flex-handover] - customerAddress:", customerAddress);
      console.log("[flex-handover] - channelType:", channelType);

      const interactionParams = {
        channel: {
          type: channelType,
          initiated_by: "customer",
          properties: {
            media_channel_sid: conversationsSid,
          },
        },
        routing: {
          properties: {
            workspace_sid: FLEX_WORKSPACE_SID,
            workflow_sid: FLEX_WORKFLOW_SID,
            task_channel_unique_name: "chat",
            attributes: {
              from: from,
              customerName: customerName,
              customerAddress: customerAddress,
            },
          },
        },
      };

      console.log(
        "[flex-handover] Creating Flex interaction with params:",
        JSON.stringify(interactionParams, null, 2)
      );
      const apiStartTime = Date.now();

      if (channelType === "voice") {
        console.log("[flex-handover] Voice channel detected - transferring call to Flex queue");

        // Extract Call SID from sessionId format: voice:CALL_SID/VOICE_SESSION_SID
        const sessionIdParts = sessionId.replace("voice:", "").split("/");
        const callSid = sessionIdParts[0];

        if (!callSid || !callSid.startsWith("CA")) {
          console.error("[flex-handover] ERROR: Invalid Call SID extracted from sessionId:", callSid);
          return callback(new Error("Invalid Call SID for voice handover"));
        }

        console.log("[flex-handover] Extracted Call SID:", callSid);

        try {
          // Create TwiML to enqueue the call
          const twilio = require("twilio");
          const voiceResponse = new twilio.twiml.VoiceResponse();

          // Build task attributes for the Flex queue
          const taskAttributes = {
            from: from,
            customerName: customerName,
            customerAddress: customerAddress,
            channel: "voice",
            direction: "inbound",
            source: "ai-assistant-handover"
          };

          console.log("[flex-handover] Task attributes for voice queue:", JSON.stringify(taskAttributes, null, 2));

          // Enqueue the call with workflow and task attributes
          const enqueue = voiceResponse.enqueue({
            workflowSid: FLEX_WORKFLOW_SID
          });
          enqueue.task(JSON.stringify(taskAttributes));

          const twiml = voiceResponse.toString();
          console.log("[flex-handover] Generated TwiML:", twiml);

          // Update the active call to redirect to the queue
          console.log("[flex-handover] Redirecting call", callSid, "to Flex queue");
          await client.calls(callSid).update({
            twiml: twiml
          });

          console.log("[flex-handover] Voice call successfully transferred to Flex queue");
          return callback(null, "Transferred to human voice agent");
        } catch (voiceErr: any) {
          console.error("[flex-handover] ERROR transferring voice call:", voiceErr.message);
          console.error("[flex-handover] Error details:", JSON.stringify(voiceErr, null, 2));
          return callback(new Error("Failed to transfer voice call: " + voiceErr.message));
        }
      }

      const result = await client.flexApi.v1.interaction.create(interactionParams);

      const apiDuration = Date.now() - apiStartTime;
      console.log("[flex-handover] Flex interaction created successfully");
      console.log("[flex-handover] Interaction SID:", result.sid);
      console.log("[flex-handover] API call duration:", apiDuration, "ms");

      // Mark conversation as being handled by Flex agent
      console.log("[flex-handover] Updating conversation attributes to mark Flex agent as active");
      try {
        const attributes = await readConversationAttributes(
          context,
          serviceSid,
          conversationsSid
        );

        await client.conversations.v1
          .services(serviceSid)
          .conversations(conversationsSid)
          .update({
            attributes: JSON.stringify({
              ...attributes,
              flexAgentActive: true,
            }),
          });

        console.log("[flex-handover] Conversation attributes updated successfully");
      } catch (attrErr: any) {
        console.error("[flex-handover] Warning: Failed to update conversation attributes:", attrErr.message);
        // Don't fail the handover if attribute update fails
      }

      const totalDuration = Date.now() - startTime;
      console.log("[flex-handover] Total function duration:", totalDuration, "ms");
      console.log("[flex-handover] Handover completed successfully");

      return callback(null, "Transferred to human agent");
    } catch (err: any) {
      const errorDuration = Date.now() - startTime;
      console.error("[flex-handover] ERROR occurred after", errorDuration, "ms");
      console.error("[flex-handover] Error message:", err.message);
      console.error("[flex-handover] Error code:", err.code);
      console.error("[flex-handover] Error details:", JSON.stringify(err, null, 2));
      console.error("[flex-handover] Full error stack:", err.stack);
      return callback(
        new Error("Failed to hand over to a human agent: " + err.message)
      );
    }
  };
