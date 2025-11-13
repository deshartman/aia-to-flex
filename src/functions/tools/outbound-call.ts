// Imports global types
import "@twilio-labs/serverless-runtime-types";
// Fetches specific types
import {
  Context,
  ServerlessCallback,
  ServerlessFunctionSignature,
} from "@twilio-labs/serverless-runtime-types/types";

import { MyContext } from "../../types/twilio";
import { OutboundCallToolEvent } from "../../types/events";

export const handler: ServerlessFunctionSignature<MyContext, OutboundCallToolEvent> =
  async function (
    context: Context<MyContext>,
    event: OutboundCallToolEvent,
    callback: ServerlessCallback
  ) {
    const twilioClient = context.getTwilioClient();

    try {
      // Validate required parameters
      if (!event.number) {
        throw new Error("Missing required parameter: number");
      }
      if (!event.greeting) {
        throw new Error("Missing required parameter: greeting");
      }
      if (!event.assistantSid) {
        throw new Error("Missing required parameter: assistantSid");
      }

      // Validate TWILIO_MOBILE_NUMBER is configured (required for caller ID)
      if (!context.TWILIO_MOBILE_NUMBER) {
        throw new Error("TWILIO_MOBILE_NUMBER is not configured in environment");
      }

      console.log(`[OutboundCall] Initiating call to: ${event.number}`);
      console.log(`[OutboundCall] Using Assistant SID: ${event.assistantSid}`);
      console.log(`[OutboundCall] Greeting: ${event.greeting}`);

      // Construct the webhook URL with query parameters
      const webhookUrl = `https://${context.DOMAIN_NAME}/channels/voice/incoming-call?greeting=${encodeURIComponent(event.greeting)}&AssistantSid=${encodeURIComponent(event.assistantSid)}`;

      console.log(`[OutboundCall] Webhook URL: ${webhookUrl}`);

      // Create the outbound call
      const call = await twilioClient.calls.create({
        to: event.number,
        from: context.TWILIO_MOBILE_NUMBER,
        url: webhookUrl,
        method: "POST"
      });

      console.log(`[OutboundCall] Call initiated successfully`);
      console.log(`[OutboundCall] Call SID: ${call.sid}`);
      console.log(`[OutboundCall] Call Status: ${call.status}`);

      // Return call SID and status
      return callback(null, {
        success: true,
        callSid: call.sid,
        status: call.status,
        to: event.number
      });
    } catch (error: any) {
      console.error(`[OutboundCall] Error: ${error.message}`);
      return callback(`[OutboundCall] Error: ${error.message}`);
    }
  };
