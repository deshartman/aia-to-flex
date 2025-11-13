// Imports global types
import "@twilio-labs/serverless-runtime-types";
// Fetches specific types
import {
  Context,
  ServerlessCallback,
  ServerlessFunctionSignature,
} from "@twilio-labs/serverless-runtime-types/types";

import { MyContext } from "../../types/twilio";
import { ConversationCreateEvent } from "../../types/events";

export const handler: ServerlessFunctionSignature<MyContext, ConversationCreateEvent> =
  async function (
    context: Context<MyContext>,
    event: ConversationCreateEvent,
    callback: ServerlessCallback
  ) {
    const twilioClient = context.getTwilioClient();
    const response = new Twilio.Response();
    response.appendHeader("Content-Type", "application/json");

    // Use the CONVERSATION_SID environment variable
    const conversationServiceSid = context.CONVERSATION_SID;
    const incomingNumber = event.From;
    const twilioNumber = event.To;
    const messageBody = event.Body;

    console.log(
      `Incoming SMS from ${incomingNumber} to ${twilioNumber}: "${messageBody}"`
    );

    try {
      let conversationSid: string | null = null;

      // Find existing conversation for this participant in THIS service
      console.log(`Looking for existing conversation for ${incomingNumber}...`);
      const allConversations = await twilioClient.conversations.v1
        .participantConversations.list({ address: incomingNumber });

      // Filter to only conversations in our target service that aren't closed
      const serviceConversations = allConversations.filter(
        (c) =>
          c.chatServiceSid === conversationServiceSid &&
          c.conversationState !== "closed"
      );

      if (serviceConversations.length > 0) {
        conversationSid = serviceConversations[0].conversationSid;
        console.log(`Found existing conversation: ${conversationSid}`);
      } else {
        console.log("No existing conversation found in target service...");

        // Check if participant has active conversations in OTHER services
        const otherServiceConversations = allConversations.filter(
          (c) =>
            c.chatServiceSid !== conversationServiceSid &&
            c.conversationState !== "closed"
        );

        // Close any active conversations in other services to avoid binding conflict
        if (otherServiceConversations.length > 0) {
          console.log(
            `Found ${otherServiceConversations.length} active conversation(s) in other service(s), closing them...`
          );
          for (const conv of otherServiceConversations) {
            console.log(
              `Closing conversation ${conv.conversationSid} in service ${conv.chatServiceSid}...`
            );
            await twilioClient.conversations.v1
              .conversations(conv.conversationSid)
              .update({ state: "closed" });
            console.log(`Closed conversation ${conv.conversationSid}`);
          }
        }

        // Create new conversation with uniqueName for idempotency
        const uniqueName = `sms_${incomingNumber}_${twilioNumber}`.replace(
          /[^a-zA-Z0-9_]/g,
          "_"
        );

        let isNewConversation = false;

        try {
          const newConversation = await twilioClient.conversations.v1
            .services(conversationServiceSid)
            .conversations.create({
              friendlyName: `SMS conversation with ${incomingNumber}`,
              uniqueName: uniqueName,
            });

          conversationSid = newConversation.sid;
          isNewConversation = true;
          console.log(`Created new conversation: ${conversationSid}`);
        } catch (createError: any) {
          // If conversation with uniqueName already exists, fetch and reactivate it
          if (createError.code === 50353) {
            console.log(
              `Conversation with uniqueName ${uniqueName} already exists, fetching...`
            );
            const existingConversations = await twilioClient.conversations.v1
              .services(conversationServiceSid)
              .conversations.list({ limit: 1000 });

            const existingConv = existingConversations.find(
              (c) => c.uniqueName === uniqueName
            );

            if (existingConv) {
              conversationSid = existingConv.sid;
              console.log(
                `Found existing conversation: ${conversationSid}, state: ${existingConv.state}`
              );

              // Reactivate if closed
              if (existingConv.state === "closed") {
                console.log(`Reactivating closed conversation ${conversationSid}...`);
                await twilioClient.conversations.v1
                  .services(conversationServiceSid)
                  .conversations(conversationSid)
                  .update({ state: "active" });
                console.log(`Conversation reactivated`);
              }
            } else {
              throw createError; // Couldn't find it, re-throw original error
            }
          } else {
            throw createError; // Different error, re-throw
          }
        }

        // Only add participant if this is a newly created conversation
        if (isNewConversation) {
          console.log(`Adding participant ${incomingNumber} to new conversation...`);
          try {
            await twilioClient.conversations.v1
              .services(conversationServiceSid)
              .conversations(conversationSid)
              .participants.create({
                "messagingBinding.address": incomingNumber,
                "messagingBinding.proxyAddress": twilioNumber,
              });
            console.log(`Participant added successfully`);
          } catch (participantError: any) {
            // If participant already exists (50416), that's OK, continue
            if (participantError.code === 50416) {
              console.log(`Participant already exists in conversation, continuing...`);
            } else {
              throw participantError;
            }
          }
        } else {
          console.log(`Reusing existing conversation, skipping participant addition`);
        }
      }

      // Add the message to the conversation
      console.log(`Adding message to conversation ${conversationSid}...`);
      await twilioClient.conversations.v1
        .services(conversationServiceSid)
        .conversations(conversationSid)
        .messages.create({
          author: incomingNumber,
          body: messageBody,
        });

      console.log(`Message added successfully. AI Assistant should be triggered.`);

      response.setStatusCode(200);
      response.setBody({ success: true, conversationSid });
      return callback(null, response);
    } catch (error: any) {
      console.error("Error in create-conversation:", error);
      console.error("Error details:", JSON.stringify(error, null, 2));

      response.setStatusCode(500);
      response.setBody({
        success: false,
        error: error.message,
        code: error.code || "UNKNOWN",
      });
      return callback(null, response);
    }
  };
